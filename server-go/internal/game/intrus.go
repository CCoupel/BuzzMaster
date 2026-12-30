package game

import (
	"log"
	"math/rand"
	"strconv"
	"strings"
	"time"
)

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
	Seq        int    `json:"SEQ"` // +1 per accepted designation, 0 at START / Ready (rév. 8: concurrency control of INTRUS_SELECT)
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

// ---------------------------------------------------------------------------
// Engine — round machinery (T8). Everything below runs under e.mu, in the same
// critical section as the phase change it causes (an end of round is
// STARTED → STOPPED → REVEALED in ONE action, pattern PICTO_FOUND).
// ---------------------------------------------------------------------------

// IntrusError is a refused INTRUS action: Reason is the ACTION_REFUSED reason code
// (contracts/intrus.md §5.3). The state is unchanged.
type IntrusError struct {
	Reason string
}

func (e *IntrusError) Error() string { return e.Reason }

// Refusal reasons (ACTION_REFUSED { ACTION, REASON }).
const (
	IntrusRefNotStarted     = "NOT_STARTED"
	IntrusRefWrongSubPhase  = "WRONG_SUBPHASE"
	IntrusRefStaleSelection = "STALE_SELECTION"
	IntrusRefItemNotFound   = "ITEM_NOT_FOUND"
	IntrusRefItemPlayed     = "ITEM_ALREADY_PLAYED"
	IntrusRefNotYourTurn    = "NOT_YOUR_TURN"
	IntrusRefTeamEliminated = "TEAM_ELIMINATED"
)

// intrusFoundEntry is the first designation of a proposition, all teams together (internal state, never serialized).
type intrusFoundEntry struct {
	result string
	team   string
}

// IntrusSelectResult is what INTRUS_SELECT did, for the application layer (sounds, LED, flash, history).
type IntrusSelectResult struct {
	ItemID     string
	Team       string
	Result     string // GOOD | WRONG
	Points     int    // signed, really credited
	SeriesLost bool
	NewMax     bool // with the reset: a new best series
	Eliminated bool // sudden death: the team has just been eliminated
	Ended      bool
	EndReason  string
	Phase      GamePhase // STARTED, or REVEALED when the round ended
	NextTeam   string    // the team that has the hand afterwards (rév. 8: the hand passes in the same action)
	Winners    []string  // on an end of round: the winning team(s)
	WinnerGain map[string]int
}

func (e *Engine) isIntrusQuestionUnsafe() bool {
	return e.state.Question != nil && e.state.Question.Type == QuestionTypeIntrus
}

// intrusResetEnabledUnsafe: the reset option is only honoured with TANT_QUE_JE_GAGNE (§6.4), whatever a hand-edited
// question file says.
func (e *Engine) intrusResetEnabledUnsafe() bool {
	q := e.state.Question
	return q != nil && q.IntrusReset && q.IntrusEffectiveMode() == string(MemoryModeTantQueJeGagne)
}

// intrusPointsPerGood is the points of a good answer (POINTS, default 1 when absent or unreadable, never negative).
func (e *Engine) intrusPointsPerGood() int {
	q := e.state.Question
	if q == nil {
		return 0
	}
	n, err := strconv.Atoi(strings.TrimSpace(q.Points))
	if err != nil {
		return 1
	}
	if n < 0 {
		return 0
	}
	return n
}

// resetIntrusStateUnsafe puts every INTRUS field back to its empty, non-nil value (Ready() of a new or replayed
// question, InitGame / NEW_GAME). The participating teams go too: team selection of a replayed round is redone,
// exactly like MEMOTION.
func (e *Engine) resetIntrusStateUnsafe() {
	st := &e.state
	st.IntrusSubPhase = ""
	st.IntrusOrder = []string{}
	st.IntrusCardStates = map[string]string{}
	st.IntrusCardTeams = map[string]string{}
	st.IntrusCurrentTeam = ""
	st.IntrusCurrentTeamColor = []int{}
	st.IntrusParticipating = []string{}
	st.IntrusEliminated = []string{}
	st.IntrusLastResult = IntrusLastResult{}
	st.IntrusCounts = IntrusCounts{}
	st.IntrusTeamSeries = map[string]IntrusTeamSeries{}
	st.IntrusWinners = []string{}
	st.IntrusEndReason = ""
	e.intrusFound = nil
	e.intrusSeriesGood = nil
	e.intrusRoundGain = nil
}

