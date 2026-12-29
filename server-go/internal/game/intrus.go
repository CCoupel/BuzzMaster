package game

// INTRUS (v14.0.0, #332, contracts/intrus.md) — « trouver les bonnes réponses sans tomber sur les intrus ».
//
// This file holds the model types (T6); the round engine follows below. The main state machine is unchanged
// (PREPARE → READY → COUNTDOWN → STARTED → STOPPED → REVEALED): the round runs in INTRUS_SUBPHASE sub-phases
// while the phase stays STARTED, like MEMOTION_SUBPHASE.

// IntrusItem is one proposition of an INTRUS grid: a text (mandatory) and an optional image.
type IntrusItem struct {
	ID    string `json:"ID"`
	Text  string `json:"TEXT"`
	Image string `json:"IMAGE,omitempty"`
}

// INTRUS sub-phases (GameState.IntrusSubPhase).
const (
	IntrusSubPhaseMemorize = "MEMORIZE" // HIDDEN only: every face shown, nothing touchable
	IntrusSubPhaseGrid     = "GRID"     // waiting for a designation
	IntrusSubPhaseReveal   = "REVEAL"   // verdict displayed, waiting for INTRUS_CONTINUE
)

// INTRUS card states (GameState.IntrusCardStates) and verdicts (IntrusLastResult.Result).
const (
	IntrusCardUnplayed = "UNPLAYED"
	IntrusCardGood     = "GOOD"
	IntrusCardWrong    = "WRONG"
)

// INTRUS display modes (Question.IntrusDisplay).
const (
	IntrusDisplayVisible = "VISIBLE"
	IntrusDisplayHidden  = "HIDDEN"
)

// INTRUS end reasons (GameState.IntrusEndReason).
const (
	IntrusEndAllGoodFound  = "ALL_GOOD_FOUND"
	IntrusEndAllWrongFound = "ALL_WRONG_FOUND"
	IntrusEndTeamCompleted = "TEAM_COMPLETED"
	IntrusEndAllEliminated = "ALL_ELIMINATED"
	IntrusEndTimeUp        = "TIME_UP"
	IntrusEndAdmin         = "ADMIN"
)

// IntrusLastResult is GameState.INTRUS_LAST_RESULT: the last verdict, for the verdict face and the animator.
type IntrusLastResult struct {
	ID         string `json:"ID"`
	Team       string `json:"TEAM"`
	Result     string `json:"RESULT"` // GOOD | WRONG | ""
	Points     int    `json:"POINTS"` // signed, really credited
	SeriesLost bool   `json:"SERIES_LOST"`
}

// IntrusCounts is GameState.INTRUS_COUNTS: totals X / Y are public, found counters only count revealed verdicts.
type IntrusCounts struct {
	GoodFound  int `json:"GOOD_FOUND"`
	GoodTotal  int `json:"GOOD_TOTAL"`
	WrongFound int `json:"WRONG_FOUND"`
	WrongTotal int `json:"WRONG_TOTAL"`
}

// IntrusTeamSeries is one INTRUS_TEAM_SERIES entry (reset option): the running series and the best one (MAX).
type IntrusTeamSeries struct {
	Good   int `json:"GOOD"`
	Points int `json:"POINTS"`
	Max    int `json:"MAX"`
}
