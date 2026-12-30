package game

import (
	"encoding/json"
	"strconv"
	"strings"
	"time"

	"buzzcontrol/internal/ambiancecfg"
)

// GamePhase represents the current game state
type GamePhase string

const (
	PhaseStopped   GamePhase = "STOPPED"
	PhasePrepare   GamePhase = "PREPARE"
	PhaseReady     GamePhase = "READY"
	PhaseCountdown GamePhase = "COUNTDOWN"
	PhaseStarted   GamePhase = "STARTED"
	PhasePaused    GamePhase = "PAUSED"
	PhaseRevealed  GamePhase = "REVEALED"
	PhaseEnroll    GamePhase = "ENROLL"   // Player enrollment phase (virtual players)
	PhaseNewGame   GamePhase = "NEW_GAME" // Game reset — scores/history cleared, ready to start fresh
)

// QuestionStatus represents question state (synced with GamePhase)
type QuestionStatus string

const (
	StatusAvailable QuestionStatus = "AVAILABLE"
	StatusPrepare   QuestionStatus = "PREPARE"
	StatusReady     QuestionStatus = "READY"
	StatusStarted   QuestionStatus = "STARTED"
	StatusPaused    QuestionStatus = "PAUSED"
	StatusStopped   QuestionStatus = "STOPPED"
	StatusRevealed  QuestionStatus = "REVEALED"
)

// Team represents a team in the game
type Team struct {
	Name       string `json:"NAME"`
	Color      []int  `json:"COLOR"`
	ColorName  string `json:"COLOR_NAME,omitempty"` // Named color key for LED lookup (e.g. "rouge", "bleu")
	Score      int    `json:"SCORE"`                // Calculated: TeamPoints + sum(bumpers)
	TeamPoints int    `json:"TEAM_POINTS"`          // Independent team points
	Time       int64  `json:"TIME,omitempty"`
	Status     string `json:"STATUS,omitempty"`
	Bumper     string `json:"BUMPER,omitempty"`
	Ready      bool   `json:"READY,omitempty"`
}

// AnswerColor represents a player's assigned answer color for QCM
type AnswerColor string

const (
	AnswerColorNone   AnswerColor = ""
	AnswerColorRed    AnswerColor = "RED"
	AnswerColorGreen  AnswerColor = "GREEN"
	AnswerColorYellow AnswerColor = "YELLOW"
	AnswerColorBlue   AnswerColor = "BLUE"
)

// Bumper represents a buzzer/player
type Bumper struct {
	Name        string      `json:"NAME,omitempty"`
	Team        string      `json:"TEAM,omitempty"`
	Score       int         `json:"SCORE"`
	Time        int64       `json:"TIME,omitempty"`
	Button      string      `json:"BUTTON,omitempty"`
	Status      string      `json:"STATUS,omitempty"`
	Version     string      `json:"VERSION,omitempty"`
	IP          string      `json:"IP,omitempty"`
	Protocol    string      `json:"PROTOCOL,omitempty"` // Connection protocol: "TCP" or "WebSocket" (empty = TCP for backward compat)
	Ready       bool        `json:"READY,omitempty"`
	AnswerColor AnswerColor `json:"ANSWER_COLOR,omitempty"`
	// AnsweredColor (v11.2, #255): the QCM colour ANSWERED to the current question, "" otherwise. Always serialised (no omitempty); reset wherever Time is reset (invariant: != "" implies Time > 0).
	AnsweredColor AnswerColor `json:"ANSWERED_COLOR"`
	HintsAtBuzz   int         `json:"HINTS_AT_BUZZ,omitempty"` // Number of QCM hints when player buzzed
	IsVirtual     bool        `json:"IS_VIRTUAL,omitempty"`    // True for virtual players (mobile app)
	IsVPlayer     bool        `json:"IS_VPLAYER,omitempty"`    // True for VPlayer (can answer all QCM colors)
	// OTA firmware update fields (added in v3.1.0)
	FirmwareVersion string `json:"FIRMWARE_VERSION,omitempty"` // BuzzClick firmware version reported via HELLO
	IsOutdated      bool   `json:"IS_OUTDATED,omitempty"`      // True if firmware is older than server-stored firmware
	OTAStatus       string `json:"OTA_STATUS,omitempty"`       // OTA status: "", "downloading", "flashing", "done", "error"
	OTAPercent      int    `json:"OTA_PERCENT,omitempty"`      // OTA progress percentage (0-100)
	// Connection status (added in v3.6.5) — NO omitempty: false is a meaningful value for the frontend
	Connected bool `json:"CONNECTED"` // true if buzzer is currently connected via WebSocket
	// ACK pending flag (added in v3.8.0) — omitempty: absent = false (retro-compat)
	AckPending bool `json:"ACK_PENDING,omitempty"` // true while server awaits an ACK from the buzzer
	// Connection badge state machine (added in v5.7.13, #109 Phase 1) — NO omitempty:
	// "" (hidden) must always be serialized so the frontend never falls back to a stale value.
	// Driven by engine.TransitionConn; see ConnState* constants and contracts/websocket-actions.md.
	ConnState string `json:"CONN_STATE"` // "" (hidden) | "orange" | "red" | "green"

	// ReclaimRequested (added in v5.9.x, #122) — NO omitempty: false is a
	// meaningful value the frontend relies on to clear a stale "place demandée"
	// card. Set on this bumper (the current name holder) when a PLAYER_CONNECT
	// for its name is rejected with NAME_TAKEN_OFFLINE (engine.
	// ReconnectOrCreateVirtualPlayer, case 3) — i.e. someone just failed to
	// reclaim this exact seat. Cleared on a normal ID reconnection (case 1),
	// when the animateur grants a reclaim authorization (ReleaseBumperName),
	// or implicitly when the bumper itself is deleted (the whole struct goes
	// with it).
	ReclaimRequested bool `json:"RECLAIM_REQUESTED"`

	// --- Internal bookkeeping for the reclaim authorization (#122 B3): an
	// animateur-granted, single-use, time-bounded exception to the #109 R1
	// ID-only identity rule. Unexported: never serialized:
	// reclaimAuthorizedUntil, when non-zero and in the future, means the NEXT
	// nameless PLAYER_CONNECT matching this bumper's name may reattach to it
	// instead of being rejected — consumed (reset to zero) on first use, on
	// expiry, or on a normal ID reconnection in the meantime.
	reclaimAuthorizedUntil time.Time

	// --- Internal bookkeeping for the CONN_STATE "green" minimum display window
	// (D2/D3, added in v5.7.14, #109 Phase 2). Unexported: encoding/json only
	// serializes exported fields, so these never reach the wire regardless of tags.
	greenSince     time.Time // when this bumper last transitioned to "green" (Reconnect)
	confirmPending bool      // a DeliveryConfirmed arrived early; engine.ConfirmDelivery
	//                          scheduled a timer to apply it once the window closes.

	// skipNextMessageLost (added in v5.7.21, #109 conn-state fix): set whenever a
	// Disconnect transition just turned this bumper orange. The very next
	// ApplyVPlayerBroadcastConnEvents evaluation consumes it (sets it back to
	// false) WITHOUT firing MessageLost — the broadcast that announces "this
	// VJoueur just disconnected" is not itself a message it should have
	// received. Any broadcast AFTER that one applies MessageLost normally.
	// Without this, orange -> red happened within the same broadcast that set
	// orange, so orange was never actually visible to the admin.
	skipNextMessageLost bool
}

// ConnState values for Bumper.ConnState — connection badge state machine (v5.7.13, #109).
// Scope: only participants (Team != "") ever carry a non-hidden value; see
// engine.TransitionConn / engine.ConnEvent for the transition table.
const (
	ConnStateHidden = ""       // no connection issue to show (or non-participant / never connected)
	ConnStateOrange = "orange" // disconnected, no message lost yet
	ConnStateRed    = "red"    // disconnected AND at least one message was missed while down
	ConnStateGreen  = "green"  // just reconnected — minimum display window (timer added in Phase 2)
)

// BuzzState represents the buzz state of a buzzer relative to the current round.
// The server tracks this per-buzzer to drive the LED state machine.
type BuzzState string

const (
	// BuzzStateNone means nobody has buzzed yet (or the round was reset).
	BuzzStateNone BuzzState = "NONE"
	// BuzzStateMoi means this buzzer is the first buzz of its team.
	BuzzStateMoi BuzzState = "MOI"
	// BuzzStateEquipe means a team-mate buzzed first; this buzzer came after.
	BuzzStateEquipe BuzzState = "EQUIPE"
	// BuzzStateAutre means at least one other team has buzzed, but not this buzzer's team.
	BuzzStateAutre BuzzState = "AUTRE"
)

// QuestionType represents the type of question
type QuestionType string

const (
	QuestionTypeSpeedy   QuestionType = "SPEEDY"
	QuestionTypeQCM      QuestionType = "QCM"
	QuestionTypeMemory   QuestionType = "MEMORY"
	QuestionTypeMemotion QuestionType = "MEMOTION" // NEW (v5.0.0): grid of cards with 3 faces
	QuestionTypeArdoise  QuestionType = "ARDOISE"  // NEW (v5.6.0): free-text answer via virtual keyboard
	QuestionTypeRafale   QuestionType = "RAFALE"   // NEW (v8.0.0, #107): timed round drawing from the RAFALE reservoir — contracts/rafale.md
	// QuestionTypeEntracte (v9.0.0, #214): a déroulé entry that raises the
	// pre-existing ENTRACTE flag (GameState.Entracte, v6.5.2 #119) from its
	// OWN per-occurrence config on START — a second trigger for that same
	// mechanism, not a new one. See TypedContent.EntracteConfig and
	// contracts/game-state.md §"Second déclencheur — entracte programmée".
	QuestionTypeEntracte QuestionType = "ENTRACTE"
	// QuestionTypeRoue (v12.0.0, #144/#145): "Roue de la Fortune" — a phrase to
	// guess letter by letter, a wheel drawing the value of each consonant —
	// contracts/roue.md.
	QuestionTypeRoue QuestionType = "ROUE"
	// QuestionTypePicto (v13.0.0, #191): "Picto" — one team's drawer draws a
	// secret word on a tablet, the team guesses it orally — contracts/picto.md.
	QuestionTypePicto QuestionType = "PICTO"
	// QuestionTypeRafalePicto (v13.1.0, #318): "Rafale Picto" — one team has as many words as possible guessed
	// within the question's TIME, with passes — contracts/picto.md §17. Same drawn round as PICTO (family).
	QuestionTypeRafalePicto QuestionType = "RAFALE_PICTO"
	// QuestionTypeIntrus (v14.0.0, #332): "Intrus" — find the good answers of a theme without falling on an odd
	// one out — contracts/intrus.md.
	QuestionTypeIntrus QuestionType = "INTRUS"
)

// KeyboardType represents the virtual keyboard layout for ARDOISE questions
type KeyboardType string

const (
	KeyboardTypeAZERTY KeyboardType = "AZERTY"
	KeyboardTypeNumpad KeyboardType = "NUMPAD"
)

// ArdoiseAnswer holds a team's free-text answer for an ARDOISE question
type ArdoiseAnswer struct {
	Text        string `json:"TEXT"`         // Current answer text
	StartedAt   int64  `json:"STARTED_AT"`   // Timestamp in microseconds of the FIRST non-empty character (frozen, #117)
	SubmittedAt int64  `json:"SUBMITTED_AT"` // Timestamp in microseconds (last update)
	// v11.2 (#246) — always serialised (no omitempty): final text received and
	// acknowledged (ARDOISE_FINAL), and its FNV-1a hash ("" while not received).
	Received     bool   `json:"RECEIVED"`
	ReceivedHash string `json:"RECEIVED_HASH"`
}

// PointsTarget represents who receives points for a question
type PointsTarget string

const (
	PointsTargetPlayer PointsTarget = "PLAYER"
	PointsTargetTeam   PointsTarget = "TEAM"
)

// QuestionCategory represents the category of a question
type QuestionCategory string

