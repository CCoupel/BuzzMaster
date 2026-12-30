package game

import (
	"slices"
	"testing"
	"time"
)

// INTRUS (v14.0.0, #332, LOT-2 batch 1) — tests de développement du moteur (contracts/intrus.md §5, §6).

type intrusRig struct {
	t *testing.T
	e *Engine
}

// newIntrusRig loads an INTRUS question: i1,i2,i3 good, i4 and i5 wrong.
func newIntrusRig(t *testing.T, mutate func(q *Question), teams ...string) *intrusRig {
	t.Helper()
	e := NewEngine()
	e.tickInterval = 10 * time.Millisecond
	td := map[string]*Team{}
	bd := map[string]*Bumper{}
	for i, n := range []string{"red", "blue", "green"} {
		td[n] = &Team{Name: n, Color: []int{i, 0, 0}, Ready: true}
		bd["b-"+n] = &Bumper{Name: n, Team: n, Connected: true, Ready: true}
	}
	e.SetTeams(td)
	e.SetBumpers(bd)
	q := &Question{ID: "iq", Question: "Capitales", Type: QuestionTypeIntrus, Points: "2", Time: "0", TypedContent: TypedContent{
		IntrusItems: []IntrusItem{{ID: "i1", Text: "Paris"}, {ID: "i2", Text: "Rome"}, {ID: "i3", Text: "Berlin"}, {ID: "i4", Text: "Sydney"}, {ID: "i5", Text: "Lima"}},
		IntrusWrong: []string{"i4", "i5"},
	}}
	if mutate != nil {
		mutate(q)
	}
	e.Ready("iq", q)
	for id := range bd {
		e.SetBumperReady(id)
	}
	if len(teams) > 0 {
		if err := e.SetIntrusParticipatingTeams(teams); err != nil {
			t.Fatal(err)
		}
	}
	t.Cleanup(func() { e.Stop() })
	return &intrusRig{t: t, e: e}
}

func (r *intrusRig) start() {
	r.t.Helper()
	r.e.StartImmediate(0)
}

// seq is the INTRUS_LAST_RESULT.SEQ a client would display right now.
func (r *intrusRig) seq() int { return r.e.GetState().IntrusLastResult.Seq }

func (r *intrusRig) sel(id string) IntrusSelectResult {
	r.t.Helper()
	res, err := r.e.IntrusSelect(id, false, "", r.seq())
	if err != nil {
		r.t.Fatalf("select %s: %v", id, err)
	}
	return res
}

func (r *intrusRig) hand() string { return r.e.GetState().IntrusCurrentTeam }

// score is the round counter INTRUS_ROUND_POINTS (rév. 8): nothing is credited to the team score by the engine.
func (r *intrusRig) score(team string) int { return r.e.GetState().IntrusRoundPoints[team] }

func wantIntrusRef(t *testing.T, err error, reason string) {
	t.Helper()
	ie, ok := err.(*IntrusError)
	if !ok || ie.Reason != reason {
		t.Fatalf("refus attendu %s, got %v", reason, err)
	}
}

func TestIntrus_NextActiveTeam(t *testing.T) {
	p := []string{"a", "b", "c"}
	tests := []struct {
		elim []string
		cur  string
		want string
	}{
		{nil, "a", "b"},
		{nil, "c", "a"},
		{[]string{"b"}, "a", "c"},
		{[]string{"a"}, "a", "b"},          // current just eliminated: the next one after it, not list[0] of a filtered list
		{[]string{"c", "a"}, "a", "b"},     // current eliminated, wraps
		{[]string{"b", "c"}, "a", "a"},     // only one left: itself
		{[]string{"a", "b", "c"}, "a", ""}, // nobody
		{nil, "zzz", "a"},
	}
	for _, tt := range tests {
		if got := nextActiveTeam(p, tt.elim, tt.cur); got != tt.want {
			t.Errorf("nextActiveTeam(elim=%v cur=%s) = %q, want %q", tt.elim, tt.cur, got, tt.want)
		}
	}
	// The trap: rotateTeam on a filtered list returns list[0] when the current team is absent.
	if next, _ := rotateTeam([]string{"b", "c"}, "a", nil); next != "b" {
		t.Skip("rotateTeam semantics changed")
	}
}