// SetIntrusParticipatingTeams — INTRUS_SET_TEAMS: choice and order of the teams, during PREPARE or READY. The first
// team gets the hand. Same pattern as SetMotionParticipatingTeams (PREPARE ↔ READY re-evaluated).
func (e *Engine) SetIntrusParticipatingTeams(teams []string) error {
	e.mu.Lock()
	if e.state.Phase != PhasePrepare && e.state.Phase != PhaseReady {
		e.mu.Unlock()
		return &IntrusError{Reason: "NOT_IN_PREPARE_OR_READY_PHASE"}
	}
	if !e.isIntrusQuestionUnsafe() {
		e.mu.Unlock()
		return &IntrusError{Reason: "NOT_INTRUS_QUESTION"}
	}
	for _, name := range teams {
		if _, exists := e.data.Teams[name]; !exists {
			e.mu.Unlock()
			return &IntrusError{Reason: "TEAM_NOT_FOUND"}
		}
	}
	list := make([]string, 0, len(teams))
	seen := map[string]bool{}
	for _, name := range teams {
		if !seen[name] {
			seen[name] = true
			list = append(list, name)
		}
	}
	e.state.IntrusParticipating = list
	if len(list) > 0 {
		e.intrusSetCurrentTeamUnsafe(list[0])
	} else {
		e.state.IntrusCurrentTeam = ""
		e.state.IntrusCurrentTeamColor = []int{}
	}
	log.Printf("[Engine] INTRUS SetIntrusParticipatingTeams: teams=%v currentTeam=%s", list, e.state.IntrusCurrentTeam)

	newPhase := e.reevaluatePrepareReadyUnsafe()
	callback := e.OnStateChange
	e.mu.Unlock()
	if callback != nil && newPhase != "" {
		callback(newPhase)
	}
	return nil
}

func (e *Engine) intrusSetCurrentTeamUnsafe(team string) {
	e.state.IntrusCurrentTeam = team
	color := []int{}
	if t, ok := e.data.Teams[team]; ok && t != nil && t.Color != nil {
		color = t.Color
	}
	e.state.IntrusCurrentTeamColor = color
}

func (e *Engine) intrusEliminatedUnsafe(team string) bool {
	for _, t := range e.state.IntrusEliminated {
		if t == team {
			return true
		}
	}
	return false
}

// nextActiveTeam is the INTRUS rotation (§6.1): the next team of participating after current, eliminated teams
// skipped, even when current has just been eliminated itself. current absent from the list starts at the first
// team. When current is the only active team it is returned again. "" when every team is eliminated.
//
// Deliberately NOT rotateTeam on a filtered list: rotateTeam returns list[0] when the current team is absent
// from the list it is given, which a filtered list would cause as soon as the current team is eliminated.
func nextActiveTeam(participating, eliminated []string, current string) string {
	n := len(participating)
	if n == 0 {
		return ""
	}
	out := make(map[string]bool, len(eliminated))
	for _, t := range eliminated {
		out[t] = true
	}
	start := -1
	for i, t := range participating {
		if t == current {
			start = i
			break
		}
	}
	for step := 1; step <= n; step++ {
		cand := participating[(start+step+n)%n]
		if !out[cand] {
			return cand
		}
	}
	return ""
}

func (e *Engine) intrusAnyActiveTeamUnsafe() bool {
	return nextActiveTeam(e.state.IntrusParticipating, e.state.IntrusEliminated, e.state.IntrusCurrentTeam) != ""
}