const (
	CategoryNone          QuestionCategory = ""
	CategoryGeography     QuestionCategory = "GEOGRAPHY"
	CategoryEntertainment QuestionCategory = "ENTERTAINMENT"
	CategoryHistory       QuestionCategory = "HISTORY"
	CategoryArts          QuestionCategory = "ARTS"
	CategoryScience       QuestionCategory = "SCIENCE"
	CategorySports        QuestionCategory = "SPORTS"
	CategoryFood          QuestionCategory = "FOOD"
	CategoryAnimals       QuestionCategory = "ANIMALS"
)

// QCMAnswers holds the 4 possible answers for a QCM question
type QCMAnswers struct {
	Red    string `json:"RED"`
	Green  string `json:"GREEN"`
	Yellow string `json:"YELLOW"`
	Blue   string `json:"BLUE"`
}

// MemoryCard represents a card in the Memory game (text OR image)
type MemoryCard struct {
	Text    string `json:"TEXT,omitempty"`
	Image   string `json:"IMAGE,omitempty"`
	IsImage bool   `json:"IS_IMAGE"`
}

// MemoryPair represents a pair of cards to match in the Memory game
type MemoryPair struct {
	ID    int        `json:"ID"`
	Card1 MemoryCard `json:"CARD1"`
	Card2 MemoryCard `json:"CARD2"`
}

// MemoryMode represents the gameplay mode for Memory game
type MemoryMode string

const (
	MemoryModeSolo           MemoryMode = "SOLO"
	MemoryModeChacunSonTour  MemoryMode = "CHACUN_SON_TOUR"
	MemoryModeTantQueJeGagne MemoryMode = "TANT_QUE_JE_GAGNE"
)

// RafaleMode is Question.RafaleMode's value set — contracts/rafale.md §3.4.
// TypedContent.RafaleMode itself stays a plain string (mirrors
// Question.MotionMode), these constants exist for comparison, same idiom as
// MemoryMode above.
type RafaleMode string

const (
	RafaleModeSolo           RafaleMode = "SOLO"              // one team, no rotation ever (#107)
	RafaleModeChacunSonTour  RafaleMode = "CHACUN_SON_TOUR"   // rotates after every question regardless of outcome
	RafaleModeTantQueJeGagne RafaleMode = "TANT_QUE_JE_GAGNE" // rotates only on an incorrect answer/timeout; a correct answer keeps the hand
	RafaleModeMaillonFaible  RafaleMode = "MAILLON_FAIBLE"    // rotates every question like CHACUN_SON_TOUR, but the counter resets to 0 on an incorrect answer (best kept separately, RAFALE_TEAM_BEST)
)

// TypedContent holds the fields that carry a QuestionType's own content —
// QCM answers, MEMORY pairs, ARDOISE keyboard layout, and the plain-text
// ANSWER shared by SPEEDY/ARDOISE. Embedded anonymously (flat, no JSON
// nesting) in both Question and MotionCard so a nested card and a top-level
// question expose the exact same field names on the wire for a given type —
// contracts/question-types.md §2. Field tags are byte-for-byte the ones
// Question already used before this refactor; moving them into a shared
// struct changes nothing about the JSON they produce.
//
// Answer is deliberately `omitempty` here even though Question.Answer
// (declared directly on Question, below) is not: Question keeps its own
// explicit ANSWER field, which — per Go's embedded-field JSON precedence
// (shallower field wins) — always shadows this one for Question, so this
// field never actually fires for the question host; only MotionCard could
// ever populate it. Without omitempty here, every existing MEMOTION card
// (which never carries ANSWER) would gain an "ANSWER":"" key it never had.
//
// ⚠️ v7.1.0 (#187): this field's only prior justification — ARDOISE-in-card
// (#186) — was abandoned before implementation ("not planned", 2026-08-24,
// contract §2's "Mise à jour v7.1.0" note). The `omitempty` tag stays
// anyway: removing it would give every existing MEMOTION card a fresh
// "ANSWER":"" key it never had, breaking the byte-for-byte round-trip of
// the 85 question.json fixtures (models_roundtrip_test.go). It now exists
// purely to preserve that invariant, not in anticipation of a consumer —
// do not "clean it up" because #186 is closed.
type TypedContent struct {
	// SPEEDY (MotionCard only — Question.Answer below is authoritative for
	// the question host). No nestable type actually populates this field in
	// v7.1.0 — see the doc comment above.
	Answer string `json:"ANSWER,omitempty"`
	// QCM
	QCMAnswers        *QCMAnswers `json:"QCM_ANSWERS,omitempty"`
	QCMCorrect        string      `json:"QCM_CORRECT,omitempty"`
	QCMHintsEnabled   bool        `json:"QCM_HINTS_ENABLED,omitempty"`
	QCMHintThreshold1 float64     `json:"QCM_HINT_THRESHOLD_1,omitempty"`
	QCMHintThreshold2 float64     `json:"QCM_HINT_THRESHOLD_2,omitempty"`
	QCMPenalty1       float64     `json:"QCM_PENALTY_1,omitempty"`
	QCMPenalty2       float64     `json:"QCM_PENALTY_2,omitempty"`
	// ARDOISE — question host only. Not nestable in a MEMOTION card: #186
	// closed "not planned" (2026-08-24, contract §7.2) before it shipped.
	ArdoiseKeyboardType KeyboardType `json:"ARDOISE_KEYBOARD_TYPE,omitempty"`
	// MEMORY — question host AND, since #187 (v7.1.0), a MEMOTION card
	// (contract §7.3). MemoryMode is read for the question host only; a
	// MEMORY card ignores it entirely (contract §6.3) — it is always played
	// by exactly one team, the current MEMOTION team, and never rotates on
	// its own.
	MemoryPairs  []MemoryPair  `json:"MEMORY_PAIRS,omitempty"`
	MemoryConfig *MemoryConfig `json:"MEMORY_CONFIG,omitempty"`
	MemoryMode   string        `json:"MEMORY_MODE,omitempty"`
	// RAFALE (v8.0.0, #107, contracts/rafale.md §3.3) — question host only,
	// never nestable in a MEMOTION card (RAFALE has no notion of a single
	// card; it drives a whole timed round). Unlike QCM/MEMORY, a RAFALE
	// "question" carries no statement of its own here — TIME/POINTS
	// (declared directly on Question, reused per §3.3) plus these fields
	// are the round's CONFIGURATION; the actual questions come from the
	// reservoir (RafaleQuestion, rafale_store.go), drawn at play time.
	//
	// Category/difficulty filter — history: RAFALE_CATEGORIES (multi,
	// []string) was removed in favor of the generic Question.Category field
	// (v8.0.0 bugfix, 2026-08-29, #107) because RAFALE was the only type
	// introducing multi-category selection and the generic question card
	// only ever read question.CATEGORY, never a type-specific field.
	// REINTRODUCED (v9.0.0, #216, milestone v9.0.0) as RafaleCategories
	// below, alongside a NEW RafaleDifficulties (difficulty was never multi
	// before #216) — decision explicitly confirmed by the user after
	// production feedback, NOT a reversal of the #107 fix: this time the
	// card displays N chips instead of one scalar value (frontend, contract
	// §3.3 [BREAKING] entry), so the generic-field constraint that caused
	// #107 no longer applies. Question.Category and RafaleDifficulty below
	// are KEPT, read-only, as the retro-compatible source for a question
	// saved before #216 — see EffectiveRafaleCategories/
	// EffectiveRafaleDifficulties, the ONLY correct way to read either axis
	// (never these fields directly, never RafaleCategories/RafaleDifficulties
	// directly either).
	RafaleCategories []string `json:"RAFALE_CATEGORIES,omitempty"`
	// RafaleDifficulty: omitempty like every other TypedContent field in
	// this struct (models_roundtrip_test.go enforces byte-for-byte fixture
	// round-trips — a foreign type's owned field must never appear on the
	// wire for a question that doesn't carry it). 0 is not a valid
	// difficulty (1..3). Legacy mono field (pre-#216) — kept for
	// retro-compatible reading only, see EffectiveRafaleDifficulties; a
	// question saved from #216 onward carries RafaleDifficulties instead.
	RafaleDifficulty   int    `json:"RAFALE_DIFFICULTY,omitempty"`
	RafaleDifficulties []int  `json:"RAFALE_DIFFICULTIES,omitempty"`  // #216 — 1..3 each, N per manche
	RafaleMode         string `json:"RAFALE_MODE,omitempty"`          // SOLO | CHACUN_SON_TOUR | TANT_QUE_JE_GAGNE | MAILLON_FAIBLE (contract §3.4)
	RafaleQuestionTime int    `json:"RAFALE_QUESTION_TIME,omitempty"` // seconds per question, default 3 — NOT GameState.RafaleQuestionTime (the live countdown; same JSON key, different struct, contract §4 note)
	RafaleMaxQuestions int    `json:"RAFALE_MAX_QUESTIONS,omitempty"` // hard cap, default 100, max 100
	// RafalePointsByDifficulty (#216, contract §3.3/§216-Q7) — free-entry
	// points-per-difficulty barème (difficulty 1..3 → points), admin-typed,
	// never derived from POINTS automatically. A difficulty absent from this
	// map, or present with a value <=0, falls back to the manche's generic
	// POINTS field — see resolveRafalePoints (engine.go), the SOLE reader of
	// this field. A round configured before #216 (map nil/empty) behaves
	// exactly as before: every question worth the flat POINTS value.
	RafalePointsByDifficulty map[int]int `json:"RAFALE_POINTS_BY_DIFFICULTY,omitempty"`
	// RafaleRoundTime (v9.0.0, #217, contracts/rafale.md §14.2/§14.3) — a
	// MEMOTION card's OWN round duration, in seconds. Meaningless for a
	// classic RAFALE round hosted by a Question (which uses the generic
	// Question.TIME field for its round timer, contract §2.2) — this field
	// exists specifically because MotionCard has no equivalent of Question's
	// TIME field, and every OTHER nestable type's per-card timer shares the
	// HOST question's TIME (see cmd/server/main.go handleMotionFlip) rather
	// than needing its own. A RAFALE card needs a card-own value ("durée
	// propre", task #217), so it gets a dedicated OwnedField instead.
	RafaleRoundTime int `json:"RAFALE_ROUND_TIME,omitempty"`
	// RafaleAlphabetical / RafaleWheelLayout (v11.4.0, #282, contracts/
	// rafale.md §15.2) — the "Alphabétique" option of a classic RAFALE round
	// and its TV presentation ("strip" default | "arc"). omitempty like every
	// TypedContent field (§3.3); ignored by a MEMOTION RAFALE card (§14).
	RafaleAlphabetical bool   `json:"RAFALE_ALPHABETICAL,omitempty"`
	RafaleWheelLayout  string `json:"RAFALE_WHEEL_LAYOUT,omitempty"`

	// EntracteConfig (v9.0.0, #214) — the per-occurrence panel configuration
	// of an ENTRACTE-type question, question host only, never nestable
	// (contract question-types.md §7.4). Reuses the EntracteConfig type
	// already defined for GameState.EntracteConfig/.EntracteConfigSaved
	// as-is — same precedent as TypedContent.MemoryConfig *MemoryConfig.
	// Pointer + omitempty: nil for every other question type, and for an
	// ENTRACTE question that has genuinely never been configured (defense
	// in depth — the editor always sets one before save).
	//
	// Raised into GameState.Entracte/.EntracteConfig directly at this
	// question's own START (never GameState.EntracteConfigSaved, the
	// global config, which this field must NEVER overwrite) — see
	// contracts/game-state.md §"Second déclencheur — entracte programmée"
	// for the full mechanism and the automatic-restoration rule on exit.
	EntracteConfig *EntracteConfig `json:"ENTRACTE_CONFIG,omitempty"`

	// ROUE (v12.0.0, #145, contracts/roue.md §3) — question host only, never
	// nestable. RoueShowLetters is written ONLY when false: absent means true
	// (see EffectiveRoueShowLetters). The phrase is never copied into ANSWER.
	RouePhrase        string `json:"ROUE_PHRASE,omitempty"`
	RoueMode          string `json:"ROUE_MODE,omitempty"`         // SOLO | CHACUN_SON_TOUR | TANT_QUE_JE_GAGNE (default)
	RoueGainsRule     string `json:"ROUE_GAINS_RULE,omitempty"`   // WINNER_ONLY (default) | ALL_TEAMS
	RoueWheelLayout   string `json:"ROUE_WHEEL_LAYOUT,omitempty"` // strip (default) | arc
	RoueShowLetters   *bool  `json:"ROUE_SHOW_LETTERS,omitempty"` // nil/true = shown, false = hidden
	RoucePresentation string `json:"ROUE_PRESENTATION,omitempty"` // public hint, 80 chars max
	// v12.1.0 #147 (contracts/roue.md §15.1.1): vowel purchase. RoueBuyVowels is written ONLY when false (absent = true).
	RoueBuyVowels    *bool  `json:"ROUE_BUY_VOWELS,omitempty"`
	RoueVowelTiming  string `json:"ROUE_VOWEL_TIMING,omitempty"`  // BEFORE (default) | AFTER | BOTH
	RoueVowelsBefore string `json:"ROUE_VOWELS_BEFORE,omitempty"` // ONE | MANY (default)
	RoueVowelsAfter  string `json:"ROUE_VOWELS_AFTER,omitempty"`  // ONE | MANY (default)
	RoueVowelPrice   int    `json:"ROUE_VOWEL_PRICE,omitempty"`   // 1..1 000 000, absent = 250
	RoueVowelGain    string `json:"ROUE_VOWEL_GAIN,omitempty"`    // NONE (default) | REFUND | PER_OCCURRENCE
	// v12.1.0 #309 (contract §16.2): present = customised for this question, absent = follows the global setting.
	// Nullable: a customised 0 is valid. A LOT-1 file (ROUE_BONUS_COUNT > 0 only) loads as a customised BONUS count.
	RoueWheelMaxPoints     *int `json:"ROUE_WHEEL_MAX_POINTS,omitempty"`
	RoueWheelStep          *int `json:"ROUE_WHEEL_STEP,omitempty"`
	RoueWheelBankruptCount *int `json:"ROUE_WHEEL_BANKRUPT_COUNT,omitempty"`
	RoueWheelLoseTurnCount *int `json:"ROUE_WHEEL_LOSE_TURN_COUNT,omitempty"`
	RoueBonusCount         *int `json:"ROUE_BONUS_COUNT,omitempty"` // BONUS marks laid on points cases (v12.2.0 #316; v12.1.0 #308: added cases), 0 (absent) to 4
	// v12.2.0 #317 (contract §17.5): EPHEMERAL | PERMANENT, present = customised for this question, absent = global.
	RoueBonusMode string `json:"ROUE_BONUS_MODE,omitempty"`

	// PICTO (v13.0.0, #191, contracts/picto.md §4) — question host only, never
	// nestable. 1 to 20 words (rules §3.1, see picto_words.go), one of which is
	// drawn at each START. SECRET: stripped from TV / tablet messages (§10).
	PictoWords []string `json:"PICTO_WORDS,omitempty"`
	// v13.1.0 (#324, contracts/picto.md §17.2) — source of the word: "" / WORDS = the question's own words
	// (v13.0.0 behaviour, free draw), RESERVOIR = the Pool Picto (stratified draw, "used" marking). The filter
	// (categories × difficulties) is required with the RESERVOIR source and not secret.
	PictoSource       string   `json:"PICTO_SOURCE,omitempty"`
	PictoCategories   []string `json:"PICTO_CATEGORIES,omitempty"`
	PictoDifficulties []int    `json:"PICTO_DIFFICULTIES,omitempty"`

	// RAFALE_PICTO (v13.1.0, #318, contracts/picto.md §17.2) — exclusive OwnedFields of the type (the registry
	// forbids a field shared between two types): same word-source block as PICTO under its own prefix, plus the
	// passes and the end of the pool. All omitempty. RAFALE_PICTO_WORDS is SECRET (stripped from TV / tablets).
	RafalePictoSource       string   `json:"RAFALE_PICTO_SOURCE,omitempty"`
	RafalePictoWords        []string `json:"RAFALE_PICTO_WORDS,omitempty"`
	RafalePictoCategories   []string `json:"RAFALE_PICTO_CATEGORIES,omitempty"`
	RafalePictoDifficulties []int    `json:"RAFALE_PICTO_DIFFICULTIES,omitempty"`
	RafalePictoPassCost     int      `json:"RAFALE_PICTO_PASS_COST,omitempty"`  // 0 to 100 points taken per pass; 0 = free
	RafalePictoPassLimit    int      `json:"RAFALE_PICTO_PASS_LIMIT,omitempty"` // 0 = unlimited, 1 = a single pass
	RafalePictoPoolEnd      string   `json:"RAFALE_PICTO_POOL_END,omitempty"`   // END (default) | LOOP

	// INTRUS (v14.0.0, #332, contracts/intrus.md §3) — question host only, never nestable. INTRUS_WRONG is SECRET
	// (SecretQuestionFields): never sent to the TV nor the tablets. Question fields: omitempty allowed.
	IntrusItems            []IntrusItem `json:"INTRUS_ITEMS,omitempty"`             // 4 to 12 propositions
	IntrusWrong            []string     `json:"INTRUS_WRONG,omitempty"`             // IDs of the odd ones out — SECRET
	IntrusMode             string       `json:"INTRUS_MODE,omitempty"`              // SOLO (default) | CHACUN_SON_TOUR | TANT_QUE_JE_GAGNE
	IntrusDisplay          string       `json:"INTRUS_DISPLAY,omitempty"`           // VISIBLE (default) | HIDDEN
	IntrusMemorizeDuration int          `json:"INTRUS_MEMORIZE_DURATION,omitempty"` // HIDDEN only: 0 (no memorisation) or 3..120 seconds
	IntrusSuddenDeath      bool         `json:"INTRUS_SUDDEN_DEATH,omitempty"`
	IntrusReset            bool         `json:"INTRUS_RESET,omitempty"`         // TANT_QUE_JE_GAGNE only
	IntrusWrongPenalty     WrongPenalty `json:"INTRUS_WRONG_PENALTY,omitempty"` // -100..0, ignored with the reset
}

