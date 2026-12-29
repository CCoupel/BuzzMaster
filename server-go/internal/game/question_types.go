package game

import (
	"fmt"
	"math"
	"strings"
)

// TypeDescriptor documents one QuestionType's shape and capabilities: the
// TypedContent fields it owns, its media slots when nested in a MEMOTION
// card, whether it may be nested at all, and whether it needs its own
// inbound-whitelist entry when nested. Source of truth for the type
// registry — contracts/question-types.md §7.
type TypeDescriptor struct {
	Type QuestionType
	// OwnedFields lists the TypedContent/MotionCard JSON field names (as
	// they appear on the wire, e.g. "QCM_ANSWERS") that belong exclusively
	// to this type — contract §3.1(a). Drives the CARD_TYPE_CONTENT_MISMATCH
	// check (§3.2, ValidateCardTypeContent below) and the sub-editor to
	// mount client-side. NOT the same predicate as the UI's blank-card lock,
	// which also considers card-common fields (RECTO_THEME, DIFFICULTY, …).
	OwnedFields []string
	// MediaSlots lists the upload slot names ("recto", "question",
	// "answer", ...) this type declares when hosted by a MEMOTION card —
	// contract §8. Nil for MEMOTION itself (never nestable).
	MediaSlots []string
	// NestableInMotionCard is false for any type that cannot appear inside
	// a MEMOTION card — true for SPEEDY/QCM/MEMORY (#184/#185/#187), false
	// for ARDOISE (closed "not planned" 2026-08-24, contract §7.2 — the
	// only differentiator vs SPEEDY, multi-team simultaneous input, has no
	// object once nested in a card that plays a single team at a time) and,
	// permanently, for MEMOTION itself (nesting depth capped at 1 —
	// contract §1).
	NestableInMotionCard bool
	// HasPlayerInput documents whether nesting this type opens a new
	// inbound action / whitelist entry (contract §7.1) — informational in
	// v7.0.0: no nested type actually exercises player input yet (QCM-in-
	// card is display+designation only, no buzz, no VPLAYER_QCM_ANSWER).
	HasPlayerInput bool
	// DefaultPointsRule (#187 cycle 5) — the POINTS_RULE.MODE a card of
	// this type is scored under when it carries NO explicit PointsRule.
	// Empty ⇒ PointsRuleModeStars (the pre-#184 star-based scale,
	// unchanged default for every type that doesn't override this).
	// Resolved by motionCardPointsForOutcome (engine.go) — the SOLE reader
	// of MotionCard.PointsRule — never by a `card.EffectiveType() ==
	// QuestionTypeMemory` check anywhere else: the barème queries this
	// registry generically, exactly like MediaSlots/OwnedFields, so no
	// MEMORY-specific knowledge enters the host (contract §10 agnosticity).
	//
	// Why a registry fact instead of writing POINTS_RULE onto the card
	// (at creation, client-side, or at save, server-side) — both were
	// considered and rejected (code-review 20260825-214659,
	// plan-memotion-v710-memory-pointsrule-20260825-215050 §2.1/§2.2):
	// POINTS_RULE is a CARD field (§3.1), not a TYPE field — it survives a
	// TYPE change verbatim. A card that carried MEMORY, had its pairs
	// cleared (unlocking the type per §3.2), and was switched to SPEEDY
	// would keep a written-down {MODE: STARS_PRORATA}: a binary type
	// reports UnitsTotal=0, and §6.2's own zero-division guard then makes
	// the card worth 0 points — SILENTLY. Writing the default onto the
	// card would need a matching cleanup rule on every type change, on
	// TWO independent write paths (client creation, server save), and
	// would never repair a card already persisted before this fix. A
	// registry-resolved default has none of that: nothing is ever
	// written, an existing MEMORY card gets the right default the moment
	// this code ships (no re-save needed), and a card that changes TYPE
	// is re-resolved from its CURRENT EffectiveType() on every read —
	// there is no stale value to leak.
	DefaultPointsRule PointsRuleMode
}

