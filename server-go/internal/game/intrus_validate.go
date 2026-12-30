package game

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"
)

// INTRUS content rules (v14.0.0, #332, contracts/intrus.md §3.1) — the SINGLE implementation, shared by the
// upload (internal/server/http_intrus.go) and, at LOT-3, the AI generation validation. The editor only displays
// the refusal of the server.

// INTRUS limits (contracts/intrus.md §3.1).
const (
	IntrusMinItems           = 4
	IntrusMaxItems           = 12
	IntrusTextMaxRunes       = 40
	IntrusMemorizeMin        = 3
	IntrusMemorizeMax        = 120
	IntrusTimeMax            = 3600
	IntrusImageMaxBytes      = 2 << 20 // 2 MiB per proposition image
	IntrusMemorizeDefault    = 10
	IntrusErrItemCount       = "INTRUS_ITEM_COUNT"
	IntrusErrItemLength      = "INTRUS_ITEM_LENGTH"
	IntrusErrItemDuplicate   = "INTRUS_ITEM_DUPLICATE"
	IntrusErrItemIDInvalid   = "INTRUS_ITEM_ID_INVALID"
	IntrusErrWrongCount      = "INTRUS_WRONG_COUNT"
	IntrusErrModeInvalid     = "INTRUS_MODE_INVALID"
	IntrusErrDisplayInvalid  = "INTRUS_DISPLAY_INVALID"
	IntrusErrMemorizeInvalid = "INTRUS_MEMORIZE_INVALID"
	IntrusErrImageInvalid    = "INTRUS_IMAGE_INVALID"
	IntrusErrResetMode       = "INTRUS_RESET_MODE"
)