func TestIntrus_StartInitAndConform(t *testing.T) {
	r := newIntrusRig(t, nil)
	if r.e.GetState().Phase != PhasePrepare {
		t.Fatalf("sans équipe SOLO: PREPARE attendu, got %s", r.e.GetState().Phase)
	}
	if err := r.e.SetIntrusParticipatingTeams([]string{"red"}); err != nil {
		t.Fatal(err)
	}
	if r.e.GetState().Phase != PhaseReady {
		t.Fatalf("1 équipe en SOLO: READY attendu, got %s", r.e.GetState().Phase)
	}
	r.start()
	st := r.e.GetState()
	if st.IntrusSubPhase != IntrusSubPhaseGrid || len(st.IntrusOrder) != 5 || st.IntrusCurrentTeam != "red" {
		t.Fatalf("init: sub=%s order=%v cur=%s", st.IntrusSubPhase, st.IntrusOrder, st.IntrusCurrentTeam)
	}
	if st.IntrusCounts != (IntrusCounts{GoodTotal: 3, WrongTotal: 2}) {
		t.Errorf("counts = %+v", st.IntrusCounts)
	}
	for id, s := range st.IntrusCardStates {
		if s != IntrusCardUnplayed {
			t.Errorf("%s = %s", id, s)
		}
	}
	if st.CurrentTime != 0 {
		t.Errorf("TIME=0 : pas de chrono, CurrentTime=%d", st.CurrentTime)
	}
}

func TestIntrus_SoloVerdictPointsAndEnd(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.IntrusWrongPenalty = -1 }, "red")
	r.start()
	if res := r.sel("i1"); res.Result != IntrusCardGood || res.Points != 2 || r.score("red") != 2 {
		t.Fatalf("bonne réponse: %+v score=%d", res, r.score("red"))
	}
	if st := r.e.GetState(); st.IntrusSubPhase != IntrusSubPhaseGrid || st.IntrusLastResult.Result != IntrusCardGood || st.IntrusLastResult.Seq != 1 {
		t.Fatalf("après select, la grille reste ouverte (rév. 8): %+v sub=%s", st.IntrusLastResult, st.IntrusSubPhase)
	}
	if res := r.sel("i4"); res.Result != IntrusCardWrong || res.Points != -1 || r.score("red") != 1 {
		t.Fatalf("intrus: %+v score=%d (le score peut descendre, pénalité -1)", res, r.score("red"))
	}
	if r.e.GetState().Phase != PhaseStarted {
		t.Fatal("SOLO sans mort subite: pas de fin à l'intrus")
	}
	_, err := r.e.IntrusSelect("i1", false, "", r.seq())
	wantIntrusRef(t, err, IntrusRefItemPlayed)
	_, err = r.e.IntrusSelect("zz", false, "", r.seq())
	wantIntrusRef(t, err, IntrusRefItemNotFound)
	r.sel("i2")
	c := r.sel("i3")
	if !c.Ended || c.EndReason != IntrusEndAllGoodFound {
		t.Fatalf("toutes les bonnes trouvées: fin à la désignation fatale: %+v", c)
	}
	st := r.e.GetState()
	if st.Phase != PhaseRevealed || st.IntrusEndReason != IntrusEndAllGoodFound {
		t.Fatalf("phase=%s reason=%s", st.Phase, st.IntrusEndReason)
	}
	if st.IntrusCardStates["i4"] != IntrusCardWrong || st.IntrusCardTeams["i4"] != "red" {
		t.Errorf("grille dévoilée: %v %v", st.IntrusCardStates, st.IntrusCardTeams)
	}
	if _, err := r.e.IntrusSelect("i1", false, "", r.seq()); err == nil {
		t.Fatal("après la fin: NOT_STARTED attendu")
	}
}

func TestIntrus_UnveilGivesUnplayedAVerdictWithoutTeam(t *testing.T) {
	r := newIntrusRig(t, nil, "red")
	r.start()
	r.sel("i1")
	r.e.Stop()
	r.e.Reveal()
	st := r.e.GetState()
	if st.Phase != PhaseRevealed || st.IntrusEndReason != IntrusEndAdmin {
		t.Fatalf("phase=%s reason=%s", st.Phase, st.IntrusEndReason)
	}
	if st.IntrusCardStates["i1"] != IntrusCardGood || st.IntrusCardTeams["i1"] != "red" {
		t.Errorf("i1: %v %v", st.IntrusCardStates["i1"], st.IntrusCardTeams["i1"])
	}
	if st.IntrusCardStates["i4"] != IntrusCardWrong || st.IntrusCardTeams["i4"] != "" {
		t.Errorf("i4 non jouée: %v %q", st.IntrusCardStates["i4"], st.IntrusCardTeams["i4"])
	}
}