// questionTypeRegistry is the exhaustive, hard-coded table of type
// descriptors — contracts/question-types.md §7. Deliberately not a DSL or
// plugin mechanism (#184 GATE decision: no speculative abstraction for
// types that don't exist yet). AllQuestionTypes() (models.go, #183/A-B2)
// and this registry must together cover every QuestionType — enforced by
// the exhaustiveness test in question_types_test.go.
var questionTypeRegistry = map[QuestionType]TypeDescriptor{
	QuestionTypeSpeedy: {
		Type:                 QuestionTypeSpeedy,
		OwnedFields:          []string{"ANSWER_TEXT", "ANSWER_IMAGE"},
		MediaSlots:           []string{"recto", "question", "answer"},
		NestableInMotionCard: true,
		HasPlayerInput:       false,
	},
	QuestionTypeQCM: {
		Type: QuestionTypeQCM,
		OwnedFields: []string{
			"QCM_ANSWERS", "QCM_CORRECT", "QCM_HINTS_ENABLED",
			"QCM_HINT_THRESHOLD_1", "QCM_HINT_THRESHOLD_2",
			"QCM_PENALTY_1", "QCM_PENALTY_2",
		},
		MediaSlots:           []string{"recto", "question"},
		NestableInMotionCard: true,
		// §7.1: displayed + designated via MEMOTION_DONE, exactly like
		// SPEEDY — no buzz, no VPLAYER_QCM_ANSWER, no whitelist change for
		// #185. #279 (LOT-6): NO hints on a card — the five hint fields
		// below stay OwnedFields (host question QCM, server-side
		// consistency) but are stripped from a card at save
		// (StripCardHints) and never acted on by the engine in a card.
		HasPlayerInput: false,
	},
	QuestionTypeArdoise: {
		Type:                 QuestionTypeArdoise,
		OwnedFields:          []string{"ANSWER", "ARDOISE_KEYBOARD_TYPE"},
		MediaSlots:           []string{"recto", "question"},
		NestableInMotionCard: false, // #186 closed "not planned" (2026-08-24), no échéance — contract §7.2
		HasPlayerInput:       true,
	},
	QuestionTypeMemory: {
		Type:                 QuestionTypeMemory,
		OwnedFields:          []string{"MEMORY_PAIRS", "MEMORY_CONFIG", "MEMORY_MODE"},
		MediaSlots:           []string{"recto"}, // + N pair slots — not modeled as a flat list (#187)
		NestableInMotionCard: true,              // #187, v7.1.0 — contract §7.3
		// #187: a nested MEMORY card is the first nestable type to accept
		// player input (flipping a card) — no new inbound-whitelist entry
		// though, FLIP_MEMORY_CARD is already open to tv/vplayer/anim; what
		// changes is scope (MOTION_CARD_ID) and server-side turn checking,
		// not the right to emit (contract §7.3).
		HasPlayerInput: true,
		// #187 cycle 5 — the "on compte les points en fonction du nombre
		// de paires trouvées" decision (contract §6.3) is a fact about the
		// TYPE, resolved here rather than written onto any card — see this
		// field's own doc comment on TypeDescriptor for why.
		DefaultPointsRule: PointsRuleModeStarsProrata,
	},
	QuestionTypeMemotion: {
		Type:                 QuestionTypeMemotion,
		OwnedFields:          nil,
		MediaSlots:           nil,
		NestableInMotionCard: false, // never — nesting depth capped at 1, contract §1
		HasPlayerInput:       false,
	},
	QuestionTypeRafale: {
		Type: QuestionTypeRafale,
		OwnedFields: []string{
			// CATEGORY (generic, unqualified) is deliberately NOT listed here:
			// it's Question.Category, shared with every other type, not a
			// RAFALE-owned field — kept only as RAFALE's legacy mono
			// retro-compat source (TypedContent's own doc comment,
			// EffectiveRafaleCategories). RAFALE_CATEGORIES below (#216,
			// reintroduced, v9.0.0) IS type-specific and IS owned.
			"RAFALE_CATEGORIES", "RAFALE_DIFFICULTY", "RAFALE_DIFFICULTIES", "RAFALE_MODE",
			"RAFALE_QUESTION_TIME", "RAFALE_MAX_QUESTIONS", "RAFALE_POINTS_BY_DIFFICULTY",
			"RAFALE_ALPHABETICAL", "RAFALE_WHEEL_LAYOUT", // #282 — classic round only, ignored by a MEMOTION card (§15.2)
			"RAFALE_ROUND_TIME", // #217 — a MEMOTION card's own round duration, meaningless for the classic round
		},
		// #217 (v9.0.0): text-only by design, exactly like a classic RAFALE
		// round (contracts/rafale.md §2.4/D3) — a deliberate, named, tested
		// exception to "every nestable type declares >=1 MediaSlot"
		// (contracts/question-types.md §7.6, question_types_test.go's
		// mediaSlotExemptNestableTypes carve-out). No slot was added for it;
		// this is not an oversight.
		MediaSlots: nil,
		// #217 (v9.0.0, reopens the prior "no notion of a single card"
		// decision): a card RAFALE is a mini-round, mode SOLO forced
		// (217-Q3, contracts/rafale.md §14.3) — its own state lives in
		// MotionActive.State, never the global GameState.RAFALE_* fields
		// (contract §14.2). See contracts/rafale.md §14 for the full
		// mechanism.
		NestableInMotionCard: true,
		HasPlayerInput:       false, // buzzer presses are ignored during RAFALE (contract §8.1) — judged by admin/anim only, unaffected by nestability
		// DefaultPointsRule (#217, 217-Q4) — same STARS_PRORATA barème as
		// MEMORY: Units/UnitsTotal are server-derived from the card's own
		// RAFALE_CORRECT_COUNT/RAFALE_ASKED_COUNT (rafaleCardOutcomeUnsafe,
		// engine.go), never the client-supplied MEMOTION_DONE.UNITS —
		// contract §9.3's guard, same as MEMORY.
		DefaultPointsRule: PointsRuleModeStarsProrata,
	},
	QuestionTypeRoue: {
		Type: QuestionTypeRoue,
		// CATEGORY is the generic Question.Category (not owned). ANSWER, POINTS
		// and TIME are unused by ROUE — the phrase never goes into ANSWER.
		OwnedFields: []string{
			"ROUE_PHRASE", "ROUE_PRESENTATION", "ROUE_MODE", "ROUE_GAINS_RULE",
			"ROUE_WHEEL_LAYOUT", "ROUE_SHOW_LETTERS", "ROUE_BONUS_COUNT", "ROUE_BONUS_MODE",
			"ROUE_WHEEL_MAX_POINTS", "ROUE_WHEEL_STEP", "ROUE_WHEEL_BANKRUPT_COUNT", "ROUE_WHEEL_LOSE_TURN_COUNT",
			"ROUE_BUY_VOWELS", "ROUE_VOWEL_TIMING", "ROUE_VOWELS_BEFORE", "ROUE_VOWELS_AFTER", "ROUE_VOWEL_PRICE", "ROUE_VOWEL_GAIN",
		},
		MediaSlots:           nil,
		NestableInMotionCard: false, // contracts/roue.md §3
		HasPlayerInput:       false, // the buzz goes through the existing BUTTON action
	},
	QuestionTypePicto: {
		Type: QuestionTypePicto,
		// CATEGORY (generic), TIME and POINTS are reused, not owned (contracts/picto.md §4).
		OwnedFields:          []string{"PICTO_WORDS", "PICTO_SOURCE", "PICTO_CATEGORIES", "PICTO_DIFFICULTIES"},
		MediaSlots:           nil,   // the word is text, the sheet is produced in play
		NestableInMotionCard: false, // a round needs a drawer and a relay: meaningless in a card
		HasPlayerInput:       true,  // PICTO_STROKES comes from a VPlayer
	},
	QuestionTypeRafalePicto: {
		Type: QuestionTypeRafalePicto,
		// CATEGORY (credit), TIME and POINTS (per word found) are reused (contracts/picto.md §17.2).
		OwnedFields: []string{"RAFALE_PICTO_SOURCE", "RAFALE_PICTO_WORDS", "RAFALE_PICTO_CATEGORIES", "RAFALE_PICTO_DIFFICULTIES",
			"RAFALE_PICTO_PASS_COST", "RAFALE_PICTO_PASS_LIMIT", "RAFALE_PICTO_POOL_END"},
		MediaSlots:           nil,
		NestableInMotionCard: false, // a round needs a drawer and a relay
		HasPlayerInput:       true,  // PICTO_STROKES comes from a VPlayer
	},
	QuestionTypeIntrus: {
		Type: QuestionTypeIntrus,
		// CATEGORY (generic), POINTS (per good answer) and TIME (global round timer) are reused (contracts/intrus.md §3).
		OwnedFields: []string{"INTRUS_ITEMS", "INTRUS_WRONG", "INTRUS_MODE", "INTRUS_DISPLAY", "INTRUS_MEMORIZE_DURATION",
			"INTRUS_SUDDEN_DEATH", "INTRUS_RESET", "INTRUS_WRONG_PENALTY"},
		MediaSlots:           nil,   // images are per proposition, in variable number (like the MEMORY pair images, #187)
		NestableInMotionCard: false, // a round needs a grid of its own
		HasPlayerInput:       true,  // INTRUS_SELECT comes from a VPlayer
	},
	QuestionTypeEntracte: {
		Type:        QuestionTypeEntracte,
		OwnedFields: []string{"ENTRACTE_CONFIG"},
		MediaSlots:  nil, // never nests, so MediaSlots is never consulted; the panel's own background image (if any) rides the generic Question.MEDIA field
		// Decision utilisateur (#214): a pause has no meaning as one face of a
		// MEMOTION card — never nestable, same permanence as MEMOTION itself
		// (contract question-types.md §7.4).
		NestableInMotionCard: false,
		HasPlayerInput:       false, // no buzzer interaction at all (contract game-state.md §"Second déclencheur")
	},
}