// intrusItemIDPattern is the only accepted form of a proposition ID: it ends up in the name of an image file
// (intrus_<ID>_<n>.<ext>), so no separator, dot, NUL or space can pass (M-1, path traversal).
var intrusItemIDPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{1,32}$`)

// ValidIntrusItemID reports whether id has the accepted form of a proposition ID.
func ValidIntrusItemID(id string) bool { return intrusItemIDPattern.MatchString(id) }

// IntrusInvalid is a refused INTRUS content: Code is the refusal code (HTTP 400 text "CODE: message").
type IntrusInvalid struct {
	Code    string
	Message string
}

func (e *IntrusInvalid) Error() string { return e.Code + ": " + e.Message }

func intrusInvalid(code, format string, args ...interface{}) *IntrusInvalid {
	return &IntrusInvalid{Code: code, Message: fmt.Sprintf(format, args...)}
}

// IntrusContent is the part of an INTRUS question the §3.1 rules bear on (images excepted: file rules live with
// the upload).
type IntrusContent struct {
	Items            []IntrusItem
	Wrong            []string // IDs of the odd ones out
	Mode             string   // "" = SOLO
	Display          string   // "" = VISIBLE
	MemorizeDuration int      // HIDDEN only
	Reset            bool
}

// IntrusTextKey is the uniqueness key of a proposition text: trimmed, case and accents folded.
func IntrusTextKey(text string) string {
	return strings.ReplaceAll(rafaleFold(strings.TrimSpace(text)), "’", "'")
}

// ValidateIntrusContent applies the §3.1 rules, in the order of the contract's table, and returns the first
// refusal (nil = valid). It never mutates its input: callers store the trimmed texts themselves.
func ValidateIntrusContent(c IntrusContent) *IntrusInvalid {
	if n := len(c.Items); n < IntrusMinItems || n > IntrusMaxItems {
		return intrusInvalid(IntrusErrItemCount, "%d propositions, il en faut de %d à %d", n, IntrusMinItems, IntrusMaxItems)
	}
	for i, it := range c.Items {
		n := utf8.RuneCountInString(strings.TrimSpace(it.Text))
		if n < 1 || n > IntrusTextMaxRunes {
			return intrusInvalid(IntrusErrItemLength, "la proposition %d doit avoir de 1 à %d caractères", i+1, IntrusTextMaxRunes)
		}
	}
	for _, it := range c.Items {
		if it.ID != "" && !ValidIntrusItemID(it.ID) {
			return intrusInvalid(IntrusErrItemIDInvalid, "identifiant de proposition invalide (1 à 32 caractères parmi A-Z a-z 0-9 _ -)")
		}
	}
	seen := make(map[string]int, len(c.Items))
	for i, it := range c.Items {
		k := IntrusTextKey(it.Text)
		if prev, dup := seen[k]; dup {
			return intrusInvalid(IntrusErrItemDuplicate, "les propositions %d et %d sont identiques", prev+1, i+1)
		}
		seen[k] = i
	}
	ids := make(map[string]bool, len(c.Items))
	for _, it := range c.Items {
		ids[it.ID] = true
	}
	wrong := make(map[string]bool, len(c.Wrong))
	for _, id := range c.Wrong {
		if !ids[id] {
			return intrusInvalid(IntrusErrWrongCount, "l'intrus %q n'existe pas dans les propositions", id)
		}
		wrong[id] = true
	}
	if len(wrong) == 0 {
		return intrusInvalid(IntrusErrWrongCount, "au moins un intrus est exigé")
	}
	if len(wrong) >= len(c.Items) {
		return intrusInvalid(IntrusErrWrongCount, "au moins une bonne réponse est exigée")
	}
	switch c.Mode {
	case "", string(MemoryModeSolo), string(MemoryModeChacunSonTour), string(MemoryModeTantQueJeGagne):
	default:
		return intrusInvalid(IntrusErrModeInvalid, "mode %q inconnu (SOLO, CHACUN_SON_TOUR ou TANT_QUE_JE_GAGNE)", c.Mode)
	}
	switch c.Display {
	case "", IntrusDisplayVisible:
	case IntrusDisplayHidden:
		// 0 = no memorisation phase: the grid is played face down from the start (A4, cycle 3).
		if c.MemorizeDuration != 0 && (c.MemorizeDuration < IntrusMemorizeMin || c.MemorizeDuration > IntrusMemorizeMax) {
			return intrusInvalid(IntrusErrMemorizeInvalid, "la mémorisation dure 0 (aucune) ou de %d à %d secondes", IntrusMemorizeMin, IntrusMemorizeMax)
		}
	default:
		return intrusInvalid(IntrusErrDisplayInvalid, "affichage %q inconnu (VISIBLE ou HIDDEN)", c.Display)
	}
	if c.Reset && c.Mode != string(MemoryModeTantQueJeGagne) {
		return intrusInvalid(IntrusErrResetMode, "la RAZ n'existe qu'en mode TANT_QUE_JE_GAGNE")
	}
	return nil
}

// AssignIntrusItemIDs gives an ID (i1, i2…) to each item that has none, keeping the existing ones (stable keys
// for the maps and the image file names). A new ID never collides with an existing one. Returns an error text
// when two items share an ID already.
func AssignIntrusItemIDs(items []IntrusItem) *IntrusInvalid {
	used := make(map[string]bool, len(items))
	for _, it := range items {
		if it.ID == "" {
			continue // a new proposition: an ID is assigned below
		}
		if !ValidIntrusItemID(it.ID) {
			return intrusInvalid(IntrusErrItemIDInvalid, "identifiant de proposition invalide (1 à 32 caractères parmi A-Z a-z 0-9 _ -)")
		}
		if used[it.ID] {
			return intrusInvalid(IntrusErrItemIDInvalid, "identifiant de proposition %q en double", it.ID)
		}
		used[it.ID] = true
	}
	next := 1
	for i := range items {
		if items[i].ID != "" {
			continue
		}
		for used["i"+strconv.Itoa(next)] {
			next++
		}
		items[i].ID = "i" + strconv.Itoa(next)
		used[items[i].ID] = true
	}
	return nil
}

// IntrusTime reads the round timer of an INTRUS question: an integer from 0 to 3600; any other value (absent,
// not a number, out of range) reads as 0 = no timer, without error (§3.1).
func (q *Question) IntrusTime() int {
	t, err := strconv.Atoi(strings.TrimSpace(q.Time))
	if err != nil || t < 0 || t > IntrusTimeMax {
		return 0
	}
	return t
}

// IntrusPenalty is the penalty of an odd one out designated without the reset option: -100..0 (WrongPenalty is
// already tolerant), forced to 0 with the reset (§6.4 "pas de pénalité").
func (q *Question) IntrusPenalty() int {
	if q.IntrusReset {
		return 0
	}
	return NormalizeQCMWrongPenalty(int(q.IntrusWrongPenalty))
}

// IntrusEffectiveMode returns the mode of the question: absent or unknown = SOLO.
func (q *Question) IntrusEffectiveMode() string {
	switch q.IntrusMode {
	case string(MemoryModeChacunSonTour), string(MemoryModeTantQueJeGagne):
		return q.IntrusMode
	}
	return string(MemoryModeSolo)
}

// IntrusHidden reports whether the grid is played face down (HIDDEN).
func (q *Question) IntrusHidden() bool { return q.IntrusDisplay == IntrusDisplayHidden }

// IntrusWrongSet returns the set of odd-one-out IDs.
func (q *Question) IntrusWrongSet() map[string]bool {
	s := make(map[string]bool, len(q.IntrusWrong))
	for _, id := range q.IntrusWrong {
		s[id] = true
	}
	return s
}