func TestIntrus_SuddenDeathSolo(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.IntrusSuddenDeath = true }, "red")
	r.start()
	if res := r.sel("i4"); !res.Eliminated {
		t.Fatalf("éliminée: %+v", res)
	}
	if st := r.e.GetState(); st.Phase != PhaseRevealed || st.IntrusEndReason != IntrusEndAllEliminated {
		t.Fatalf("SOLO mort subite: fin dès le premier intrus: %s %s", st.Phase, st.IntrusEndReason)
	}
}

func TestIntrus_ChacunSonTourRotationAndSuddenDeathLoneTeam(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) {
		q.IntrusMode = "CHACUN_SON_TOUR"
		q.IntrusSuddenDeath = true
	}, "red", "blue", "green")
	r.start()
	r.sel("i1")
	if r.hand() != "blue" {
		t.Fatalf("bonne réponse: la main passe aussitôt en Chacun son tour: %s", r.hand())
	}
	r.sel("i4") // blue eliminated
	if r.hand() != "green" {
		t.Fatalf("après l'intrus de blue: green attendu: %s", r.hand())
	}
	r.sel("i2")
	if r.hand() != "red" {
		t.Fatalf("blue éliminée sautée: red attendu: %s", r.hand())
	}
	st := r.e.GetState()
	if !slices.Equal(st.IntrusEliminated, []string{"blue"}) {
		t.Errorf("éliminées = %v", st.IntrusEliminated)
	}
	// blue's VPlayer: TEAM_ELIMINATED, green's: NOT_YOUR_TURN.
	_, err := r.e.IntrusSelect("i3", true, "blue", r.seq())
	wantIntrusRef(t, err, IntrusRefTeamEliminated)
	_, err = r.e.IntrusSelect("i3", true, "green", r.seq())
	wantIntrusRef(t, err, IntrusRefNotYourTurn)
	_, err = r.e.IntrusSelect("i3", true, "", r.seq())
	wantIntrusRef(t, err, IntrusRefNotYourTurn)
	if _, err := r.e.IntrusSelect("i3", true, "red", r.seq()); err != nil {
		t.Fatalf("red a la main: %v", err)
	}
}

func TestIntrus_TantQueJeGagne(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.IntrusMode = "TANT_QUE_JE_GAGNE" }, "red", "blue")
	r.start()
	r.sel("i1")
	if r.hand() != "red" {
		t.Fatalf("bonne réponse: garde la main: %s", r.hand())
	}
	r.sel("i4")
	if r.hand() != "blue" {
		t.Fatalf("intrus: équipe suivante: %s", r.hand())
	}
}