// TypeDescriptorFor returns the registry entry for t and whether t is a
// known, registered QuestionType.
func TypeDescriptorFor(t QuestionType) (TypeDescriptor, bool) {
	d, ok := questionTypeRegistry[t]
	return d, ok
}

// IsNestableInMotionCard reports whether t may be assigned as a MEMOTION
// card's TYPE — false for an unknown type as well as for a known,
// non-nestable one (both cases the caller must reject the same way: no
// distinct "unknown" bit here, callers needing to tell the two apart use
// TypeDescriptorFor directly).
func IsNestableInMotionCard(t QuestionType) bool {
	d, ok := questionTypeRegistry[t]
	return ok && d.NestableInMotionCard
}

// isJSONContentZero reports whether v — a value as decoded by
// encoding/json.Unmarshal into interface{}, or set directly in a
// map[string]interface{} built by this codebase's form-parsing code
// (strings, float64/int/bool, nil, []interface{}, map[string]interface{})
// — is "no content" for the purpose of the type-lock content check: the
// same shapes contracts/question-types.md §3.2's "valeur de création" table
// treats as absent. This is deliberately narrower than a generic JSON-zero
// helper: a *QCMAnswers-shaped map with all-empty string values still
// counts as content-bearing at the field level (ValidateCardTypeContent
// only asks "is this OwnedField present with SOME value", not "is it at
// its own sub-field creation default" — that finer-grained locking
// judgment is the UI's job per contract §3.2, not the server's).
func isJSONContentZero(v interface{}) bool {
	switch x := v.(type) {
	case nil:
		return true
	case bool:
		return !x
	case string:
		return x == ""
	case float64:
		return x == 0
	case int:
		return x == 0
	case []interface{}:
		return len(x) == 0
	case map[string]interface{}:
		return len(x) == 0
	default:
		return false
	}
}