// startIntrusRoundUnsafe initialises the round at the entry in STARTED (§5.2): shuffled order, every proposition
// UNPLAYED, counters, then MEMORIZE (HIDDEN) or GRID with the round chronometer (VISIBLE). Returns the duration of
// the memorisation timer to start AFTER the broadcast (0 = none). No-op (0) for any other type.
func (e *Engine) startIntrusRoundUnsafe() (memorize int) {
	if !e.isIntrusQuestionUnsafe() {
		return 0
	}
	q := e.state.Question
	st := &e.state

	order := make([]string, len(q.IntrusItems))
	for i, it := range q.IntrusItems {
		order[i] = it.ID
	}
	rand.Shuffle(len(order), func(i, j int) { order[i], order[j] = order[j], order[i] })
	st.IntrusOrder = order
	st.IntrusCardStates = make(map[string]string, len(order))
	for _, id := range order {
		st.IntrusCardStates[id] = IntrusCardUnplayed
	}
	st.IntrusCardTeams = map[string]string{}
	st.IntrusEliminated = []string{}
	st.IntrusLastResult = IntrusLastResult{}
	st.IntrusWinners = []string{}
	st.IntrusEndReason = ""
	wrong := q.IntrusWrongSet()
	total := IntrusCounts{}
	for _, id := range order {
		if wrong[id] {
			total.WrongTotal++
		} else {
			total.GoodTotal++
		}
	}
	st.IntrusCounts = total
	e.intrusFound = map[string]intrusFoundEntry{}
	e.intrusSeriesGood = map[string]bool{}
	e.intrusRoundGain = map[string]int{}
	st.IntrusTeamSeries = map[string]IntrusTeamSeries{}
	if e.intrusResetEnabledUnsafe() {
		for _, t := range st.IntrusParticipating {
			st.IntrusTeamSeries[t] = IntrusTeamSeries{}
		}
	}
	// The hand starts with the first team of the chosen order.
	if len(st.IntrusParticipating) > 0 {
		e.intrusSetCurrentTeamUnsafe(st.IntrusParticipating[0])
	}

	if q.IntrusHidden() && q.IntrusMemorizeDuration > 0 { // duration 0: no MEMORIZE, straight to the face-down grid
		st.IntrusSubPhase = IntrusSubPhaseMemorize
		// Initialised synchronously so the first broadcast already carries the memorisation countdown.
		st.CurrentTime = q.IntrusMemorizeDuration
		st.Delay = q.IntrusMemorizeDuration
		log.Printf("[Engine] INTRUS: grid of %d propositions, MEMORIZE %ds", len(order), q.IntrusMemorizeDuration)
		return q.IntrusMemorizeDuration
	}
	st.IntrusSubPhase = IntrusSubPhaseGrid
	e.startIntrusChronoUnsafe(false)
	log.Printf("[Engine] INTRUS: grid of %d propositions, GRID", len(order))
	return 0
}

// startIntrusChronoUnsafe starts the global round chronometer at the entry in GRID (§5.6): TIME > 0 only; TIME = 0
// (or unreadable) means no chronometer at all. VISIBLE goes through maybeStartDeferredTimerUnsafe (a question sound
// with a deferred start included). HIDDEN (afterMemorize): the sound has most likely ended already during the
// memorisation, so waiting for a release that already happened would hang the chronometer forever — unless the
// sound is still playing, the timer starts at once.
func (e *Engine) startIntrusChronoUnsafe(afterMemorize bool) {
	q := e.state.Question
	t := 0
	if q != nil {
		t = q.IntrusTime()
	}
	e.state.Delay = t
	e.state.CurrentTime = t
	if t <= 0 {
		return
	}
	if afterMemorize && e.state.QuestionSoundState != QuestionSoundPlaying {
		e.startTimer()
		return
	}
	e.maybeStartDeferredTimerUnsafe()
}