func TestIntrus_ResetSeriesMaxAndWinner(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) {
		q.IntrusMode = "TANT_QUE_JE_GAGNE"
		q.IntrusReset = true
		q.IntrusWrongPenalty = -5 // ignorée avec la RAZ
	}, "red", "blue")
	r.start()
	// red: 2 bonnes (série 2 → 4 pts, MAX 4), puis un intrus : série perdue, MAX gardé, score = 4.
	if res := r.sel("i1"); res.Points != 2 || !res.NewMax {
		t.Fatalf("1re: %+v", res)
	}
	if res := r.sel("i2"); res.Points != 2 || !res.NewMax {
		t.Fatalf("2e: %+v", res)
	}
	res := r.sel("i4")
	if res.Points != 0 || !res.SeriesLost {
		t.Fatalf("intrus avec RAZ: ni pénalité ni retrait, série perdue: %+v", res)
	}
	if r.score("red") != 4 {
		t.Fatalf("score red = %d, MAX 4 attendu", r.score("red"))
	}
	st := r.e.GetState()
	if s := st.IntrusTeamSeries["red"]; s.Good != 0 || s.Points != 0 || s.Max != 4 {
		t.Fatalf("série red = %+v", s)
	}
	if r.hand() != "blue" {
		t.Fatalf("la main passe à blue dans la même action: %s", r.hand())
	}
	st = r.e.GetState()
	for id, s := range st.IntrusCardStates {
		if s != IntrusCardUnplayed {
			t.Errorf("grille remise en jeu: %s = %s", id, s)
		}
	}
	if len(st.IntrusCardTeams) != 0 {
		t.Errorf("INTRUS_CARD_TEAMS vidé: %v", st.IntrusCardTeams)
	}
	// blue sélectionne les 3 bonnes : série complète → fin immédiate TEAM_COMPLETED, blue gagne.
	for i, id := range []string{"i1", "i2", "i3"} {
		res := r.sel(id)
		if i < 2 {
			if res.Ended {
				t.Fatalf("fin prématurée à %s", id)
			}
		} else if !res.Ended || res.EndReason != IntrusEndTeamCompleted {
			t.Fatalf("fin immédiate attendue: %+v", res)
		}
	}
	st = r.e.GetState()
	if st.Phase != PhaseRevealed || !slices.Equal(st.IntrusWinners, []string{"blue"}) || st.IntrusEndReason != IntrusEndTeamCompleted {
		t.Fatalf("phase=%s winners=%v reason=%s", st.Phase, st.IntrusWinners, st.IntrusEndReason)
	}
	if r.score("blue") != 6 {
		t.Fatalf("score blue = %d, X×POINTS = 6", r.score("blue"))
	}
}

func TestIntrus_ResetTieWinnersAtAdminEnd(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) {
		q.IntrusMode = "TANT_QUE_JE_GAGNE"
		q.IntrusReset = true
	}, "red", "blue")
	r.start()
	r.sel("i1")
	r.sel("i4") // red: MAX 2, lost
	r.sel("i1") // blue: MAX 2
	r.sel("i4")
	r.e.Stop()
	r.e.Reveal()
	if w := r.e.GetState().IntrusWinners; !slices.Equal(w, []string{"red", "blue"}) {
		t.Fatalf("ex æquo: toutes les équipes à égalité gagnent: %v", w)
	}
}

func TestIntrus_HiddenMemorizeThenGridAndChrono(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) {
		q.IntrusDisplay = IntrusDisplayHidden
		q.IntrusMemorizeDuration = 3
		q.Time = "60"
	}, "red")
	r.start()
	st := r.e.GetState()
	if st.IntrusSubPhase != IntrusSubPhaseMemorize || st.CurrentTime != 3 {
		t.Fatalf("MEMORIZE attendu: sub=%s t=%d", st.IntrusSubPhase, st.CurrentTime)
	}
	if _, err := r.e.IntrusSelect("i1", false, "", r.seq()); err == nil {
		t.Fatal("désignation pendant MEMORIZE")
	} else {
		wantIntrusRef(t, err, IntrusRefWrongSubPhase)
	}
	deadline := time.Now().Add(3 * time.Second)
	for r.e.GetState().IntrusSubPhase != IntrusSubPhaseGrid {
		if time.Now().After(deadline) {
			t.Fatalf("la mémorisation n'a pas pris fin")
		}
		time.Sleep(5 * time.Millisecond)
	}
	st = r.e.GetState()
	if st.Delay != 60 || st.CurrentTime > 60 || st.CurrentTime < 50 {
		t.Fatalf("chrono de manche démarré à 60 s: delay=%d t=%d", st.Delay, st.CurrentTime)
	}
	if _, err := r.e.IntrusSelect("i1", false, "", r.seq()); err != nil {
		t.Fatal(err)
	}
}

func TestIntrus_TimeUpEndsRoundInOneAction(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.Time = "1" }, "red")
	r.e.tickInterval = 5 * time.Millisecond
	r.start()
	deadline := time.Now().Add(3 * time.Second)
	for r.e.GetState().Phase != PhaseRevealed {
		if time.Now().After(deadline) {
			t.Fatalf("TIME_UP attendu, phase=%s", r.e.GetState().Phase)
		}
		time.Sleep(5 * time.Millisecond)
	}
	st := r.e.GetState()
	if st.IntrusEndReason != IntrusEndTimeUp {
		t.Fatalf("reason = %s", st.IntrusEndReason)
	}
	_, err := r.e.IntrusSelect("i1", false, "", r.seq())
	wantIntrusRef(t, err, IntrusRefNotStarted)
}