// ValidateCardTypeContent checks one MEMOTION card payload — a
// map[string]interface{} decoded from the "motion_cards" upload form field,
// one entry per card — for orphaned typed content: contract §3.2's server
// guarantee that "une carte ne doit jamais porter de contenu appartenant à
// un autre type que son TYPE déclaré". cardType is the card's own
// (possibly empty ⇒ SPEEDY) TYPE. Returns a non-nil error naming the first
// offending field and the type it belongs to if any OwnedField of a
// DIFFERENT registered type is present with non-zero content; nil if the
// card is internally consistent.
//
// Deliberately stateless (no comparison against a previously stored
// version) — see contract §3.2's rationale: handleUploadQuestion
// reconstructs the question from scratch on every save, and a stateful
// check would block the legitimate "clear all owned fields → change TYPE →
// save" flow in one request.
func ValidateCardTypeContent(cardType QuestionType, card map[string]interface{}) error {
	effective := cardType
	if effective == "" {
		effective = QuestionTypeSpeedy
	}
	for t, desc := range questionTypeRegistry {
		if t == effective {
			continue
		}
		for _, field := range desc.OwnedFields {
			val, exists := card[field]
			if exists && !isJSONContentZero(val) {
				return &CardTypeContentMismatchError{
					CardID: stringOrEmpty(card["ID"]),
					Field:  field,
					Owner:  t,
					Type:   effective,
				}
			}
		}
	}
	return nil
}

// stringOrEmpty extracts a string from a decoded-JSON interface{} value,
// returning "" for anything else (including nil) — used only to make
// CardTypeContentMismatchError's message helpful, never for control flow.
func stringOrEmpty(v interface{}) string {
	s, _ := v.(string)
	return s
}

// CardTypeContentMismatchError is the HTTP 400 CARD_TYPE_CONTENT_MISMATCH
// error (contract §3.2), named on the same model as engine.MotionError so
// both error families read consistently across the codebase.
type CardTypeContentMismatchError struct {
	CardID string
	Field  string
	Owner  QuestionType
	Type   QuestionType
}