// StartIntrusMemorizeTimer runs the memorisation countdown of a HIDDEN grid (same pattern as
// StartMotionMemorizeTimer: it shares the main ticker, started after the STARTED broadcast, shown by the common
// Timer). Its expiry moves to GRID and starts the round chronometer — never OnTimeUp, never Stop.
func (e *Engine) StartIntrusMemorizeTimer(duration int) {
	e.mu.Lock()
	if duration <= 0 || e.state.Phase == PhaseStopped || e.state.Phase == PhaseRevealed {
		e.mu.Unlock()
		return
	}
	if e.stopCh != nil {
		select {
		case <-e.stopCh:
		default:
			close(e.stopCh)
		}
		e.stopCh = nil
	}
	if e.timer != nil {
		e.timer.Stop()
		e.timer = nil
	}
	e.state.CurrentTime = duration
	e.state.Delay = duration
	e.stopCh = make(chan struct{})
	e.timer = time.NewTicker(e.tickIntervalUnsafe())
	ticker := e.timer
	stopCh := e.stopCh
	log.Printf("[Engine] INTRUS StartIntrusMemorizeTimer: duration=%ds", duration)
	e.mu.Unlock()

	go func() {
		for {
			select {
			case <-ticker.C:
				stop := func() bool {
					defer recoverBackgroundPanic("INTRUS memorize timer")
					result := e.processIntrusMemorizeTick(ticker)
					switch {
					case result.guardFailed:
						ticker.Stop()
						return true
					case result.paused:
						return false
					case result.expired:
						ticker.Stop()
						log.Printf("[Engine] INTRUS MEMORIZE timer expired → GRID")
						if result.callback != nil {
							result.callback(PhaseStarted)
						}
						return true
					default:
						if e.OnStateChange != nil {
							e.OnStateChange(PhaseStarted)
						}
						return false
					}
				}()
				if stop {
					return
				}
			case <-stopCh:
				ticker.Stop()
				return
			}
		}
	}()
}

type intrusMemorizeTickResult struct {
	guardFailed bool
	paused      bool
	expired     bool
	callback    func(GamePhase)
}

// processIntrusMemorizeTick applies one memorisation tick under lock (Lock + defer Unlock, so a panic still
// releases e.mu — #151). The ticker identity is re-checked: a tick of a ticker replaced by NEW_GAME / STOP /
// a new round must not move the new round to GRID.
func (e *Engine) processIntrusMemorizeTick(ticker *time.Ticker) intrusMemorizeTickResult {
	e.mu.Lock()
	defer e.mu.Unlock()

	callTestInjectPanic("intrus-memorize")

	if e.timer != ticker {
		return intrusMemorizeTickResult{guardFailed: true}
	}
	if e.state.Phase == PhasePaused {
		return intrusMemorizeTickResult{paused: true}
	}
	if e.state.Phase != PhaseStarted || e.state.IntrusSubPhase != IntrusSubPhaseMemorize || !e.isIntrusQuestionUnsafe() {
		return intrusMemorizeTickResult{guardFailed: true}
	}

	e.state.CurrentTime--
	if e.state.CurrentTime > 0 {
		return intrusMemorizeTickResult{}
	}
	// Memorisation over: the cards are turned back (GRID) and the round chronometer starts.
	e.state.IntrusSubPhase = IntrusSubPhaseGrid
	e.state.CurrentTime = 0
	// The memorisation ticker is spent: drop it before the chronometer takes e.timer / e.stopCh over.
	if e.stopCh != nil {
		select {
		case <-e.stopCh:
		default:
			close(e.stopCh)
		}
		e.stopCh = nil
	}
	e.timer.Stop()
	e.timer = nil
	e.startIntrusChronoUnsafe(true)
	return intrusMemorizeTickResult{expired: true, callback: e.OnStateChange}
}