func TestIntrus_ReadyAndInitGameResetState(t *testing.T) {
	r := newIntrusRig(t, nil, "red")
	r.start()
	r.sel("i1")
	r.e.Stop()
	r.e.Reveal()
	q := &Question{ID: "iq", Question: "Capitales", Type: QuestionTypeIntrus, Points: "2", TypedContent: TypedContent{
		IntrusItems: []IntrusItem{{ID: "i1", Text: "a"}, {ID: "i2", Text: "b"}, {ID: "i3", Text: "c"}, {ID: "i4", Text: "d"}}, IntrusWrong: []string{"i4"}}}
	r.e.Ready("iq", q)
	st := r.e.GetState()
	if st.IntrusSubPhase != "" || len(st.IntrusCardStates) != 0 || len(st.IntrusParticipating) != 0 || st.IntrusEndReason != "" || st.IntrusCounts.GoodFound != 0 {
		t.Fatalf("Ready() doit tout remettre à vide: %+v", st)
	}
	if st.IntrusOrder == nil || st.IntrusCardStates == nil || st.IntrusEliminated == nil || st.IntrusWinners == nil || st.IntrusTeamSeries == nil || st.IntrusCurrentTeamColor == nil {
		t.Fatal("jamais nil (sérialisés [] / {})")
	}
}

func TestIntrus_ButtonPressIgnored(t *testing.T) {
	r := newIntrusRig(t, nil, "red")
	r.start()
	if r.e.ProcessButtonPress("b-red", time.Now().UnixMicro(), "RED") {
		t.Fatal("un buzzer physique est ignoré")
	}
	if r.e.GetPhase() != PhaseStarted {
		t.Fatal("la manche continue")
	}
}

// T9 — the expiry and the INTRUS actions all go through e.mu: whatever the interleaving, the round ends once, in
// REVEALED, and an action landing after the expiry is refused NOT_STARTED (never a half-applied verdict).
func TestIntrus_TimeUpRacesSelectAndContinue(t *testing.T) {
	for round := 0; round < 20; round++ {
		r := newIntrusRig(t, func(q *Question) { q.Time = "1" }, "red")
		r.e.tickInterval = time.Millisecond
		r.start()
		done := make(chan struct{})
		go func() {
			defer close(done)
			ids := []string{"i1", "i2", "i3", "i4", "i5"}
			for i := 0; i < 400; i++ {
				_, err := r.e.IntrusSelect(ids[i%len(ids)], false, "", r.seq())
				if err == nil {
					continue
				}
				if ie, ok := err.(*IntrusError); ok && ie.Reason == IntrusRefNotStarted {
					return
				}
				time.Sleep(time.Millisecond)
			}
		}()
		select {
		case <-done:
		case <-time.After(5 * time.Second):
			t.Fatal("la manche n'a pas pris fin")
		}
		st := r.e.GetState()
		if st.Phase != PhaseRevealed {
			t.Fatalf("round %d: phase=%s", round, st.Phase)
		}
		if st.IntrusEndReason == "" {
			t.Fatalf("round %d: raison de fin vide", round)
		}
		for id, s := range st.IntrusCardStates {
			if s == IntrusCardUnplayed {
				t.Fatalf("round %d: %s non dévoilée", round, id)
			}
		}
	}
}