// RAFALE_PICTO_POOL_END values (contracts/picto.md §17.2).
const (
	PictoPoolEndEnd  = "END"
	PictoPoolEndLoop = "LOOP"
)

// PictoConfig is the word-source configuration of a Picto-family question, read through ONE accessor so the
// engine never branches on the field prefix: PICTO_* for the PICTO type, RAFALE_PICTO_* for RAFALE_PICTO.
type PictoConfig struct {
	Rafale       bool // RAFALE_PICTO (several words, passes) — false for PICTO (one word)
	Source       string
	Words        []string
	Categories   []string
	Difficulties []int
	PassCost     int
	PassLimit    int  // 0 = unlimited (RAFALE_PICTO)
	PoolLoop     bool // POOL_END = LOOP
}

// PictoConfig returns the Picto-family configuration of q (zero value for any other type).
func (q *Question) PictoConfig() PictoConfig {
	if q == nil {
		return PictoConfig{}
	}
	switch q.Type {
	case QuestionTypeRafalePicto:
		src := PictoSourceWords
		if q.RafalePictoSource == PictoSourceReservoir {
			src = PictoSourceReservoir
		}
		return PictoConfig{Rafale: true, Source: src, Words: q.RafalePictoWords, Categories: q.RafalePictoCategories,
			Difficulties: q.RafalePictoDifficulties, PassCost: q.RafalePictoPassCost, PassLimit: q.RafalePictoPassLimit,
			PoolLoop: q.RafalePictoPoolEnd == PictoPoolEndLoop}
	case QuestionTypePicto:
		return PictoConfig{Source: q.EffectivePictoSource(), Words: q.PictoWords, Categories: q.PictoCategories,
			Difficulties: q.PictoDifficulties}
	}
	return PictoConfig{}
}

// PICTO_SOURCE values (contracts/picto.md §17.2).
const (
	PictoSourceWords     = "WORDS"
	PictoSourceReservoir = "RESERVOIR"
)

// EffectivePictoSource returns the source of the word: absent (every v13.0.0 question) = WORDS.
func (tc TypedContent) EffectivePictoSource() string {
	if tc.PictoSource == PictoSourceReservoir {
		return PictoSourceReservoir
	}
	return PictoSourceWords
}

// Effective vowel settings (contract §15.1.1: absent = default).
func (tc TypedContent) EffectiveRoueBuyVowels() bool {
	return tc.RoueBuyVowels == nil || *tc.RoueBuyVowels
}
func (tc TypedContent) EffectiveRoueVowelTiming() string {
	if tc.RoueVowelTiming == "" {
		return RoueVowelTimingBefore
	}
	return tc.RoueVowelTiming
}
func (tc TypedContent) EffectiveRoueVowelsBefore() string {
	if tc.RoueVowelsBefore == "" {
		return RoueVowelsMany
	}
	return tc.RoueVowelsBefore
}
func (tc TypedContent) EffectiveRoueVowelsAfter() string {
	if tc.RoueVowelsAfter == "" {
		return RoueVowelsMany
	}
	return tc.RoueVowelsAfter
}
func (tc TypedContent) EffectiveRoueVowelPrice() int {
	if tc.RoueVowelPrice <= 0 {
		return RoueDefaultVowelPrice
	}
	return tc.RoueVowelPrice
}
func (tc TypedContent) EffectiveRoueVowelGain() string {
	if tc.RoueVowelGain == "" {
		return RoueVowelGainNone
	}
	return tc.RoueVowelGain
}

// EffectiveRoueShowLetters reports whether the letters already proposed are
// shown on the TV/tablets for this question (absent = true, contract §3).
func (tc TypedContent) EffectiveRoueShowLetters() bool {
	return tc.RoueShowLetters == nil || *tc.RoueShowLetters
}

// EffectiveRafaleCategories returns q's RAFALE round categories, converting
// a legacy mono Question.Category into a one-element list when
// RafaleCategories itself is empty (#216, contract §3.3 "216-Q6: conversion
// automatique en lecture") — the retro-compatible reading EVERY consumer of
// a RAFALE round's category filter must use instead of reading either field
// directly (precedent: MotionCard.EffectiveType()). Returns nil when
// neither is set (unconfigured round — engine-side callers must treat nil
// as "matches nothing", never a wildcard, same discipline as before #216).
func (q *Question) EffectiveRafaleCategories() []string {
	if len(q.RafaleCategories) > 0 {
		return q.RafaleCategories
	}
	if q.Category != "" {
		return []string{string(q.Category)}
	}
	return nil
}

// EffectiveRafaleDifficulties returns q's RAFALE round difficulties,
// converting a legacy mono RafaleDifficulty into a one-element list when
// RafaleDifficulties itself is empty (#216, contract §3.3, same "216-Q6"
// conversion as EffectiveRafaleCategories above — read together, never
// separately, by every consumer of a RAFALE round's filter). Returns nil
// when neither is set, or the legacy value is outside 1..3 (never a
// wildcard).
func (q *Question) EffectiveRafaleDifficulties() []int {
	if len(q.RafaleDifficulties) > 0 {
		return q.RafaleDifficulties
	}
	if q.RafaleDifficulty >= 1 && q.RafaleDifficulty <= 3 {
		return []int{q.RafaleDifficulty}
	}
	return nil
}