// intrusCreditTeamUnsafe credits (or debits) a team at team level, same path as TEAM_POINTS: team score, SCORE_CHANGE
// (so TvPointsAward animates it, a negative amount included) and — for a positive credit only, like MEMOTION and the
// palmarès — a POINTS_AWARDED history event with the question's category.
func (e *Engine) intrusCreditTeamUnsafe(name string, points int) bool {
	if points == 0 {
		return false
	}
	team, ok := e.data.Teams[name]
	if !ok || team == nil {
		return false
	}
	team.TeamPoints += points
	e.recalculateTeamScoreUnsafe(name)
	if e.intrusRoundGain == nil {
		e.intrusRoundGain = map[string]int{}
	}
	e.intrusRoundGain[name] += points
	if points > 0 {
		q := e.state.Question
		var meta CategoryMeta
		if e.RoueCategoryMeta != nil && q != nil {
			meta = e.RoueCategoryMeta(string(q.Category))
		}
		ev := GameEvent{
			Timestamp: time.Now().UnixMicro(), EventType: "POINTS_AWARDED",
			CategoryDisplayName: meta.Name, CategoryImageURL: meta.ImageURL, CategoryColor: meta.Color,
			WinnerID: name, WinnerName: name, WinnerType: "TEAM", TeamName: name, TeamColor: team.Color, Points: points,
		}
		if q != nil {
			ev.QuestionID, ev.QuestionText, ev.QuestionCategory = q.ID, q.Question, string(q.Category)
		}
		e.history = append(e.history, ev)
	}
	// DISPLAY=false (rév. 8, §6.2): the counter moves, no « +X pts » animation per answer; the animation is the
	// end-of-round marker emitted by intrusEnterRevealedUnsafe.
	e.recordScoreChangeUnsafe(false, []string{name}, nil, []TeamGain{{Team: name, Points: points}})
	return true
}

// IntrusSelect — INTRUS_SELECT: the team that has the hand designates a proposition and EVERYTHING is applied in
// this one action (rév. 8, §5.3): verdict, points / penalty, series and MAX, elimination, end of the round, then the
// pass of the hand and the reset grid. The next designation is possible at once. byPlayer = the request comes from a
// VPlayer, bound to team; anim / TV (byPlayer false) play for the team that has the hand. seq is the
// INTRUS_LAST_RESULT.SEQ the client displayed (-1 = absent): a different one is refused STALE_SELECTION. Refusals
// leave the state untouched.
func (e *Engine) IntrusSelect(itemID string, byPlayer bool, team string, seq int) (IntrusSelectResult, error) {
	e.mu.Lock()
	res, err := e.intrusSelectUnsafe(itemID, byPlayer, team, seq)
	var callback func(GamePhase)
	if err == nil && res.Ended {
		callback = e.OnStateChange
	}
	e.mu.Unlock()
	if err != nil {
		return IntrusSelectResult{}, err
	}
	if res.Points != 0 {
		safeGo("SaveTeams", e.SaveTeams)
		if res.Points > 0 {
			safeGo("SaveHistory", e.SaveHistory)
		}
	}
	if callback != nil {
		callback(PhaseRevealed)
	}
	return res, nil
}