func (e *CardTypeContentMismatchError) Error() string {
	return "CARD_TYPE_CONTENT_MISMATCH: card " + e.CardID + " declares TYPE=" + string(e.Type) +
		" but carries " + e.Field + ", which belongs to " + string(e.Owner)
}

// PointsRuleValueMin / PointsRuleValueMax bound POINTS_RULE.VALUE for the
// modes that need one (FIXED, PER_UNIT) — contract question-types.md §6.2
// (#190): an integer between 1 and 999.
const (
	PointsRuleValueMin = 1
	PointsRuleValueMax = 999
)

// allPointsRuleModes lists the four POINTS_RULE.MODE values of the contract
// (§6.2) — the only ones ValidatePointsRule accepts as "known".
var allPointsRuleModes = []PointsRuleMode{
	PointsRuleModeStars, PointsRuleModeFixed, PointsRuleModePerUnit, PointsRuleModeStarsProrata,
}

// AllowedPointsRuleModes returns the POINTS_RULE.MODE values a card of type t
// may carry — contract §6.2 "Applicabilité par type" (#190). nil for an
// unregistered type.
//
// The binary / progression classification is DERIVED from the registry, not
// stored as a second field that could diverge: a type whose
// DefaultPointsRule is STARS_PRORATA reports Units/UnitsTotal (progression:
// MEMORY, RAFALE) and accepts all four modes, STARS_PRORATA first (its
// default); any other type is binary (UnitsTotal = 0) where STARS_PRORATA
// would always be worth 0 and PER_UNIT is indistinguishable from FIXED, so
// only STARS and FIXED are accepted.
func AllowedPointsRuleModes(t QuestionType) []PointsRuleMode {
	d, ok := questionTypeRegistry[t]
	if !ok {
		return nil
	}
	if d.DefaultPointsRule == PointsRuleModeStarsProrata {
		return []PointsRuleMode{
			PointsRuleModeStarsProrata, PointsRuleModeStars, PointsRuleModeFixed, PointsRuleModePerUnit,
		}
	}
	return []PointsRuleMode{PointsRuleModeStars, PointsRuleModeFixed}
}

// ValidatePointsRule checks one MEMOTION card payload's POINTS_RULE against
// contract §6.2 (#190), applied at save time only (POST /questions) — cards
// already stored are never validated on read or play. cardType is the card's
// own (possibly empty ⇒ SPEEDY) TYPE. Returns a *PointsRuleError, or nil:
//
//   - POINTS_RULE absent, null, or with an empty/absent MODE ⇒ nil (the
//     type's default applies — "défaut explicite = champ absent");
//   - MODE outside the four contract values ⇒ POINTS_RULE_INVALID_MODE;
//   - MODE not in AllowedPointsRuleModes(effective type) ⇒
//     POINTS_RULE_MODE_NOT_APPLICABLE;
//   - FIXED / PER_UNIT without an integer VALUE in [1, 999] ⇒
//     POINTS_RULE_VALUE_REQUIRED (VALUE is ignored for STARS / STARS_PRORATA).
//
// VALUE arrives as float64 (JSON decoded into map[string]interface{}), hence
// the integrality check.
func ValidatePointsRule(cardType QuestionType, card map[string]interface{}) error {
	effective := cardType
	if effective == "" {
		effective = QuestionTypeSpeedy
	}
	raw, exists := card["POINTS_RULE"]
	if !exists || raw == nil {
		return nil
	}
	cardID := stringOrEmpty(card["ID"])
	rule, isMap := raw.(map[string]interface{})
	if !isMap {
		return &PointsRuleError{Code: PointsRuleErrInvalidMode, CardID: cardID, Type: effective,
			Detail: "declares a POINTS_RULE that is not an object"}
	}
	modeRaw, hasMode := rule["MODE"]
	if !hasMode || modeRaw == nil {
		return nil
	}
	modeStr, isString := modeRaw.(string)
	if !isString {
		return &PointsRuleError{Code: PointsRuleErrInvalidMode, CardID: cardID, Type: effective,
			Detail: "declares a POINTS_RULE.MODE that is not a string"}
	}
	if modeStr == "" {
		return nil
	}
	mode := PointsRuleMode(modeStr)

	known := false
	for _, m := range allPointsRuleModes {
		if m == mode {
			known = true
			break
		}
	}
	if !known {
		return &PointsRuleError{Code: PointsRuleErrInvalidMode, CardID: cardID, Type: effective,
			Detail: fmt.Sprintf("declares POINTS_RULE.MODE=%s, which is not one of %s",
				modeStr, joinPointsRuleModes(allPointsRuleModes))}
	}

	allowed := AllowedPointsRuleModes(effective)
	applicable := false
	for _, m := range allowed {
		if m == mode {
			applicable = true
			break
		}
	}
	if !applicable {
		return &PointsRuleError{Code: PointsRuleErrModeNotApplicable, CardID: cardID, Type: effective,
			Detail: fmt.Sprintf("declares POINTS_RULE.MODE=%s, which is not applicable to this type (accepted: %s)",
				modeStr, joinPointsRuleModes(allowed))}
	}

	if mode == PointsRuleModeFixed || mode == PointsRuleModePerUnit {
		if v, ok := pointsRuleIntValue(rule["VALUE"]); !ok || v < PointsRuleValueMin || v > PointsRuleValueMax {
			return &PointsRuleError{Code: PointsRuleErrValueRequired, CardID: cardID, Type: effective,
				Detail: fmt.Sprintf("declares POINTS_RULE.MODE=%s, which requires an integer VALUE between %d and %d",
					modeStr, PointsRuleValueMin, PointsRuleValueMax)}
		}
	}
	return nil
}