// MotionCard represents one card in a MEMOTION grid (3 faces: RECTO, VERSO, REVEAL)
type MotionCard struct {
	ID string `json:"ID"` // Unique identifier (e.g. "mc-1")
	// Type is the card's own game type — absent/"" means SPEEDY (#184,
	// contract §3). Validated at registration (internal/game/question_types.go
	// registry: must be known and NestableInMotionCard) and at
	// SelectMotionCard (engine.go). Never MEMOTION — nesting depth is
	// capped at 1 (contract §1).
	Type          QuestionType `json:"TYPE,omitempty"`
	RectoTheme    string       `json:"RECTO_THEME"`              // Theme/title shown on front face
	RectoImage    string       `json:"RECTO_IMAGE,omitempty"`    // Optional image on front face (data/files/ path)
	Difficulty    int          `json:"DIFFICULTY"`               // 1 | 2 | 3 → 1pt | 3pt | 5pt
	QuestionText  string       `json:"QUESTION_TEXT,omitempty"`  // Question text (VERSO face)
	QuestionImage string       `json:"QUESTION_IMAGE,omitempty"` // Optional question image
	AnswerText    string       `json:"ANSWER_TEXT,omitempty"`    // Answer text (REVEAL face)
	AnswerImage   string       `json:"ANSWER_IMAGE,omitempty"`   // Optional answer image
	// PointsRule is this card's own points-award rule (#184, B-B5, contract
	// §6.2) — absent ⇒ STARS, the pre-#184 star-based scale, unchanged.
	PointsRule *PointsRule `json:"POINTS_RULE,omitempty"`

	// Sound* (v11.6.0, #235, contracts/sound.md §14.4) — média sonore de la
	// carte, joué au retournement (remplace le son d'hôte, sans reprise — D9).
	// Champs COMMUNS de carte : jamais dans OwnedFields, conservés quel que soit
	// le TYPE de la carte. Sound = "/question/<qid>/motion_<cardID>_sound_<rand4>.wav" ;
	// SoundTimerDelayed diffère le chrono DE LA CARTE ; omitempty comme Question.SOUND
	// (question.json sans son : octet pour octet identique).
	Sound             string `json:"SOUND,omitempty"`
	SoundTimerDelayed bool   `json:"SOUND_TIMER_DELAYED,omitempty"`
	SoundLoop         bool   `json:"SOUND_LOOP,omitempty"`

	TypedContent // embedded flat — QCM_*/MEMORY_*/ARDOISE_KEYBOARD_TYPE/ANSWER for a typed card (#184, contract §2/§3)
}

// EffectiveType returns c.Type, defaulting to SPEEDY when absent — the
// retro-compatible reading every consumer of MotionCard.Type must use
// instead of comparing the raw field to "" (contract §3: "absent ou ”
// ⇒ SPEEDY").
func (c *MotionCard) EffectiveType() QuestionType {
	if c.Type == "" {
		return QuestionTypeSpeedy
	}
	return c.Type
}

// PointsRuleMode is PointsRule.Mode — contract §6.2.
type PointsRuleMode string

const (
	// PointsRuleModeStars is the default (absent MODE ⇒ STARS too, see
	// PointsRule's doc comment): the pre-#184 star-based scale
	// (MotionConfig.POINTS_<n>_STAR if >0, else DIFFICULTY→1/3/5),
	// unchanged — engine.go's motionCardPoints.
	PointsRuleModeStars PointsRuleMode = "STARS"
	// PointsRuleModeFixed awards VALUE if the type's outcome reports
	// Units > 0, else 0 — a card whose value doesn't depend on difficulty.
	PointsRuleModeFixed PointsRuleMode = "FIXED"
	// PointsRuleModePerUnit awards VALUE × Units — a progression type with a
	// static, editor-set value per unit.
	PointsRuleModePerUnit PointsRuleMode = "PER_UNIT"
	// PointsRuleModeStarsProrata awards the card's own star-scale points
	// (motionCardPoints, same source as the STARS default) prorated by
	// Units/UnitsTotal — no VALUE. Default POINTS_RULE of a MEMORY card
	// (#187, contract §6.2/§6.3): the card is worth its stars like any
	// other, and the type only ever distributes a fraction of them — no
	// points setting independent of the star scale is introduced. VALUE is
	// ignored under this mode.
	PointsRuleModeStarsProrata PointsRuleMode = "STARS_PRORATA"
)

// PointsRule is a MotionCard's own points-award rule — contract §6.2. The
// scoring authority always belongs to the host (never to the nested type,
// which only ever reports a TypeOutcome), so this lives on MotionCard, not
// on TypedContent. Absent (nil) ⇒ STARS with the current-behavior star
// scale, same as an explicit {"MODE":"STARS"}.
type PointsRule struct {
	Mode  PointsRuleMode `json:"MODE,omitempty"`
	Value int            `json:"VALUE,omitempty"`
}

// TypeOutcome is what a nested type implementation reports back to its
// host after a round — contract §6.1: "un type ne rend qu'un résultat".
// Units defaults to 1 for any binary (won/lost) type; a progression type
// reports its own count AND its own denominator in UnitsTotal (#187, MEMORY
// prorata, contract §6.1) — the host divides but must never itself know
// what a "unit" is (e.g. a MEMORY pair). motionCardPointsForOutcome takes
// (units, unitsTotal) as plain ints rather than a literal value of this
// struct, but the data shape is the one documented here. Not yet produced
// anywhere as a literal Go value — #185 (QCM-in-card) is designated via the
// existing MEMOTION_DONE action exactly like SPEEDY, not through this
// struct; documented here because #187 must be able to assume it's part of
// the core contract, and adding it after the fact would reopen engine.go
// (forbidden by #184's agnosticity test, contract §10).
type TypeOutcome struct {
	WinnerTeam string // "" = nobody
	Units      int    // realised — 1 = won, 0 = lost for a binary type
	UnitsTotal int    // realisable maximum — 0 for a binary type (#187)
}

// MemoryConfig holds configuration for the Memory game
type MemoryConfig struct {
	FlipDelay          float64 `json:"FLIP_DELAY"`           // seconds before card flips back (default: 3)
	PointsPerPair      int     `json:"POINTS_PER_PAIR"`      // points per found pair (default: 10)
	ErrorPenalty       int     `json:"ERROR_PENALTY"`        // penalty per error (default: 0)
	CompletionBonus    int     `json:"COMPLETION_BONUS"`     // bonus if all pairs found (default: 0)
	UseTimer           bool    `json:"USE_TIMER"`            // true = global timer, false = unlimited
	MemorizeTime       int     `json:"MEMORIZE_TIME"`        // seconds for memorization countdown (default: 5)
	ShowDuringMemorize bool    `json:"SHOW_DURING_MEMORIZE"` // show cards during memorization countdown (default: true)
	RevealDelay        float64 `json:"REVEAL_DELAY"`         // seconds between each pair reveal at end (default: 0.5)
}

// MotionConfig holds configuration for the MEMOTION game
type MotionConfig struct {
	Points1Star int `json:"POINTS_1_STAR"` // points for 1-star cards (default: 1)
	Points2Star int `json:"POINTS_2_STAR"` // points for 2-star cards (default: 3)
	Points3Star int `json:"POINTS_3_STAR"` // points for 3-star cards (default: 5)
}

// MotionSubPhase represents the current sub-phase of a MEMOTION round
// (GameState.MotionSubPhase, "" outside a MEMOTION question).
type MotionSubPhase string

const (
	MotionSubPhaseMemorize MotionSubPhase = "MEMORIZE" // Secret Mode countdown before the grid is shown
	MotionSubPhaseGrid     MotionSubPhase = "GRID"     // Grid of cards, none selected
	MotionSubPhaseSelected MotionSubPhase = "SELECTED" // One card selected, RECTO face shown fullscreen
	MotionSubPhaseQuestion MotionSubPhase = "QUESTION" // Selected card flipped, VERSO face + timer
	MotionSubPhaseReveal   MotionSubPhase = "REVEAL"   // Selected card's answer (REVEAL face) shown
)

// MotionCardState represents the state of one card in GameState.MotionCardStates.
type MotionCardState string

const (
	MotionCardStateUnplayed MotionCardState = "UNPLAYED" // not yet selected this question
	MotionCardStateSelected MotionCardState = "SELECTED" // currently selected, RECTO shown
	MotionCardStateQuestion MotionCardState = "QUESTION" // currently flipped, VERSO shown
	MotionCardStateRevealed MotionCardState = "REVEALED" // currently revealed, REVEAL shown
	MotionCardStateDone     MotionCardState = "DONE"     // played, DoneMotionCard called
)

// AllQuestionTypes returns the full registry of question types, i.e. the 7
// values QuestionType may take (v9.0.0, #214, adds QuestionTypeEntracte).
// Exported as a test-exhaustiveness helper — see contracts/question-types.md
// §10 (test d'agnosticité) — not consumed by production code in v7.0.0.
func AllQuestionTypes() []QuestionType {
	return []QuestionType{
		QuestionTypeSpeedy,
		QuestionTypeQCM,
		QuestionTypeMemory,
		QuestionTypeMemotion,
		QuestionTypeArdoise,
		QuestionTypeRafale,
		QuestionTypeEntracte,
		QuestionTypeRoue,
		QuestionTypePicto,
		QuestionTypeRafalePicto,
		QuestionTypeIntrus,
	}
}

// PoolEntry is one entry of a reservoir (EntryPool, pool_store.go) — a
// global pool of text-only entries, independent from Quiz/MEMOTION questions
// (contracts/rafale.md §2.4/§3.1, milestone #16, #197; generalised by
// contracts/picto-pool.md §2). RAFALE: Question = statement, Answer =
// expected answer. PICTO (v13.1.0): Question = the word, Answer = always "".
// Stored as a single file per instance (files/<name>/reservoir.json), never
// one directory per entry: entries carry no media (arbitrage D3).
type PoolEntry struct {
	ID         string           `json:"ID"`         // stable identifier, unique within the reservoir
	Question   string           `json:"QUESTION"`   // statement (RAFALE) or word (PICTO), text only
	Answer     string           `json:"ANSWER"`     // expected answer, text only ("" for PICTO)
	Category   QuestionCategory `json:"CATEGORY"`   // reuses the existing enum + custom categories on disk
	Difficulty int              `json:"DIFFICULTY"` // 1..3 — same scale as MotionCard.Difficulty
}

// RafaleQuestion is the historical name of PoolEntry, kept as an alias so the
// RAFALE code and its tests are unchanged.
type RafaleQuestion = PoolEntry

// RafaleSubPhase is the sub-phase of a RAFALE round (GameState.RafaleSubPhase,
// "" outside a RAFALE question) — contracts/rafale.md §4. Defined here
// (models) ahead of the GameState fields that will carry it (#107, Phase 2)
// so the reservoir/editor work (#197) doesn't need to wait on the solo
// engine.
type RafaleSubPhase string

const (
	RafaleSubPhaseNone     RafaleSubPhase = ""          // inactive
	RafaleSubPhaseQuestion RafaleSubPhase = "QUESTION"  // question asked, question timer running
	RafaleSubPhaseRoundEnd RafaleSubPhase = "ROUND_END" // round over, points attribution pending
)

// RafaleCurrent is the question currently asked during a RAFALE round,
// WITHOUT the expected answer (contracts/rafale.md §2.3: the answer never
// transits through GameState — it is broadcast separately via the dedicated
// RAFALE_ANSWER action, to admin+anim only). See RafaleSubPhase's doc
// comment for why this is defined ahead of #107.
type RafaleCurrent struct {
	ID         string `json:"ID"`
	Question   string `json:"QUESTION"`
	Category   string `json:"CATEGORY"`
	Difficulty int    `json:"DIFFICULTY"`
	// Points (#216, contract §3.3/§4/§216-Q7d) — the barème resolved for
	// THIS question (RafalePointsByDifficulty[Difficulty], falling back to
	// the round's generic POINTS — see resolveRafalePoints, engine.go).
	// Broadcast to every client (TV, anim, admin) because TV/anim never
	// receive the "GAME.QUESTIONS" list (admin-only, main.go
	// broadcastQuestions) and therefore cannot resolve the barème
	// themselves from the round's own configuration.
	Points int `json:"POINTS"`
}

// RafaleNext (#282, contract §15.10) is the pre-fetched NEXT question's
// preview: RafaleCurrent plus the upcoming letter. Dedicated type so that
// RafaleCurrent (broadcast to TV inside GameState) never carries the letter.
type RafaleNext struct {
	RafaleCurrent
	Letter string `json:"LETTER"` // "" when the alphabetical option is off
}