// T9 — the chronometer keeps running while the verdict is displayed (P9), and TIME = 0 means no chronometer.
func TestIntrus_ChronoContinuesDuringVerdict(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.Time = "100" }, "red")
	r.e.tickInterval = 5 * time.Millisecond
	r.start()
	if st := r.e.GetState(); st.Delay != 100 || st.CurrentTime != 100 {
		t.Fatalf("chrono: delay=%d t=%d", st.Delay, st.CurrentTime)
	}
	r.sel("i1")
	deadline := time.Now().Add(2 * time.Second)
	for r.e.GetState().CurrentTime >= 100 {
		if time.Now().After(deadline) {
			t.Fatal("le chrono doit continuer pendant REVEAL")
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestIntrus_TimeZeroOrInvalidMeansNoChrono(t *testing.T) {
	for _, tm := range []string{"0", "", "abc", "-5", "99999"} {
		r := newIntrusRig(t, func(q *Question) { q.Time = tm }, "red")
		r.e.tickInterval = time.Millisecond
		r.start()
		time.Sleep(30 * time.Millisecond)
		if st := r.e.GetState(); st.Phase != PhaseStarted || st.CurrentTime != 0 {
			t.Fatalf("TIME=%q: phase=%s t=%d, pas de chrono attendu", tm, st.Phase, st.CurrentTime)
		}
	}
}

// A4 (cycle 3): HIDDEN with a memorisation of 0 has no MEMORIZE phase; the grid is face down from the start.
func TestIntrus_HiddenMemorizeZero_StraightToGrid(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.IntrusDisplay = IntrusDisplayHidden; q.IntrusMemorizeDuration = 0; q.Time = "60" }, "red")
	r.start()
	if st := r.e.GetState(); st.IntrusSubPhase != IntrusSubPhaseGrid {
		t.Fatalf("subphase = %q, want GRID", st.IntrusSubPhase)
	}
	if st := r.e.GetState(); st.Delay != 60 || st.CurrentTime > 60 {
		t.Fatalf("chrono de manche attendu à 60 s dès le STARTED: delay=%d t=%d", st.Delay, st.CurrentTime)
	}
	r.e.tickInterval = 5 * time.Millisecond
	deadline := time.Now().Add(2 * time.Second)
	for r.e.GetState().CurrentTime >= 60 && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	if r.e.GetState().CurrentTime >= 60 {
		t.Fatal("le chrono global ne décompte pas")
	}
	if res := r.sel("i1"); res.Result != IntrusCardGood {
		t.Fatalf("a face-down grid must be playable at once: %+v", res)
	}
}

func TestValidateIntrusContent_MemorizeZeroAccepted(t *testing.T) {
	base := IntrusContent{Items: []IntrusItem{{ID: "a", Text: "a"}, {ID: "b", Text: "b"}, {ID: "c", Text: "c"}, {ID: "d", Text: "d"}}, Wrong: []string{"d"}, Display: IntrusDisplayHidden}
	for _, tc := range []struct {
		n  int
		ok bool
	}{{0, true}, {3, true}, {120, true}, {1, false}, {2, false}, {121, false}, {-1, false}} {
		c := base
		c.MemorizeDuration = tc.n
		if e := ValidateIntrusContent(c); (e == nil) != tc.ok {
			t.Errorf("memorize %d: ok=%v, got %v", tc.n, tc.ok, e)
		}
	}
}

// Rév. 8 (cycle 4) — plus d'étape « Continuer » : régression « deux sélections de suite sans pause ».
func TestIntrus_TwoSelectionsInARow_NoPauseBetween(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.IntrusMode = "CHACUN_SON_TOUR" }, "red", "blue")
	r.start()
	r.sel("i1")
	if r.hand() != "blue" || r.e.GetState().IntrusSubPhase != IntrusSubPhaseGrid {
		t.Fatalf("après le verdict la main a déjà passé et la grille reste ouverte: hand=%s sub=%s", r.hand(), r.e.GetState().IntrusSubPhase)
	}
	if res := r.sel("i2"); res.Team != "blue" || res.Result != IntrusCardGood {
		t.Fatalf("la 2e sélection suit aussitôt, pour blue: %+v", res)
	}
	if st := r.e.GetState(); st.IntrusLastResult.Seq != 2 || r.score("red") != 2 || r.score("blue") != 2 {
		t.Fatalf("seq=%d red=%d blue=%d", st.IntrusLastResult.Seq, r.score("red"), r.score("blue"))
	}
}

func TestIntrus_StaleSelection(t *testing.T) {
	r := newIntrusRig(t, nil, "red")
	r.start()
	_, err := r.e.IntrusSelect("i1", false, "", -1) // SEQ absent
	wantIntrusRef(t, err, IntrusRefStaleSelection)
	r.sel("i1")                                   // seq 0 → 1
	_, err = r.e.IntrusSelect("i2", false, "", 0) // the client still shows verdict 0
	wantIntrusRef(t, err, IntrusRefStaleSelection)
	if st := r.e.GetState(); st.IntrusCardStates["i2"] != IntrusCardUnplayed || st.IntrusLastResult.Seq != 1 {
		t.Fatal("une désignation refusée laisse l'état intact")
	}
	if _, err := r.e.IntrusSelect("i2", false, "", 1); err != nil {
		t.Fatalf("seq courant accepté: %v", err)
	}
}