// pointsRuleIntValue extracts an integer from a decoded-JSON VALUE: float64
// (encoding/json) with no fractional part, or a Go int. Anything else
// (absent, string, bool, 2.5, NaN/Inf) is not an integer.
func pointsRuleIntValue(v interface{}) (int, bool) {
	switch x := v.(type) {
	case float64:
		if math.IsNaN(x) || math.IsInf(x, 0) || x != math.Trunc(x) || math.Abs(x) > 1e9 {
			return 0, false
		}
		return int(x), true
	case int:
		return x, true
	default:
		return 0, false
	}
}

func joinPointsRuleModes(modes []PointsRuleMode) string {
	parts := make([]string, len(modes))
	for i, m := range modes {
		parts[i] = string(m)
	}
	return strings.Join(parts, ", ")
}

// POINTS_RULE_* error codes (contract §6.2, #190).
const (
	PointsRuleErrInvalidMode       = "POINTS_RULE_INVALID_MODE"
	PointsRuleErrModeNotApplicable = "POINTS_RULE_MODE_NOT_APPLICABLE"
	PointsRuleErrValueRequired     = "POINTS_RULE_VALUE_REQUIRED"
)

// PointsRuleError is the HTTP 400 POINTS_RULE_* error family (contract §6.2),
// shaped like CardTypeContentMismatchError / CARD_TYPE_NOT_NESTABLE: the
// message starts with the machine-readable code, then names the card and
// its effective type.
type PointsRuleError struct {
	Code   string
	CardID string
	Type   QuestionType
	Detail string
}

func (e *PointsRuleError) Error() string {
	return e.Code + ": card " + e.CardID + " (TYPE=" + string(e.Type) + ") " + e.Detail
}

// cardHintKeys are the five QCM hint settings of a question-host QCM
// (contract question-types.md §3.1): QCM_HINTS_ENABLED and its thresholds /
// penalties. They do not exist on a MEMOTION card since #279 (LOT-6).
var cardHintKeys = []string{
	"QCM_HINTS_ENABLED",
	"QCM_HINT_THRESHOLD_1", "QCM_HINT_THRESHOLD_2",
	"QCM_PENALTY_1", "QCM_PENALTY_2",
}

// StripCardHints removes the five QCM hint settings from one MEMOTION card
// payload (a map decoded from the "motion_cards" form field), whatever their
// value — contract question-types.md §7.1 « Une carte QCM n'a pas d'indices »
// (#279, LOT-6, user decision 2026-10-15: ignore silently). No error, no
// rejection code: nothing a request could send becomes refused. It mutates
// card in place, so the map the caller later serializes into question.json
// is the cleaned one. Intentionally type-agnostic: a hint field with
// non-zero content on a NON-QCM card is already rejected upstream as
// CARD_TYPE_CONTENT_MISMATCH (ValidateCardTypeContent, §3.2), and a zero-
// valued one (e.g. QCM_HINTS_ENABLED:false on a SPEEDY card) is dead data
// that should not be persisted either. A nil map is a no-op.
func StripCardHints(card map[string]interface{}) {
	for _, k := range cardHintKeys {
		delete(card, k)
	}
}