// Question represents a quiz question
//
// Answer is declared here explicitly (not left to the embedded TypedContent
// below) because it has no `omitempty`: 26/85 existing question.json persist
// "ANSWER":"" and the round-trip test (models_roundtrip_test.go) requires
// that key to survive even when empty. Go's JSON field-precedence rule
// (shallowest field wins when names collide across an embedding boundary)
// makes this the field that's actually serialized/deserialized for Question;
// TypedContent.Answer never fires here — see TypedContent's doc comment.
type Question struct {
	ID           string           `json:"ID"`
	Question     string           `json:"QUESTION"`
	Answer       string           `json:"ANSWER"`                  // For normal questions
	Type         QuestionType     `json:"TYPE,omitempty"`          // "SPEEDY", "QCM", "MEMORY", "MEMOTION", "ARDOISE" (default SPEEDY)
	Category     QuestionCategory `json:"CATEGORY,omitempty"`      // Question category
	PointsTarget PointsTarget     `json:"POINTS_TARGET,omitempty"` // "PLAYER" or "TEAM" (default based on type)
	// QCMWrongPenalty (v11.2, #254): wrong-answer penalty of a host QCM question,
	// integer -100..0, 0 = none (default). Absent / invalid reads as 0 (see
	// NormalizeQCMWrongPenalty); never on a MEMOTION card; the server only stores
	// and serves it (the admin client applies it).
	QCMWrongPenalty        WrongPenalty  `json:"QCM_WRONG_PENALTY,omitempty"`
	MotionCards            []MotionCard  `json:"MOTION_CARDS,omitempty"`             // Cards for MEMOTION questions (v5.0.0)
	MotionMode             string        `json:"MOTION_MODE,omitempty"`              // "SOLO", "CHACUN_SON_TOUR", "TANT_QUE_JE_GAGNE" (default SOLO)
	MotionConfig           *MotionConfig `json:"MOTION_CONFIG,omitempty"`            // MEMOTION configuration (v5.0.x)
	MotionMemorizeDuration int           `json:"MOTION_MEMORIZE_DURATION,omitempty"` // Seconds for MEMORIZE phase; 0 = standard mode (v5.5.0)
	Points                 string        `json:"POINTS"`                             // String to match JSON format
	Time                   string        `json:"TIME"`                               // String to match JSON format
	Order                  int           `json:"ORDER,omitempty"`                    // Display order (for drag and drop)
	Media                  string        `json:"MEDIA,omitempty"`                    // Question media (shown during game)
	MediaAnswer            string        `json:"MEDIA_ANSWER,omitempty"`             // Answer media (shown during REVEAL)
	Explanation            string        `json:"EXPLANATION,omitempty"`              // note animateur (v6.4.x, #168) — visible /anim only, never TV/player/admin
	// Sound (v11.1, #219, contracts/sound.md §10) — a LONG media, distinct
	// from the cues bruitage catalogue, attached to the question and played
	// on START via a fully asynchronous second audio path
	// (internal/audio.MediaPlayer). URL path, same convention as Media
	// ("/question/<id>/sound_<rand4>.wav"). `omitempty`: additive, every
	// existing question.json round-trips byte for byte.
	//
	// ⚠️ Normative (contract §10.4bis, plan §0.3): this field is
	// STRUCTURALLY COMMON to every QuestionType, exactly like Media above —
	// the v11.1 editor only exposes it for SPEEDY/QCM/ARDOISE, but that is a
	// FRONTEND decision, never a server-side type guard. Do not add one.
	Sound string `json:"SOUND,omitempty"`
	// SoundTimerDelayed (v11.1, #219, contract §10.7) — false (the zero
	// value) is the correct, pre-existing behavior: the global answer timer
	// starts at the same instant as the sound (mode "simultané"). true
	// defers the timer until the sound ends — naturally or by an explicit
	// animateur Stop — never blocking (contract's own non-blocking rule,
	// CA12): see Engine.maybeStartDeferredTimerUnsafe/ReleaseDeferredTimer.
	SoundTimerDelayed bool `json:"SOUND_TIMER_DELAYED,omitempty"`
	// SoundLoop (v11.4.0, #288, contract sound.md §13.2) — false (zero) = the
	// sound plays once (v11.1 behaviour); true = replayed in a loop until an
	// existing stop site fires. Combinable with SoundTimerDelayed (the timer
	// then starts at the end of the FIRST pass). Common to all question
	// types like Sound; written only when a sound is attached.
	SoundLoop bool           `json:"SOUND_LOOP,omitempty"`
	Status    QuestionStatus `json:"STATUS,omitempty"`

	TypedContent // embedded flat — QCM_*/MEMORY_*/ARDOISE_KEYBOARD_TYPE (Answer shadowed by the explicit field above)
}

// QuestionSoundState is the question-sound media's playback state,
// diffused via GameState.QuestionSoundState (contract game-state.md,
// v11.1 #219) — the wire values match internal/audio.MediaState
// (IDLE/PLAYING/PAUSED) exactly, but this is a DISTINCT Go type: internal/
// game does not import internal/audio (contract §10, the two only meet in
// cmd/server, same layering as the cues bruitage engine).
type QuestionSoundState string

const (
	QuestionSoundIdle    QuestionSoundState = "IDLE"
	QuestionSoundPlaying QuestionSoundState = "PLAYING"
	QuestionSoundPaused  QuestionSoundState = "PAUSED"
)

// MotionActive holds the identity and live state of the single active
// MEMOTION card — contract §5. There is never more than one card in play
// at once, so this is a single slot, not a map keyed by card ID (contract
// §5.1: bounds the GAME payload to the cost of one type-state, not N).
//
// Reset to its zero value at every MEMOTION_SELECT (CardID/Type set,
// State starts empty) and emptied back to the zero value on return to
// GRID (engine.go: DoneMotionCard, the memorize-timer's auto-expiry, and
// Ready()/InitGame()'s full MEMOTION reset).
//
// NO omitempty on the GameState field below and NO omitempty on these
// fields — project rule (CLAUDE.md, contract §5.2): always serialized,
// including empty ({"CARD_ID":"","TYPE":"","STATE":{}}), so the frontend
// never falls back to a stale value. NOT persisted — excluded in
// state_persistence.go alongside the other Motion* fields.
type MotionActive struct {
	CardID string                 `json:"CARD_ID"`
	Type   QuestionType           `json:"TYPE"`
	State  map[string]interface{} `json:"STATE"`
}

// Background represents a background image with its settings
type Background struct {
	Path     string  `json:"path"`
	Duration int     `json:"duration"` // Duration in seconds (default 10)
	Opacity  float64 `json:"opacity"`  // Opacity 0-100 (default 100)
}

// EntracteConfig is the panel configuration for ENTRACTE mode (v6.5.2,
// #119). A property of the GAME/session, not of server config (arbitrage
// utilisateur 2026-08-20, C1 — amends the original design, which lived in
// game-config.json/GameSettings): persisted in game_state.json alongside
// the Quiz* fields (see PersistedGameState, state_persistence.go), edited
// from the Quiz page via UPDATE_ENTRACTE_CONFIG (contract game-state.md
// §"ENTRACTE_CONFIG", websocket-actions.md §"UPDATE_ENTRACTE_CONFIG").
//
// ImageIsCustom is ALWAYS derived at read time from whether a custom image
// file exists on disk (data/files/entracte/) — never itself persisted (see
// state_persistence.go, SaveState/LoadState zero it explicitly) and never
// part of the UPDATE_ENTRACTE_CONFIG payload. No file path ever crosses the
// wire; the client builds the stable /api/game/entracte-image URL itself
// with a cache-buster.
type EntracteConfig struct {
	Title         string `json:"TITLE"`
	Subtitle      string `json:"SUBTITLE"`
	ImageIsCustom bool   `json:"IMAGE_IS_CUSTOM"`
	PanelSize     int    `json:"PANEL_SIZE"`     // % of screen, width AND height, same on /tv and /player. Clamped 20-100.
	AnimPeriod    int    `json:"ANIM_PERIOD"`    // Animation cycle duration, seconds. Clamped 2-30.
	AnimIntensity int    `json:"ANIM_INTENSITY"` // Animation amplitude, 0-100. 0 = animation disabled.
	// TransitionMs (v6.5.2, #119, C3) — fade duration in/out of entracte, on
	// all 4 surfaces, milliseconds. Default 2000, clamped 0-10000. 0 =
	// instant switch (the pre-C3 behavior). Unlike the animation fields
	// above, prefers-reduced-motion does NOT neutralize this one — a fade
	// is not the kind of motion that setting targets (contract game-state.md
	// §"Animation du panneau").
	TransitionMs int `json:"TRANSITION_MS"`
}