func (e *Engine) intrusSelectUnsafe(itemID string, byPlayer bool, team string, seq int) (IntrusSelectResult, error) {
	st := &e.state
	if st.Phase != PhaseStarted || !e.isIntrusQuestionUnsafe() {
		return IntrusSelectResult{}, &IntrusError{Reason: IntrusRefNotStarted}
	}
	if st.IntrusSubPhase != IntrusSubPhaseGrid {
		return IntrusSelectResult{}, &IntrusError{Reason: IntrusRefWrongSubPhase}
	}
	if seq != st.IntrusLastResult.Seq {
		return IntrusSelectResult{}, &IntrusError{Reason: IntrusRefStaleSelection}
	}
	state, known := st.IntrusCardStates[itemID]
	if !known {
		return IntrusSelectResult{}, &IntrusError{Reason: IntrusRefItemNotFound}
	}
	cur := st.IntrusCurrentTeam
	acting := cur
	if byPlayer {
		// §6.5: the VPlayer of an eliminated team receives TEAM_ELIMINATED (it never holds the hand again).
		if team != "" && e.intrusEliminatedUnsafe(team) {
			return IntrusSelectResult{}, &IntrusError{Reason: IntrusRefTeamEliminated}
		}
		if team == "" || cur == "" || team != cur {
			return IntrusSelectResult{}, &IntrusError{Reason: IntrusRefNotYourTurn}
		}
		acting = team
	}
	if acting != "" && e.intrusEliminatedUnsafe(acting) {
		return IntrusSelectResult{}, &IntrusError{Reason: IntrusRefTeamEliminated}
	}
	if state != IntrusCardUnplayed {
		return IntrusSelectResult{}, &IntrusError{Reason: IntrusRefItemPlayed}
	}

	q := st.Question
	reset := e.intrusResetEnabledUnsafe()
	verdict := IntrusCardGood
	if q.IntrusWrongSet()[itemID] {
		verdict = IntrusCardWrong
	}
	st.IntrusCardStates[itemID] = verdict
	st.IntrusCardTeams[itemID] = cur

	// First designation of this proposition, all teams together: base of the counters (§4).
	if _, seen := e.intrusFound[itemID]; !seen {
		if e.intrusFound == nil {
			e.intrusFound = map[string]intrusFoundEntry{}
		}
		e.intrusFound[itemID] = intrusFoundEntry{result: verdict, team: cur}
		if verdict == IntrusCardGood {
			st.IntrusCounts.GoodFound++
		} else {
			st.IntrusCounts.WrongFound++
		}
	}

	res := IntrusSelectResult{ItemID: itemID, Team: cur, Result: verdict, Phase: PhaseStarted}
	credited := 0
	if reset {
		if verdict == IntrusCardGood {
			if e.intrusSeriesGood == nil {
				e.intrusSeriesGood = map[string]bool{}
			}
			e.intrusSeriesGood[itemID] = true
			s := st.IntrusTeamSeries[cur]
			s.Good++
			s.Points += e.intrusPointsPerGood()
			if s.Points > s.Max {
				credited = s.Points - s.Max // the difference only (§6.4)
				s.Max = s.Points
				res.NewMax = true
			}
			st.IntrusTeamSeries[cur] = s
		} else {
			s := st.IntrusTeamSeries[cur]
			s.Good, s.Points = 0, 0 // the series is lost; the MAX is kept
			st.IntrusTeamSeries[cur] = s
			res.SeriesLost = true
			e.intrusSeriesGood = map[string]bool{}
		}
	} else if verdict == IntrusCardGood {
		credited = e.intrusPointsPerGood()
	} else {
		credited = q.IntrusPenalty()
	}
	if credited != 0 && cur != "" && !e.intrusCreditTeamUnsafe(cur, credited) {
		credited = 0
	}
	res.Points = credited

	if verdict == IntrusCardWrong && q.IntrusSuddenDeath && cur != "" && !e.intrusEliminatedUnsafe(cur) {
		st.IntrusEliminated = append(st.IntrusEliminated, cur)
		res.Eliminated = true
	}
	st.IntrusLastResult = IntrusLastResult{Seq: st.IntrusLastResult.Seq + 1, ID: itemID, Team: cur, Result: verdict, Points: credited, SeriesLost: res.SeriesLost}

	// End of the round, tested right after the verdict (§6.3, §6.4).
	end := ""
	switch {
	case reset && verdict == IntrusCardGood && st.IntrusCounts.GoodTotal > 0 && st.IntrusTeamSeries[cur].Good >= st.IntrusCounts.GoodTotal:
		end = IntrusEndTeamCompleted
		st.IntrusWinners = []string{cur}
	case !e.intrusAnyActiveTeamUnsafe() && len(st.IntrusParticipating) > 0:
		end = IntrusEndAllEliminated
	case !reset && st.IntrusCounts.GoodTotal > 0 && st.IntrusCounts.GoodFound >= st.IntrusCounts.GoodTotal:
		end = IntrusEndAllGoodFound
	case !reset && st.IntrusCounts.WrongTotal > 0 && st.IntrusCounts.WrongFound >= st.IntrusCounts.WrongTotal:
		end = IntrusEndAllWrongFound
	}
	if end != "" {
		e.intrusFinishRoundUnsafe(end)
		res.Ended, res.EndReason, res.Phase = true, end, PhaseRevealed
		res.Winners = append([]string{}, st.IntrusWinners...)
		res.WinnerGain = e.intrusWinnerGainsUnsafe()
		res.NextTeam = st.IntrusCurrentTeam
		log.Printf("[Engine] INTRUS Select: item=%s team=%s verdict=%s pts=%d ended=%s", itemID, cur, verdict, credited, end)
		return res, nil
	}

	// Pass of the hand (§6.1), in the same action.
	mode := q.IntrusEffectiveMode()
	keep := mode == string(MemoryModeSolo) || (mode == string(MemoryModeTantQueJeGagne) && verdict == IntrusCardGood)
	next := cur
	if !keep || e.intrusEliminatedUnsafe(cur) {
		if n := nextActiveTeam(st.IntrusParticipating, st.IntrusEliminated, cur); n != "" {
			next = n
		}
	}
	teamChanged := next != cur
	if teamChanged {
		e.intrusSetCurrentTeamUnsafe(next)
	}
	res.NextTeam = next
	// With the reset the whole grid is put back in play at every change of team (and when a series ended), §6.4.
	if reset && (teamChanged || verdict == IntrusCardWrong) {
		for id := range st.IntrusCardStates {
			st.IntrusCardStates[id] = IntrusCardUnplayed
		}
		st.IntrusCardTeams = map[string]string{}
		e.intrusSeriesGood = map[string]bool{}
		// The series in progress belongs to the team that has the hand: every other one reads 0 (MAX kept).
		for t, s := range st.IntrusTeamSeries {
			s.Good, s.Points = 0, 0
			st.IntrusTeamSeries[t] = s
		}
	}
	log.Printf("[Engine] INTRUS Select: item=%s team=%s verdict=%s pts=%d hand=%s", itemID, cur, verdict, credited, next)
	return res, nil
}