// Rév. 8 (U1, flux habituel) : le moteur ne crédite rien et n'émet aucun SCORE_CHANGE ; le compteur de manche
// INTRUS_ROUND_POINTS monte seul, INTRUS_WINNERS propose la gagnante (plus grand compteur > 0).
func TestIntrus_NoCreditNoScoreChange_CounterAndProposedWinner(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.IntrusMode = "CHACUN_SON_TOUR"; q.IntrusWrongPenalty = -1 }, "red", "blue")
	r.start()
	seq0 := r.e.GetState().ScoreChange.Seq
	r.sel("i1")        // red +2
	r.sel("i4")        // blue −1
	r.sel("i2")        // red +2 → 4
	end := r.sel("i3") // blue +2 → 1, last good answer
	if !end.Ended || end.EndReason != IntrusEndAllGoodFound {
		t.Fatalf("fin: %+v", end)
	}
	st := r.e.GetState()
	if st.IntrusRoundPoints["red"] != 4 || st.IntrusRoundPoints["blue"] != 1 {
		t.Fatalf("compteurs: %v", st.IntrusRoundPoints)
	}
	if st.ScoreChange.Seq != seq0 || r.e.GetTeam("red").Score != 0 || r.e.GetTeam("blue").Score != 0 {
		t.Fatalf("aucun crédit, aucun SCORE_CHANGE: seq=%d red=%d blue=%d", st.ScoreChange.Seq, r.e.GetTeam("red").Score, r.e.GetTeam("blue").Score)
	}
	if !slices.Equal(st.IntrusWinners, []string{"red"}) {
		t.Fatalf("gagnante proposée: %v", st.IntrusWinners)
	}
}

func TestIntrus_CounterCanGoNegative_NoWinner(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.IntrusWrongPenalty = -3 }, "red")
	r.start()
	r.sel("i4")
	if r.score("red") != -3 {
		t.Fatalf("pénalité au compteur: %d", r.score("red"))
	}
	r.e.Stop()
	r.e.Reveal()
	if w := r.e.GetState().IntrusWinners; len(w) != 0 {
		t.Fatalf("aucun compteur > 0: pas de gagnante: %v", w)
	}
}

func TestIntrus_WinnersTieAndSolo(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.IntrusMode = "CHACUN_SON_TOUR" }, "red", "blue")
	r.start()
	r.sel("i1")
	r.sel("i2")
	r.e.Stop()
	r.e.Reveal()
	if w := r.e.GetState().IntrusWinners; !slices.Equal(w, []string{"red", "blue"}) {
		t.Fatalf("ex æquo: %v", w)
	}
	solo := newIntrusRig(t, nil, "red")
	solo.start()
	solo.sel("i1")
	solo.e.Stop()
	solo.e.Reveal()
	if w := solo.e.GetState().IntrusWinners; !slices.Equal(w, []string{"red"}) {
		t.Fatalf("SOLO: %v", w)
	}
}

func TestIntrus_RoundPointsFollowRenameAndPurge(t *testing.T) {
	r := newIntrusRig(t, func(q *Question) { q.IntrusMode = "TANT_QUE_JE_GAGNE" }, "red", "blue")
	if rp := r.e.GetState().IntrusRoundPoints; len(rp) != 2 || rp["red"] != 0 || rp["blue"] != 0 {
		t.Fatalf("compteurs à 0 dès INTRUS_SET_TEAMS: %v", rp)
	}
	r.start()
	r.sel("i1")
	r.e.RenameTeamState("red", "rouge")
	if rp := r.e.GetState().IntrusRoundPoints; rp["rouge"] != 2 || len(rp) != 2 {
		t.Fatalf("clé renommée: %v", rp)
	}
	r.e.PurgeTeamState("rouge")
	if rp := r.e.GetState().IntrusRoundPoints; len(rp) != 1 || rp["blue"] != 0 {
		t.Fatalf("entrée purgée: %v", rp)
	}
}