// GameState holds the current game state
type GameState struct {
	Phase                  GamePhase    `json:"PHASE"`
	Delay                  int          `json:"DELAY"`
	CurrentTime            int          `json:"CURRENT_TIME"`
	CountdownTime          int          `json:"COUNTDOWN_TIME,omitempty"` // 3, 2, 1 countdown before start
	GameTime               int64        `json:"TIME,omitempty"`
	Question               *Question    `json:"QUESTION,omitempty"`
	Page                   string       `json:"REMOTE,omitempty"`
	Backgrounds            []Background `json:"backgrounds,omitempty"`
	CurrentBackgroundIndex int          `json:"CURRENT_BACKGROUND_INDEX"`       // Server-synchronized background index
	NewGameBackgrounds     []Background `json:"new_game_backgrounds,omitempty"` // NEW_GAME screen backgrounds (v4.0.4)
	// Memory fields - NO omitempty so empty arrays are serialized for frontend reset
	MemoryFlippedCards       []string       `json:"MEMORY_FLIPPED_CARDS"`       // IDs of currently flipped Memory cards (max 2)
	MemoryMatchedPairs       []int          `json:"MEMORY_MATCHED_PAIRS"`       // IDs of matched pairs (permanent)
	MemoryErrors             int            `json:"MEMORY_ERRORS"`              // Number of failed match attempts
	MemoryCurrentTeam        string         `json:"MEMORY_CURRENT_TEAM"`        // Team currently playing (multi-team modes)
	MemoryTeamPairs          map[string]int `json:"MEMORY_TEAM_PAIRS"`          // Pairs found per team
	MemoryTeamErrors         map[string]int `json:"MEMORY_TEAM_ERRORS"`         // Errors per team (teamName → errorCount)
	MemoryParticipatingTeams []string       `json:"MEMORY_PARTICIPATING_TEAMS"` // Teams selected to play
	MemoryPairOwners         map[int]string `json:"MEMORY_PAIR_OWNERS"`         // pairID → teamName (tracks which team found each pair)
	MemoryCurrentTeamColor   []int          `json:"MEMORY_CURRENT_TEAM_COLOR"`  // RGB color of current team
	QcmInvalidated           []string       `json:"QCM_INVALIDATED"`            // Invalidated QCM answers (e.g., ["RED", "YELLOW"])
	// MEMOTION fields — NO omitempty: maps/slices/strings must be serialized even when empty for frontend reset (v5.0.0)
	MotionSubPhase           MotionSubPhase             `json:"MEMOTION_SUBPHASE"`            // MotionSubPhaseMemorize | Grid | Selected | Question | Reveal | ""
	MotionSelected           string                     `json:"MEMOTION_SELECTED"`            // ID of active card, "" when on grid
	MotionCardStates         map[string]MotionCardState `json:"MEMOTION_CARD_STATES"`         // cardID → MotionCardStateUnplayed|Selected|Question|Revealed|Done
	MotionCardTeams          map[string]string          `json:"MEMOTION_CARD_TEAMS"`          // cardID → teamName (winner)
	MotionCurrentTeam        string                     `json:"MEMOTION_CURRENT_TEAM"`        // Team currently playing
	MotionParticipatingTeams []string                   `json:"MEMOTION_PARTICIPATING_TEAMS"` // Teams selected to play
	MotionCurrentTeamColor   []int                      `json:"MEMOTION_CURRENT_TEAM_COLOR"`  // RGB color of current team
	// MotionActive (#184, B-B4) — the single active card's identity + typed
	// live state, contract §5. NOT persisted (state_persistence.go excludes
	// it alongside the other Motion* fields).
	MotionActive       MotionActive `json:"MEMOTION_ACTIVE"`
	VirtualPlayerCount int          `json:"VIRTUAL_PLAYER_COUNT"` // Number of enrolled virtual players
	// TeamsLocked (v11.2, #249): true from the selection of a question (Ready) until
	// its answer is revealed; rename/delete of an existing team is refused meanwhile.
	// Always serialised (no omitempty).
	TeamsLocked bool `json:"TEAMS_LOCKED"`
	// ScoreChange (v11.2, #252): marker of the last score modification, so the
	// screens animate nothing on a hidden correction. Always serialised.
	ScoreChange ScoreChange `json:"SCORE_CHANGE"`
	// LaunchLock (v11.2, #253): the "Lancer la partie" popup is open on an admin
	// connection; game conduct is suspended for every client meanwhile. Always
	// serialised, not persisted.
	LaunchLock LaunchLock `json:"LAUNCH_LOCK"`
	// Rounds (v11.2, #245): ordered list of the quiz rounds (ID, NAME), always serialised
	// ([] never null), loaded from rounds.json. RoundContext: place of the CURRENT question in
	// the rounds, computed by the server (TV has no question list).
	Rounds             []Round      `json:"ROUNDS"`
	RoundContext       RoundContext `json:"ROUND_CONTEXT"`
	VirtualPlayerLimit int          `json:"VIRTUAL_PLAYER_LIMIT"` // Maximum number of virtual players allowed
	EnrollmentActive   bool         `json:"ENROLLMENT_ACTIVE"`    // Whether player enrollment is active
	ShowQRCode         bool         `json:"SHOW_QR_CODE"`         // Whether to display QR code on TV
	// ENTRACTE (v6.5.2, #119) — global pause mode, independent of the question
	// cycle. Same nature as ShowQRCode just above: an ephemeral display flag,
	// NOT persisted (state_persistence.go excludes it explicitly, alongside
	// ShowQRCode). NO omitempty on Entracte: unlike Backgrounds/
	// NewGameBackgrounds (which precede the project's no-omitempty rule and
	// are not a model to copy), `false` MUST stay on the wire or no client
	// could ever learn the pause has ENDED (contract game-state.md
	// §"ENTRACTE"). EntracteConfig delivers title/subtitle/panel size/
	// animation/transition atomically in the same UPDATE as the flag itself
	// to every surface that needs it, including VJoueur (which cannot
	// receive CONFIG_UPDATE, restricted to Admin+TV since #154) — contract
	// game-state.md §"Diffusion". NO omitempty either: ANIM_INTENSITY=0 is a
	// meaningful value (animation disabled), not an absent one.
	//
	// C4 (2026-08-20, arbitrage) — TWO objects of the same type coexist,
	// deliberately, and this is NOT duplication to "simplify" away:
	//   - EntracteConfig    — the DIFFUSED config the panel actually shows.
	//     FROZEN while Entracte is true (SetEntracteConfig only refreshes it
	//     when !Entracte; SetEntracte(true) recopies Saved -> this field,
	//     under the same lock, right before raising the flag).
	//   - EntracteConfigSaved — the SAVED config, always current, edited from
	//     the Quiz page. Admin-only (protocol.AdminOnlyGameFields, alongside
	//     QUIZ_OBJECTIVES) — TV/VJoueur only ever need the panel they see.
	// Editing settings mid-pause must persist and be visible to the editor
	// (Saved) without changing what's already on screen (Config) — it takes
	// effect at the NEXT entracte. Without this split, an admin editing
	// during a live pause, leaving the Quiz page and coming back, would see
	// their just-saved values vanish (overwritten by the frozen diffused
	// copy) and believe the save was lost.
	Entracte            bool           `json:"ENTRACTE"`
	EntracteConfig      EntracteConfig `json:"ENTRACTE_CONFIG"`
	EntracteConfigSaved EntracteConfig `json:"ENTRACTE_CONFIG_SAVED"`
	// Network state (v5.6.2) — NO omitempty: always serialized so frontend receives updates
	NetworkOnlyLocalhost bool `json:"NETWORK_ONLY_LOCALHOST"`
	// Network (v11.2.2, #267, contracts/game-state.md §NETWORK) — always serialized, never omitempty;
	// NETWORK_ONLY_LOCALHOST above is the legacy mirror of Network.OnlyLocalhost. Not persisted.
	Network NetworkState `json:"NETWORK"`
	// ARDOISE answers (v5.6.0) — NO omitempty: always serialized so frontend resets on new question
	ArdoiseAnswers map[string]ArdoiseAnswer `json:"ARDOISE_ANSWERS"`
	// Quiz metadata (v4.0.0) — no omitempty so empty strings clear the field on clients
	QuizName  string `json:"QUIZ_NAME"`
	QuizTheme string `json:"QUIZ_THEME"`
	QuizNotes string `json:"QUIZ_NOTES"`
	// Quiz metadata for AI generation prefill (v6.0.0, #8) — no omitempty for the
	// same reason as the three fields above: a client must be able to see a
	// field cleared back to "" (contract game-state.md, ai-generation.md §6).
	// v6.1.0 (#137 Batch 2b): QuizPopulation/QuizDifficulty (string) became
	// QuizPopulations/QuizDifficulties ([]string) — a game can target several
	// audiences/difficulties at once. Serialized as [] never null: MUST be
	// initialized to []string{} (never left nil) everywhere they're set, so a
	// client iterating the array never crashes on null (contract game-state.md
	// §"Aucun omitempty"). QuizObjectives is new — the game's global objective,
	// admin-only, never broadcast to /ws/tv or /ws/player (see
	// protocol.AdminOnlyGameFields and contracts/game-state.md
	// §"QUIZ_OBJECTIVES — champ à diffusion restreinte").
	QuizPopulations  []string `json:"QUIZ_POPULATIONS"`
	QuizDifficulties []string `json:"QUIZ_DIFFICULTIES"`
	QuizLanguage     string   `json:"QUIZ_LANGUAGE"`
	QuizObjectives   string   `json:"QUIZ_OBJECTIVES"`
	// QuizHiddenFields (v6.1.0, #137 Batch 2b T1.8, additive) — TV NEW_GAME
	// display preference, not confidentiality: values ⊂ {THEME, POPULATIONS,
	// DIFFICULTIES, LANGUAGE} that the admin chose NOT to show on the TV
	// screen. Unlike QuizObjectives, this field IS broadcast to /ws/tv and
	// /ws/player (contract ws-payload-serialization.md) — the client applies
	// the preference, the server does not strip it (contract game-state.md
	// §"Diffusion — préférence d'affichage ≠ confidentialité"). Set only via
	// SetQuizDisplay, not SetQuizMeta (contract H1-H5, rule H1: never null,
	// always initialized to []string{}).
	QuizHiddenFields []string `json:"QUIZ_HIDDEN_FIELDS"`

	// RAFALE fields (v8.0.0, #107, contracts/rafale.md §4) — NO omitempty
	// (project rule): maps/slices/strings must be serialized even when
	// empty/zero so the frontend always resets cleanly between rounds.
	// Ephemeral game-play state, never persisted — excluded from
	// PersistedGameState (state_persistence.go), same precedent as
	// MotionActive. Initialized non-nil in NewEngine() and reset at every
	// NEW_GAME/Ready(), same discipline as the MEMOTION/MEMORY fields
	// above.
	//
	// RafaleCurrentQuestion never carries the expected answer (contract
	// §2.3 — RafaleCurrent, models.go, has no ANSWER field by construction).
	// The answer is broadcast separately via the dedicated RAFALE_ANSWER
	// action, to admin+anim only (protocol.ActionRafaleAnswer).
	//
	// RafaleQuestionTime here is the LIVE countdown for the current
	// question (decremented by the dedicated RAFALE question ticker,
	// diffused via RAFALE_TICK) — NOT TypedContent.RafaleQuestionTime (the
	// per-round configured seconds-per-question default). Same JSON key,
	// deliberately: one is the Question's static config, the other is
	// GameState's live value, exactly like Question.Time vs
	// GameState.CurrentTime for the round's global timer.
	//
	// RafaleTeamBest (v8.0.0 bugfix, 2026-08-30): the historical maximum of
	// RafaleTeamStreak for each team, computed generically for all 4 modes
	// (advanceRafaleUnsafe, engine.go) — no longer a MAILLON_FAIBLE-specific
	// calculation off RafaleTeamCounters. Populated in every mode now, not
	// just MAILLON_FAIBLE.
	//
	// RafaleTeamStreak (v8.0.0 bugfix, 2026-08-30, contract §6.1) — the
	// CURRENT streak of consecutive correct answers per team, reset to 0 on
	// any incorrect answer/timeout, in ALL 4 modes. Distinct from
	// RafaleTeamCounters, which keeps its own per-mode reset policy
	// (cumulative except in MAILLON_FAIBLE) — see advanceRafaleUnsafe's own
	// comment for why the two are deliberately not unified.
	//
	// RafaleTeamErrors (v8.0.0 bugfix, 2026-08-30) — same precedent as
	// MemoryTeamErrors: cumulative count of incorrect answers/timeouts per
	// team, never reset mid-round, all 4 modes.
	//
	// RafaleTeamCategoryCounters (v9.0.0, Lot A+1, plan
	// `_work/reports/plan-v900-correctifs-qualif-20260906-104500.md` §2.3) —
	// per-team, per-category tally of correct answers during a CLASSIC
	// RAFALE round (never populated by a #217 card round — out of this
	// lot's scope, see recordRafaleTeamCategoryCorrectUnsafe's own comment).
	// Exists so cmd/server/main.go's handleBumperPoints/handleTeamPoints can
	// split a team's awarded points across the categories that actually
	// produced them (RafaleCategoryBreakdown), instead of writing an empty
	// category into history.json — the "Inconnue" defect this lot fixes.
	// Same map[string]map[string]int shape as no other field in this struct;
	// a nil inner map is valid (never read directly, only through
	// RafaleTeamCategoryCounters[team], which is nil-safe for a team with no
	// recorded category yet — Go's zero value for "missing key" on a nil map
	// is itself a nil map, safely rangeable). Same lifecycle as the 12
	// fields above: NO omitempty, initialized non-nil in NewEngine(), reset
	// at the exact same two sites (engine.go Ready()/InitGame() resets).
	RafaleSubPhase             RafaleSubPhase            `json:"RAFALE_SUBPHASE"`
	RafaleCurrentQuestion      RafaleCurrent             `json:"RAFALE_CURRENT_QUESTION"`
	RafaleQuestionTime         int                       `json:"RAFALE_QUESTION_TIME"`
	RafaleTeamCounters         map[string]int            `json:"RAFALE_TEAM_COUNTERS"`
	RafaleTeamCategoryCounters map[string]map[string]int `json:"RAFALE_TEAM_CATEGORY_COUNTERS"`
	RafaleTeamBest             map[string]int            `json:"RAFALE_TEAM_BEST"`
	RafaleTeamStreak           map[string]int            `json:"RAFALE_TEAM_STREAK"`
	RafaleTeamErrors           map[string]int            `json:"RAFALE_TEAM_ERRORS"`
	RafaleCurrentTeam          string                    `json:"RAFALE_CURRENT_TEAM"`
	RafaleParticipatingTeams   []string                  `json:"RAFALE_PARTICIPATING_TEAMS"`
	RafaleCurrentTeamColor     []int                     `json:"RAFALE_CURRENT_TEAM_COLOR"`
	RafaleAskedCount           int                       `json:"RAFALE_ASKED_COUNT"`
	RafalePoolRemaining        int                       `json:"RAFALE_POOL_REMAINING"`
	RafaleExhausted            bool                      `json:"RAFALE_EXHAUSTED"`
	// v11.4.0 (#282, contracts/rafale.md §15.5) — NO omitempty. The current
	// answer's first normalised letter is PUBLIC by design (never the answer);
	// RafaleLetters = A–Z letters that still have an unplayed answer.
	RafaleCurrentLetter string   `json:"RAFALE_CURRENT_LETTER"`
	RafaleLetters       []string `json:"RAFALE_LETTERS"`

	// ROUE (v12.0.0, #144, contracts/roue.md §4) — NO omitempty, maps and
	// slices never nil, never persisted (state_persistence.go), reset in
	// Ready / stopUnsafe / InitGameWith. The phrase itself is NEVER here:
	// ROUE_BOARD only carries "_" / "*" for any letter not yet revealed.
	RoueSubPhase         string         `json:"ROUE_SUBPHASE"`
	RoueStep             int            `json:"ROUE_STEP"`
	RoueTeams            []string       `json:"ROUE_TEAMS"`
	RoueCurrentTeam      string         `json:"ROUE_CURRENT_TEAM"`
	RoueCurrentTeamColor []int          `json:"ROUE_CURRENT_TEAM_COLOR"`
	RoueNextTeam         string         `json:"ROUE_NEXT_TEAM"`
	RoueNextDefault      string         `json:"ROUE_NEXT_DEFAULT"`
	RoueTeamBank         map[string]int `json:"ROUE_TEAM_BANK"`
	RoueTurnGain         int            `json:"ROUE_TURN_GAIN"`
	RoueBoard            RoueBoard      `json:"ROUE_BOARD"`
	RoueLetters          []RoueLetter   `json:"ROUE_LETTERS"`
	RoueShowLetters      bool           `json:"ROUE_SHOW_LETTERS"`
	RoueConsonantsLeft   bool           `json:"ROUE_CONSONANTS_LEFT"`
	// v12.1.0 #147 (contracts/roue.md §15.1.2) — NO omitempty, copied from the question at START.
	RoueBuyVowels    bool   `json:"ROUE_BUY_VOWELS"`
	RoueVowelTiming  string `json:"ROUE_VOWEL_TIMING"`
	RoueVowelsBefore string `json:"ROUE_VOWELS_BEFORE"`
	RoueVowelsAfter  string `json:"ROUE_VOWELS_AFTER"`
	RoueVowelPrice   int    `json:"ROUE_VOWEL_PRICE"`
	RoueVowelGain    string `json:"ROUE_VOWEL_GAIN"`
	RoueVowelsLeft   bool   `json:"ROUE_VOWELS_LEFT"`
	RoueTurnVowel    bool   `json:"ROUE_TURN_VOWEL"`
	RoueStopVowel    bool   `json:"ROUE_STOP_VOWEL"`
	// v12.2.0 #317 (contract §17.5) — NO omitempty: effective BONUS mode of the round (EPHEMERAL | PERMANENT), "" out of round.
	RoueBonusMode string         `json:"ROUE_BONUS_MODE"`
	RoueWheel     RoueWheel      `json:"ROUE_WHEEL"`
	RoueLastEvent RoueEvent      `json:"ROUE_LAST_EVENT"`
	RoueWinner    string         `json:"ROUE_WINNER"`
	RoueAwards    map[string]int `json:"ROUE_AWARDS"`

	// PICTO (v13.0.0, #192, contracts/picto.md §5) — NO omitempty, arrays never null, never persisted,
	// never sent to the buzzers. The secret word of the round is NEVER here (only PictoRevealedWord, in REVEALED).
	PictoTeam             string           `json:"PICTO_TEAM"`
	PictoTeamColor        []int            `json:"PICTO_TEAM_COLOR"`
	PictoDrawer           string           `json:"PICTO_DRAWER"`
	PictoDrawerName       string           `json:"PICTO_DRAWER_NAME"`
	PictoDrawerConnected  bool             `json:"PICTO_DRAWER_CONNECTED"`
	PictoCandidates       []PictoCandidate `json:"PICTO_CANDIDATES"`
	PictoWordsCount       int              `json:"PICTO_WORDS_COUNT"`
	PictoCanvasEpoch      int              `json:"PICTO_CANVAS_EPOCH"`
	PictoOutcome          string           `json:"PICTO_OUTCOME"`
	PictoRevealedWord     string           `json:"PICTO_REVEALED_WORD"`
	PictoRevealedCategory string           `json:"PICTO_REVEALED_CATEGORY"`
	// v13.1.0 (#324, contracts/picto.md §17.4) — public hint and pool counter, same lifecycle as the fields above.
	PictoPoolAvailable int    `json:"PICTO_POOL_AVAILABLE"` // words still drawable (RESERVOIR: pool filtered, not used; WORDS: question words)
	PictoWordCategory  string `json:"PICTO_WORD_CATEGORY"`  // category of the current word (pool) else the question's

	// Round state of the Picto family (v13.1.0, #318, contracts/picto.md §17.4) — NO omitempty, arrays never null,
	// never persisted, never sent to the buzzers. FOUND_WORDS only ever holds words found (said aloud, public);
	// a passed word is never published. PASSES_LEFT: -1 = unlimited (and always -1 for a PICTO question).
	PictoFoundCount  int      `json:"PICTO_FOUND_COUNT"`
	PictoFoundWords  []string `json:"PICTO_FOUND_WORDS"`
	PictoPassCount   int      `json:"PICTO_PASS_COUNT"`
	PictoPassesLeft  int      `json:"PICTO_PASSES_LEFT"`
	PictoRoundPoints int      `json:"PICTO_ROUND_POINTS"` // suggested credit: max(0, found x POINTS - passes x cost)

	// INTRUS (v14.0.0, #332, contracts/intrus.md §4) — NO omitempty, never nil, reset by Ready() / InitGame() /
	// NEW_GAME, never persisted, never sent to the buzzers. The odd ones out (QUESTION.INTRUS_WRONG) are secret.
	IntrusSubPhase         string                      `json:"INTRUS_SUBPHASE"`    // "" | MEMORIZE | GRID
	IntrusOrder            []string                    `json:"INTRUS_ORDER"`       // display order of the IDs, shuffled at START
	IntrusCardStates       map[string]string           `json:"INTRUS_CARD_STATES"` // ID → UNPLAYED | GOOD | WRONG (grid in play)
	IntrusCardTeams        map[string]string           `json:"INTRUS_CARD_TEAMS"`  // ID → team that designated it ("" = unveiled at the end)
	IntrusCurrentTeam      string                      `json:"INTRUS_CURRENT_TEAM"`
	IntrusCurrentTeamColor []int                       `json:"INTRUS_CURRENT_TEAM_COLOR"`
	IntrusParticipating    []string                    `json:"INTRUS_PARTICIPATING_TEAMS"`
	IntrusEliminated       []string                    `json:"INTRUS_ELIMINATED_TEAMS"`
	IntrusLastResult       IntrusLastResult            `json:"INTRUS_LAST_RESULT"`
	IntrusCounts           IntrusCounts                `json:"INTRUS_COUNTS"`
	IntrusTeamSeries       map[string]IntrusTeamSeries `json:"INTRUS_TEAM_SERIES"`  // with the reset only
	IntrusRoundPoints      map[string]int              `json:"INTRUS_ROUND_POINTS"` // team → round counter (rév. 8): points / penalties (no reset) or MAX (reset); never credited to the score
	IntrusWinners          []string                    `json:"INTRUS_WINNERS"`      // REVEALED: proposed winner(s), greatest round counter > 0
	IntrusEndReason        string                      `json:"INTRUS_END_REASON"`

	// Question sound (v11.1, #219, contracts/sound.md §10) — NO omitempty
	// (project rule, CLAUDE.md): always serialized, including their zero
	// values (IDLE/false), so a client resets cleanly between questions
	// exactly like the MEMOTION/RAFALE fields above. Ephemeral, never
	// persisted (state_persistence.go excludes them alongside MotionActive/
	// Entracte — same precedent: this reflects a live audio device, not
	// game data).
	//
	// QuestionSoundState mirrors internal/audio.MediaState's wire values
	// (IDLE/PLAYING/PAUSED) but is set ONLY from cmd/server (the question-
	// sound adapter, contract §10.5) — internal/game never reads or writes
	// it beyond this declaration and the resets below.
	//
	// AnswerTimerWaiting is true exactly while the global answer timer is
	// deferred and not yet released (contract §10.7, CA15: "/anim, /admin
	// et la TV disent que le chronomètre attend la fin du son"). Distinct
	// from — and simpler than — timerDeferred/timerReleased below: those
	// two are the engine's OWN bookkeeping (also survive a PAUSE), this one
	// is the wire-facing summary a client actually needs.
	QuestionSoundState QuestionSoundState `json:"QUESTION_SOUND_STATE"`
	// QuestionSoundOwner (v11.6.0, #235, game-state.md) : propriétaire du média
	// courant — "" (IDLE) | "HOST" | "CARD:<cardID>" | "ENTRACTE". Toujours
	// sérialisé, éphémère comme QuestionSoundState.
	QuestionSoundOwner string `json:"QUESTION_SOUND_OWNER"`
	// AmbianceEffective (v11.6.0, #290, game-state.md) — resolved behaviour settings
	// (global ← round ← direct) and the source of each field. Always serialised,
	// derived, never persisted.
	AmbianceEffective  ambiancecfg.Effective `json:"AMBIANCE_EFFECTIVE"`
	AnswerTimerWaiting bool                  `json:"ANSWER_TIMER_WAITING"`

	// Média indisponible avant le lancement (v11.1, #219/#236/#237,
	// 2026-09-23, contracts/sound.md §10.8) — NO omitempty, same discipline
	// as the two fields above: always serialized, including their zero
	// values ("" / false), ephemeral (excluded from persistence).
	//
	// QuestionSoundUnavailable is the media-availability verdict for the
	// CURRENT question, computed and pushed ENTIRELY by the application
	// layer (cmd/server/question_sound.go's questionSoundAvailability, via
	// Engine.SetQuestionSoundUnavailable) — internal/game never performs
	// the disk/config/audio checks itself (§10.8.3: participantsConform
	// must stay pure). "" = available, or the question carries no sound;
	// otherwise one of DISABLED/OUTPUT/FILE. Read by participantsConform
	// (engine.go) to gate PREPARE→READY, and diffused for
	// prepareWaitReason.js/AnimConductPanel.jsx to name the reason.
	//
	// SoundGateBypassed is true once ForceReady() (the pre-existing
	// Ctrl+click-on-the-question escape hatch, admin-only) has bypassed
	// ONLY the sound branch of participantsConform for the CURRENT
	// question — every other branch (participants, RAFALE) stays fully
	// enforced (contract §10.8.6, #172 B5). Reset in Ready() and
	// stopUnsafe(): the bypass never outlives the question it was raised
	// for (CA25).
	QuestionSoundUnavailable string `json:"QUESTION_SOUND_UNAVAILABLE"`
	SoundGateBypassed        bool   `json:"SOUND_GATE_BYPASSED"`
}