// intrusWinnerGainsUnsafe: the net gain of the round of every winning team (strictly positive ones only).
func (e *Engine) intrusWinnerGainsUnsafe() map[string]int {
	out := map[string]int{}
	for _, t := range e.state.IntrusWinners {
		if g := e.intrusRoundGain[t]; g > 0 {
			out[t] = g
		}
	}
	return out
}

// IntrusWinnerGains is the thread-safe view of intrusWinnerGainsUnsafe, for the application layer (LED / ambiance
// celebration of the end of the round).
func (e *Engine) IntrusWinnerGains() (winners []string, gains map[string]int) {
	e.mu.Lock()
	defer e.mu.Unlock()
	return append([]string{}, e.state.IntrusWinners...), e.intrusWinnerGainsUnsafe()
}

// intrusFinishRoundUnsafe ends the round the same way PICTO_FOUND does: STARTED → STOPPED → REVEALED in ONE action
// under the held lock, so two concurrent actions create a single end (the second finds the round no longer
// STARTED and is refused NOT_STARTED).
func (e *Engine) intrusFinishRoundUnsafe(reason string) {
	e.state.IntrusEndReason = reason
	e.stopUnsafe()
	e.enterRevealedUnsafe()
	e.setQuestionStatus(StatusRevealed)
}