// TeamsAndBumpers holds all teams and bumpers data
type TeamsAndBumpers struct {
	Teams   map[string]*Team   `json:"teams"`
	Bumpers map[string]*Bumper `json:"bumpers"`
}

// NewTeamsAndBumpers creates a new empty structure
func NewTeamsAndBumpers() *TeamsAndBumpers {
	return &TeamsAndBumpers{
		Teams:   make(map[string]*Team),
		Bumpers: make(map[string]*Bumper),
	}
}

// GameData combines game state with teams/bumpers for messages
type GameData struct {
	Game             *GameState                `json:"GAME,omitempty"`
	Teams            map[string]*Team          `json:"teams"`
	Bumpers          map[string]*Bumper        `json:"bumpers"`
	QuestionStatuses map[string]QuestionStatus `json:"-"` // Not serialized, internal tracking
}

// ToJSON serializes the game data
func (g *GameData) ToJSON() (json.RawMessage, error) {
	return json.Marshal(g)
}

// FullGameState combines everything for UPDATE messages
type FullGameState struct {
	GameState
	Teams   map[string]*Team   `json:"teams"`
	Bumpers map[string]*Bumper `json:"bumpers"`
}

// ToJSON serializes the full state
func (f *FullGameState) ToJSON() (json.RawMessage, error) {
	return json.Marshal(f)
}

// LogLevel represents the severity of a log entry
type LogLevel string

const (
	LogLevelDebug LogLevel = "DEBUG"
	LogLevelInfo  LogLevel = "INFO"
	LogLevelWarn  LogLevel = "WARN"
	LogLevelError LogLevel = "ERROR"
)