// intrusEnterRevealedUnsafe is the INTRUS part of enterRevealedUnsafe (§5.4): end reason (ADMIN when the
// round was stopped by the régie), winner(s) with the reset, and the unveiled grid — every card face up, the
// global grid without the reset, the grid in play with it, the unplayed propositions given their verdict with no team.
func (e *Engine) intrusEnterRevealedUnsafe() {
	st := &e.state
	q := st.Question
	if st.IntrusEndReason == "" {
		st.IntrusEndReason = IntrusEndAdmin
	}
	if st.IntrusSubPhase == IntrusSubPhaseMemorize {
		st.IntrusSubPhase = IntrusSubPhaseGrid // the memorisation is over
	}
	reset := e.intrusResetEnabledUnsafe()
	if reset && len(st.IntrusWinners) == 0 {
		top := 0
		for _, s := range st.IntrusTeamSeries {
			if s.Max > top {
				top = s.Max
			}
		}
		winners := []string{}
		if top > 0 {
			for _, t := range st.IntrusParticipating {
				if st.IntrusTeamSeries[t].Max == top {
					winners = append(winners, t)
				}
			}
		}
		st.IntrusWinners = winners
	}
	if !reset && len(st.IntrusWinners) == 0 {
		// Without the reset (rév. 8, U1): the team(s) with the greatest net gain of the round, if strictly positive.
		top := 0
		for _, g := range e.intrusRoundGain {
			if g > top {
				top = g
			}
		}
		winners := []string{}
		if top > 0 {
			for _, t := range st.IntrusParticipating {
				if e.intrusRoundGain[t] == top {
					winners = append(winners, t)
				}
			}
		}
		st.IntrusWinners = winners
	}
	// End-of-round animation (§5.4): ONE SCORE_CHANGE marker, DISPLAY=true, for the winner(s) and their net gain of
	// the round. The scores are already credited: this marker changes none.
	if gains := e.intrusWinnerGainsUnsafe(); len(gains) > 0 {
		var teams []string
		var tg []TeamGain
		for _, t := range st.IntrusWinners {
			if g, ok := gains[t]; ok {
				teams = append(teams, t)
				tg = append(tg, TeamGain{Team: t, Points: g})
			}
		}
		e.recordScoreChangeUnsafe(true, teams, nil, tg)
	}
	wrong := q.IntrusWrongSet()
	states := make(map[string]string, len(st.IntrusCardStates))
	teams := make(map[string]string, len(st.IntrusCardStates))
	for id, cur := range st.IntrusCardStates {
		verdict := IntrusCardGood
		if wrong[id] {
			verdict = IntrusCardWrong
		}
		switch {
		case !reset:
			if f, ok := e.intrusFound[id]; ok {
				states[id], teams[id] = f.result, f.team
			} else {
				states[id], teams[id] = verdict, ""
			}
		case cur == IntrusCardUnplayed:
			states[id], teams[id] = verdict, ""
		default:
			states[id], teams[id] = cur, st.IntrusCardTeams[id]
		}
	}
	// A state map that was empty (the round never reached STARTED) stays empty: nothing to unveil.
	st.IntrusCardStates = states
	st.IntrusCardTeams = teams
}

// intrusRenameTeamUnsafe carries INTRUS team names from oldName to newName; reports whether anything moved.
func (e *Engine) intrusRenameTeamUnsafe(oldName, newName string) (moved bool) {
	st := &e.state
	for id, t := range st.IntrusCardTeams {
		if t == oldName {
			st.IntrusCardTeams[id] = newName
			moved = true
		}
	}
	for id, f := range e.intrusFound {
		if f.team == oldName {
			f.team = newName
			e.intrusFound[id] = f
			moved = true
		}
	}
	if g, ok := e.intrusRoundGain[oldName]; ok {
		e.intrusRoundGain[newName] += g
		delete(e.intrusRoundGain, oldName)
		moved = true
	}
	if replaceInList(st.IntrusParticipating, oldName, newName) {
		moved = true
	}
	if replaceInList(st.IntrusEliminated, oldName, newName) {
		moved = true
	}
	if replaceInList(st.IntrusWinners, oldName, newName) {
		moved = true
	}
	if moveKey(st.IntrusTeamSeries, oldName, newName) {
		moved = true
	}
	if st.IntrusCurrentTeam == oldName {
		st.IntrusCurrentTeam = newName
		moved = true
	}
	if st.IntrusLastResult.Team == oldName {
		st.IntrusLastResult.Team = newName
		moved = true
	}
	return moved
}

// intrusPurgeTeamUnsafe erases the INTRUS state of a deleted team.
func (e *Engine) intrusPurgeTeamUnsafe(name string) {
	st := &e.state
	for id, t := range st.IntrusCardTeams {
		if t == name {
			delete(st.IntrusCardTeams, id)
		}
	}
	for id, f := range e.intrusFound {
		if f.team == name {
			f.team = ""
			e.intrusFound[id] = f
		}
	}
	drop := func(l []string) []string {
		out := l[:0]
		for _, v := range l {
			if v != name {
				out = append(out, v)
			}
		}
		return out
	}
	delete(e.intrusRoundGain, name)
	st.IntrusParticipating = drop(st.IntrusParticipating)
	st.IntrusEliminated = drop(st.IntrusEliminated)
	st.IntrusWinners = drop(st.IntrusWinners)
	delete(st.IntrusTeamSeries, name)
	if st.IntrusCurrentTeam == name {
		st.IntrusCurrentTeam = ""
		st.IntrusCurrentTeamColor = []int{}
	}
	if st.IntrusLastResult.Team == name {
		st.IntrusLastResult.Team = ""
	}
}