// LogComponent represents the source component of a log entry
type LogComponent string

const (
	LogComponentEngine    LogComponent = "Engine"
	LogComponentHTTP      LogComponent = "HTTP"
	LogComponentWebSocket LogComponent = "WebSocket"
	LogComponentTCP       LogComponent = "TCP"
	LogComponentUDP       LogComponent = "UDP"
	LogComponentApp       LogComponent = "App"
	LogComponentUpdater   LogComponent = "Updater"
	LogComponentAudio     LogComponent = "AUDIO" // #283 : sortie audio (journal de démarrage)
)

// LogEntry represents a log entry for the logs page
type LogEntry struct {
	Timestamp int64        `json:"timestamp"` // Unix milliseconds
	Level     LogLevel     `json:"level"`     // DEBUG, INFO, WARN, ERROR
	Component LogComponent `json:"component"` // Engine, HTTP, WebSocket, TCP, UDP, App
	Message   string       `json:"message"`
}

// ScoreChange is GameState.SCORE_CHANGE (contracts/game-state.md §SCORE_CHANGE).
type ScoreChange struct {
	Seq     int      `json:"SEQ"`
	Display bool     `json:"DISPLAY"`
	Teams   []string `json:"TEAMS"`
	Players []string `json:"PLAYERS"`
	// Gains (v11.2.1, #265) : net score variation per team for this change, in
	// order of first appearance. Always serialized ([] by default, never null,
	// no omitempty — GameState rule).
	Gains []TeamGain `json:"GAINS"`
}

// TeamGain is one SCORE_CHANGE.GAINS entry (#265): the net variation of a
// team's score caused by the last manual score change.
type TeamGain struct {
	Team   string `json:"TEAM"`
	Points int    `json:"POINTS"`
}

// gainsAcc accumulates per-team gains, one entry per team in order of first
// appearance (#265). Teams with a zero net sum keep their entry.
type gainsAcc struct {
	list []TeamGain
	idx  map[string]int
}

func (g *gainsAcc) add(team string, points int) {
	if team == "" {
		return
	}
	if g.idx == nil {
		g.idx = map[string]int{}
	}
	if i, ok := g.idx[team]; ok {
		g.list[i].Points += points
		return
	}
	g.idx[team] = len(g.list)
	g.list = append(g.list, TeamGain{Team: team, Points: points})
}

// LaunchLock is GameState.LAUNCH_LOCK (contracts/game-state.md §LAUNCH_LOCK).
// Owner is the owning connection ID; Since/ExpiresAt are milliseconds since epoch.
type LaunchLock struct {
	Active    bool   `json:"ACTIVE"`
	Owner     string `json:"OWNER"`
	Since     int64  `json:"SINCE"`
	ExpiresAt int64  `json:"EXPIRES_AT"`
}

// Round is a quiz round (contracts/models.md §Manches).
type Round struct {
	ID   string `json:"ID"`
	Name string `json:"NAME"`
	// Ambiance (v11.6.0, #290) — partial override of the ambiance settings while
	// this round is the effective round; `{}` = everything inherited. Always
	// serialised (GameState rule: no omitempty).
	Ambiance ambiancecfg.Partial `json:"AMBIANCE"`
}

// RoundContext is GameState.ROUND_CONTEXT (contracts/game-state.md): all zero when there is
// no round.
type RoundContext struct {
	RoundID      string `json:"ROUND_ID"`
	RoundIndex   int    `json:"ROUND_INDEX"`
	RoundCount   int    `json:"ROUND_COUNT"`
	Position     int    `json:"POSITION"`
	Total        int    `json:"TOTAL"`
	FirstOfRound bool   `json:"FIRST_OF_ROUND"`
}

// DefaultScoreChange is the initial / post-NEW_GAME value.
func DefaultScoreChange() ScoreChange {
	return ScoreChange{Seq: 0, Display: true, Teams: []string{}, Players: []string{}, Gains: []TeamGain{}}
}

// GameEvent represents a game event for history tracking
type GameEvent struct {
	Timestamp           int64  `json:"TIMESTAMP"`                    // Server timestamp in microseconds
	QuestionID          string `json:"QUESTION_ID"`                  // Question ID
	QuestionText        string `json:"QUESTION_TEXT"`                // Question text for display
	QuestionCategory    string `json:"QUESTION_CATEGORY,omitempty"`  // Question category key (GEOGRAPHY, etc.)
	CategoryDisplayName string `json:"CATEGORY_NAME,omitempty"`      // Resolved display name (v5.7.9)
	CategoryImageURL    string `json:"CATEGORY_IMAGE_URL,omitempty"` // Resolved image URL (v5.7.9)
	CategoryColor       string `json:"CATEGORY_COLOR,omitempty"`     // Resolved accent color (v5.7.9)
	EventType           string `json:"EVENT_TYPE"`                   // "POINTS_AWARDED", "BUZZ", etc.
	WinnerID            string `json:"WINNER_ID"`                    // MAC bumper or team name
	WinnerName          string `json:"WINNER_NAME"`                  // Display name (player or team)
	WinnerType          string `json:"WINNER_TYPE"`                  // "PLAYER" or "TEAM"
	TeamName            string `json:"TEAM_NAME,omitempty"`          // Team name (always filled)
	TeamColor           []int  `json:"TEAM_COLOR,omitempty"`         // Team RGB color
	PlayerName          string `json:"PLAYER_NAME,omitempty"`        // Player name (only if PLAYER)
	PlayerColor         string `json:"PLAYER_COLOR,omitempty"`       // Player answer color (RED/GREEN/YELLOW/BLUE)
	Points              int    `json:"POINTS"`                       // Points awarded
	// Display (v11.2, #252): nil/true = shown; false = hidden correction (audit
	// trail only, not counted as "already credited").
	Display      *bool `json:"DISPLAY,omitempty"`
	ReactionTime int64 `json:"REACTION_TIME,omitempty"` // Reaction time in microseconds
	// CategoryBreakdown (v9.0.0, Lot A+1) — points-per-category split for a
	// classic RAFALE round's award (game.RafaleCategoryBreakdown), whose
	// values sum to EXACTLY Points. omitempty: absent for every non-RAFALE
	// event (current behavior, no history.json migration) and for a RAFALE
	// event that couldn't be broken down (no configured category at all).
	// The event itself stays a single row — only /api/palmares (http.go,
	// handlePalmares) fans it out across categories at aggregation time.
	CategoryBreakdown map[string]int `json:"CATEGORY_BREAKDOWN,omitempty"`
}

// NormalizeQCMWrongPenalty returns v if it is a valid QCM_WRONG_PENALTY
// (-100..0), else 0 (#254: absent or invalid = no penalty).
func NormalizeQCMWrongPenalty(v int) int {
	if v > 0 || v < -100 {
		return 0
	}
	return v
}

// WrongPenalty is Question.QCMWrongPenalty: an int that DECODES TOLERANTLY. Any
// value that is not a valid penalty (non-integer such as -2.5 or -5.0, a string,
// null, out of -100..0) reads as 0 and NEVER makes the question fail to load
// (#254 review: an invalid file must not make a question unplayable).
type WrongPenalty int

// UnmarshalJSON implements the tolerant decoding; it never returns an error.
func (w *WrongPenalty) UnmarshalJSON(b []byte) error {
	*w = WrongPenalty(ParseQCMWrongPenaltyRaw(b))
	return nil
}

// ParseQCMWrongPenaltyRaw reads a raw JSON value as a QCM_WRONG_PENALTY: only a
// plain JSON integer literal within -100..0 is valid, everything else is 0.
func ParseQCMWrongPenaltyRaw(raw []byte) int {
	n, err := strconv.Atoi(strings.TrimSpace(string(raw)))
	if err != nil {
		return 0
	}
	return NormalizeQCMWrongPenalty(n)
}

// DefaultPointsTarget returns the default POINTS_TARGET for a question type when
// the stored question has none (#254): TEAM for QCM, ARDOISE, MEMORY, MEMOTION, RAFALE and
// PICTO, PLAYER for SPEEDY (and legacy NORMAL / unknown).
func DefaultPointsTarget(t string) PointsTarget {
	switch t {
	case "QCM", "ARDOISE", "MEMORY", "MEMOTION", "RAFALE", "PICTO", "RAFALE_PICTO", "INTRUS": // PICTO family (contracts/picto.md §7, §17): team only
		return PointsTargetTeam
	}
	return PointsTargetPlayer
}

// IgnoredInterface is a network interface that carries an IPv4 address but was excluded from
// the "usable network" criterion because it is a known virtual interface (#267, Q1).
type IgnoredInterface struct {
	Name string `json:"NAME"`
	IP   string `json:"IP"`
}

// NetworkState is the server's network status (v11.2.2, #267, contracts/game-state.md §NETWORK).
// Lists are never null on the wire (see MarshalJSON). CheckedAt is epoch milliseconds: the instant of
// the last STATE CHANGE (loss, return, new retained addresses; the first detection at startup),
// not of the last watchdog pass.
type NetworkState struct {
	OnlyLocalhost     bool               `json:"ONLY_LOCALHOST"`
	IPs               []string           `json:"IPS"`
	IgnoredInterfaces []IgnoredInterface `json:"IGNORED_INTERFACES"`
	CheckedAt         int64              `json:"CHECKED_AT"`
}

// MarshalJSON guarantees IPS and IGNORED_INTERFACES serialize as [] (never null), whatever the
// producer left nil — the frontend maps over them unconditionally.
func (n NetworkState) MarshalJSON() ([]byte, error) {
	type plain NetworkState
	if n.IPs == nil {
		n.IPs = []string{}
	}
	if n.IgnoredInterfaces == nil {
		n.IgnoredInterfaces = []IgnoredInterface{}
	}
	return json.Marshal(plain(n))
}

// Clone returns a deep copy (the slices are never shared with the engine's state).
func (n NetworkState) Clone() NetworkState {
	out := n
	out.IPs = append([]string{}, n.IPs...)
	out.IgnoredInterfaces = append([]IgnoredInterface{}, n.IgnoredInterfaces...)
	return out
}

// ROUE wire types (contracts/roue.md §4).

// RoueBoard is the 4 × 14 board: one string per line, space = no case,
// "_" = hidden letter, "*" = hidden letter lit (step 4), anything else visible.
type RoueBoard struct {
	Cols int      `json:"COLS"`
	Rows []string `json:"ROWS"`
}

// RoueLetter is a consonant already proposed.
type RoueLetter struct {
	Letter string `json:"LETTER"`
	Team   string `json:"TEAM"`
	Hit    bool   `json:"HIT"`
}

// RoueStop is the braking of the wheel during STOPPING.
type RoueStop struct {
	To         int `json:"TO"`
	DurationMs int `json:"DURATION_MS"`
}

// RoueWheel is ROUE_WHEEL: copy of the configuration taken at START.
type RoueWheel struct {
	Layout       string `json:"LAYOUT"`
	SpinPeriodMs int    `json:"SPIN_PERIOD_MS"`
	SpinMaxMs    int    `json:"SPIN_MAX_MS"`
	// SpinUpMs is the duration of the 1-turn climb to full speed (2 × SpinPeriodMs, computed at START, not a
	// setting — contract roue.md §4). FullSpeed is true ONLY in SPINNING once the climb is over (§5.1).
	SpinUpMs       int           `json:"SPIN_UP_MS"`
	FullSpeed      bool          `json:"FULL_SPEED"`
	FlipIntervalMs int           `json:"FLIP_INTERVAL_MS"`
	Segments       []RoueSegment `json:"SEGMENTS"`
	Current        int           `json:"CURRENT"`
	Stop           *RoueStop     `json:"STOP"`
}

// RoueEvent is the last event, for the animations; Seq grows at each event.
type RoueEvent struct {
	Seq    int    `json:"SEQ"`
	Kind   string `json:"KIND"`
	Team   string `json:"TEAM"`
	Letter string `json:"LETTER"`
	Count  int    `json:"COUNT"`
	Value  int    `json:"VALUE"`
	Gain   int    `json:"GAIN"`
}
