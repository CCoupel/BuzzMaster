package game

import (
	"encoding/json"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// #332 — scénarios du contrat INTRUS (contracts/intrus.md §5, §6) écrits depuis le contrat, avec leurs chiffres :
// matrice modes × options, séries / MAX / crédit de la différence, refus ciblés, concurrence, remises à zéro.
// Fixture : i1 i2 i3 bonnes, i4 i5 intrus, POINTS = 2, équipes red / blue / green.

type spec struct {
	t *testing.T
	e *Engine
}

func newSpec(t *testing.T, mutate func(q *Question), teams ...string) *spec {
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
	q := &Question{ID: "iq", Question: "Thème", Type: QuestionTypeIntrus, Points: "2", Time: "0", TypedContent: TypedContent{
		IntrusItems: []IntrusItem{{ID: "i1", Text: "A"}, {ID: "i2", Text: "B"}, {ID: "i3", Text: "C"}, {ID: "i4", Text: "D"}, {ID: "i5", Text: "E"}},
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
	s := &spec{t: t, e: e}
	e.StartImmediate(0)
	return s
}

func (s *spec) pick(id string) IntrusSelectResult {
	s.t.Helper()
	r, err := s.e.IntrusSelect(id, false, "", s.e.GetState().IntrusLastResult.Seq)
	if err != nil {
		s.t.Fatalf("select %s: %v", id, err)
	}
	return r
}

// intrusStep is what « Continuer » used to report. Rév. 8 (cycle 4): there is no Continue anymore — the pass of the
// hand and the end of the round happen in the designation itself — so next() only reads the resulting state.
type IntrusContinueResult struct {
	Ended       bool
	EndReason   string
	TeamChanged bool
	Team        string
}

func (s *spec) next() IntrusContinueResult {
	s.t.Helper()
	st := s.e.GetState()
	return IntrusContinueResult{Ended: st.Phase == PhaseRevealed, EndReason: st.IntrusEndReason, Team: st.IntrusCurrentTeam}
}
func (s *spec) hand() string       { return s.e.GetState().IntrusCurrentTeam }
// score is the round counter INTRUS_ROUND_POINTS (rév. 8): the engine credits nothing to the team score.
func (s *spec) score(t string) int { return s.e.GetState().IntrusRoundPoints[t] }
func (s *spec) wantHand(want string) {
	s.t.Helper()
	if got := s.hand(); got != want {
		s.t.Fatalf("la main est à %q, attendu %q", got, want)
	}
}
func refusal(t *testing.T, err error, want string) {
	t.Helper()
	ie, ok := err.(*IntrusError)
	if !ok || ie.Reason != want {
		t.Fatalf("refus attendu %s, obtenu %v", want, err)
	}
}

func tqjg(q *Question)   { q.IntrusMode = "TANT_QUE_JE_GAGNE" }
func chacun(q *Question) { q.IntrusMode = "CHACUN_SON_TOUR" }
func sudden(q *Question) { q.IntrusSuddenDeath = true }
func reset(q *Question)  { q.IntrusMode = "TANT_QUE_JE_GAGNE"; q.IntrusReset = true }
func both(fs ...func(*Question)) func(*Question) {
	return func(q *Question) {
		for _, f := range fs {
			f(q)
		}
	}
}

// --- Matrice sans RAZ : passage de main (§6.1) ---------------------------------------------------------------

func TestIntrusSpec_HandPassingMatrix(t *testing.T) {
	type step struct {
		pick string
		hand string // main après « Continuer »
	}
	cases := []struct {
		name  string
		mut   func(*Question)
		teams []string
		steps []step
	}{
		{"SOLO garde la main après bonne et intrus", nil, []string{"red"}, []step{{"i1", "red"}, {"i4", "red"}}},
		{"Chacun son tour : suivante après bonne comme après intrus, avec retour au début", chacun, []string{"red", "blue", "green"},
			[]step{{"i1", "blue"}, {"i4", "green"}, {"i2", "red"}}},
		{"Tant que je gagne : garde sur bonne, passe sur intrus", tqjg, []string{"red", "blue"},
			[]step{{"i1", "red"}, {"i4", "blue"}, {"i2", "blue"}}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			s := newSpec(t, tc.mut, tc.teams...)
			s.wantHand(tc.teams[0])
			for i, st := range tc.steps {
				s.pick(st.pick)
				c := s.next()
				if c.Ended {
					t.Fatalf("étape %d: fin inattendue %s", i, c.EndReason)
				}
				s.wantHand(st.hand)
			}
		})
	}
}

// --- Mort subite (§6.5) ----------------------------------------------------------------------------------------

func TestIntrusSpec_SuddenDeathChacunSkipsEliminated(t *testing.T) {
	threeWrong := func(q *Question) {
		q.IntrusItems = append(q.IntrusItems, IntrusItem{ID: "i6", Text: "F"})
		q.IntrusWrong = append(q.IntrusWrong, "i6")
	}
	s := newSpec(t, both(chacun, sudden, threeWrong), "red", "blue", "green")
	s.pick("i1")
	s.next() // → blue
	if r := s.pick("i4"); !r.Eliminated {
		t.Fatal("blue éliminée au verdict")
	}
	s.next()
	s.wantHand("green") // à partir de la position de l'éliminée
	s.pick("i2")
	s.next()
	s.wantHand("red") // blue (éliminée) est sautée
	s.pick("i5")      // red éliminée
	if c := s.next(); c.Ended {
		t.Fatalf("green reste active : la manche continue (%+v)", c)
	}
	s.wantHand("green")
	if st := s.e.GetState(); !slices.Equal(st.IntrusEliminated, []string{"blue", "red"}) {
		t.Fatalf("éliminées = %v", st.IntrusEliminated)
	}
	// green seule : elle continue seule (P4) jusqu'à une autre condition de fin ; ici, elle se trompe à son tour.
	if r := s.pick("i6"); !r.Eliminated {
		t.Fatal("green éliminée")
	}
	if c := s.next(); !c.Ended || c.EndReason != IntrusEndAllEliminated {
		t.Fatalf("plus aucune équipe active → ALL_ELIMINATED (prioritaire sur ALL_WRONG_FOUND) : %+v", c)
	}
}

func TestIntrusSpec_SuddenDeathTqjgLastTeamEndsAllEliminated(t *testing.T) {
	s := newSpec(t, both(tqjg, sudden), "red", "blue")
	s.pick("i4") // red éliminée, la main passe à blue
	s.next()
	s.wantHand("blue")
	s.pick("i1")
	s.next()
	s.wantHand("blue") // bonne réponse : garde la main
	s.pick("i5")       // blue éliminée aussi
	c := s.next()
	if !c.Ended || c.EndReason != IntrusEndAllEliminated {
		t.Fatalf("plus aucune équipe active → ALL_ELIMINATED, obtenu %+v", c)
	}
	if st := s.e.GetState(); st.Phase != PhaseRevealed || st.IntrusEndReason != IntrusEndAllEliminated {
		t.Fatalf("phase=%s reason=%s", st.Phase, st.IntrusEndReason)
	}
}

// --- Fins sans RAZ (§6.3) --------------------------------------------------------------------------------------

func TestIntrusSpec_EndsWithoutReset(t *testing.T) {
	t.Run("plus d'intrus à trouver", func(t *testing.T) {
		s := newSpec(t, nil, "red")
		s.pick("i4")
		if s.next().Ended {
			t.Fatal("un intrus restant : pas de fin")
		}
		s.pick("i5")
		if c := s.next(); !c.Ended || c.EndReason != IntrusEndAllWrongFound {
			t.Fatalf("ALL_WRONG_FOUND attendu : %+v", c)
		}
	})
	t.Run("toutes les bonnes avant les intrus", func(t *testing.T) {
		s := newSpec(t, nil, "red")
		s.pick("i1")
		s.next()
		s.pick("i2")
		s.next()
		s.pick("i3")
		if c := s.next(); !c.Ended || c.EndReason != IntrusEndAllGoodFound {
			t.Fatalf("ALL_GOOD_FOUND attendu : %+v", c)
		}
	})
}

// --- Points et pénalité (§6.2) ---------------------------------------------------------------------------------

func TestIntrusSpec_PointsAndPenalty(t *testing.T) {
	s := newSpec(t, func(q *Question) { q.IntrusWrongPenalty = -5 }, "red")
	s.pick("i4") // pénalité −5 : le score devient négatif
	if got := s.score("red"); got != -5 {
		t.Fatalf("score = %d, attendu -5 (négatif permis)", got)
	}
	if lr := s.e.GetState().IntrusLastResult; lr.Points != -5 || lr.Result != IntrusCardWrong || lr.ID != "i4" || lr.Team != "red" {
		t.Fatalf("LAST_RESULT = %+v", lr)
	}
	s.next()
	s.pick("i1")
	if got := s.score("red"); got != -3 {
		t.Fatalf("score = %d, attendu -3", got)
	}
	// POINTS illisible : 1 point par bonne réponse
	s2 := newSpec(t, func(q *Question) { q.Points = "n'importe quoi" }, "red")
	if r := s2.pick("i1"); r.Points != 1 {
		t.Fatalf("POINTS illisible → 1, obtenu %d", r.Points)
	}
}

// --- RAZ : série, MAX, différence, grille remise en jeu (§6.4) ------------------------------------------------

func TestIntrusSpec_ResetCreditsMaxDifference(t *testing.T) {
	s := newSpec(t, func(q *Question) { reset(q); q.IntrusWrongPenalty = -5 }, "red", "blue")
	s.pick("i1")
	s.runResetCreditScenario()
}

// runResetCreditScenario déroule le scénario chiffré de crédit de la différence de MAX (§6.4).
func (s *spec) runResetCreditScenario() {
	// red : i1 (+2, MAX 2)
	if got := s.score("red"); got != 2 {
		s.t.Fatalf("après i1 : %d", got)
	}
	s.next()
	s.pick("i4") // intrus : série perdue, AUCUNE pénalité malgré −5 (P12), la main passe
	if got := s.score("red"); got != 2 {
		s.t.Fatalf("pas de pénalité avec la RAZ : %d", got)
	}
	st := s.e.GetState()
	if !st.IntrusLastResult.SeriesLost || st.IntrusLastResult.Points != 0 {
		s.t.Fatalf("LAST_RESULT = %+v", st.IntrusLastResult)
	}
	if ser := st.IntrusTeamSeries["red"]; ser.Good != 0 || ser.Points != 0 || ser.Max != 2 {
		s.t.Fatalf("série de red = %+v (série à 0, MAX 2 conservé)", ser)
	}
	s.next()
	s.wantHand("blue")
	// toute la grille est remise en jeu, trouvailles comprises
	st = s.e.GetState()
	for id, v := range st.IntrusCardStates {
		if v != IntrusCardUnplayed {
			s.t.Fatalf("%s = %s, attendu UNPLAYED après le changement d'équipe", id, v)
		}
	}
	if len(st.IntrusCardTeams) != 0 {
		s.t.Fatalf("CARD_TEAMS non vidé : %v", st.IntrusCardTeams)
	}
	// blue rejoue i1 (déjà trouvée par red avant la RAZ) : points regagnés
	s.pick("i1")
	s.next()
	s.pick("i2")
	if got := s.score("blue"); got != 4 {
		s.t.Fatalf("blue = %d, attendu 4 (MAX 4)", got)
	}
	s.next()
	s.pick("i5")
	s.next() // → red, grille rouverte
	s.wantHand("red")
	s.pick("i1") // série 2 pts : pas au-dessus du MAX 2 → aucun crédit
	if got := s.score("red"); got != 2 {
		s.t.Fatalf("red = %d, la série n'égale que son MAX : aucun crédit", got)
	}
	s.next()
	s.pick("i2") // série 4 > MAX 2 → crédit de la différence (+2)
	if got := s.score("red"); got != 4 {
		s.t.Fatalf("red = %d, attendu 4 (crédit de la différence)", got)
	}
	if ser := s.e.GetState().IntrusTeamSeries["red"]; ser.Good != 2 || ser.Points != 4 || ser.Max != 4 {
		s.t.Fatalf("série de red = %+v", ser)
	}
}

func TestIntrusSpec_ResetTeamCompletedEndsAtOnceWithoutContinue(t *testing.T) {
	s := newSpec(t, reset, "red", "blue")
	s.pick("i4") // red perd la main
	s.next()
	s.pick("i1")
	s.next()
	s.pick("i2")
	s.next()
	r := s.pick("i3") // toutes les bonnes dans la série
	if !r.Ended || r.EndReason != IntrusEndTeamCompleted || r.Phase != PhaseRevealed {
		t.Fatalf("fin immédiate à la désignation : %+v", r)
	}
	st := s.e.GetState()
	if st.Phase != PhaseRevealed || st.IntrusEndReason != IntrusEndTeamCompleted || !slices.Equal(st.IntrusWinners, []string{"blue"}) {
		t.Fatalf("phase=%s reason=%s winners=%v", st.Phase, st.IntrusEndReason, st.IntrusWinners)
	}
	if got := s.score("blue"); got != 6 {
		t.Fatalf("blue = %d, attendu 6 (3 × 2, pas de bonus)", got)
	}
	if got := s.score("red"); got != 0 {
		t.Fatalf("red = %d", got)
	}
}

func TestIntrusSpec_ResetWinnersAreLargestMaxOrNobody(t *testing.T) {
	s := newSpec(t, reset, "red", "blue")
	s.pick("i1")
	s.next()
	s.pick("i2") // red MAX 4
	s.next()
	s.pick("i4")
	s.next()
	s.pick("i1") // blue MAX 2
	s.next()
	s.e.Stop()
	s.e.Reveal()
	if w := s.e.GetState().IntrusWinners; !slices.Equal(w, []string{"red"}) {
		t.Fatalf("gagnante = plus grand MAX : %v", w)
	}
	none := newSpec(t, reset, "red", "blue")
	none.pick("i4")
	none.next()
	none.pick("i5")
	none.next()
	none.e.Stop()
	none.e.Reveal()
	if w := none.e.GetState().IntrusWinners; len(w) != 0 {
		t.Fatalf("MAX nuls pour tous : aucune gagnante, obtenu %v", w)
	}
}

func TestIntrusSpec_ResetNeverEndsOnAllWrongFound(t *testing.T) {
	s := newSpec(t, reset, "red", "blue")
	s.pick("i4")
	s.next()
	s.pick("i5")
	c := s.next()
	if c.Ended {
		t.Fatalf("avec la RAZ, « plus d'intrus » ne termine pas la manche : %+v", c)
	}
}

func TestIntrusSpec_ResetOnlyHonouredWithTantQueJeGagne(t *testing.T) {
	// un fichier édité à la main avec INTRUS_RESET en mode SOLO ne déclenche pas la règle série / MAX
	s := newSpec(t, func(q *Question) { q.IntrusReset = true; q.IntrusWrongPenalty = -1 }, "red")
	s.pick("i4")
	if got := s.score("red"); got != -1 && got != 0 {
		t.Fatalf("score inattendu %d", got)
	}
	if len(s.e.GetState().IntrusTeamSeries) != 0 {
		t.Fatal("pas de séries sans RAZ effective")
	}
}

// --- Refus ciblés (§5.3) ---------------------------------------------------------------------------------------

func TestIntrusSpec_Refusals(t *testing.T) {
	s := newSpec(t, both(chacun, sudden), "red", "blue", "green")
	_, err := s.e.IntrusSelect("i1", true, "blue", s.e.GetState().IntrusLastResult.Seq)
	refusal(t, err, IntrusRefNotYourTurn)
	_, err = s.e.IntrusSelect("i1", true, "", s.e.GetState().IntrusLastResult.Seq)
	refusal(t, err, IntrusRefNotYourTurn) // joueur non lié
	_, err = s.e.IntrusSelect("zz", true, "red", s.e.GetState().IntrusLastResult.Seq)
	refusal(t, err, IntrusRefItemNotFound)
	if r, err := s.e.IntrusSelect("i4", true, "red", s.e.GetState().IntrusLastResult.Seq); err != nil || !r.Eliminated {
		t.Fatalf("red désigne un intrus : %+v %v", r, err)
	}
	s.wantHand("blue") // rév. 8: la main est passée dans la même action que le verdict
	_, err = s.e.IntrusSelect("i4", true, "blue", s.e.GetState().IntrusLastResult.Seq)
	refusal(t, err, IntrusRefItemPlayed)
	_, err = s.e.IntrusSelect("i1", true, "red", s.e.GetState().IntrusLastResult.Seq)
	refusal(t, err, IntrusRefTeamEliminated)
	if st := s.e.GetState(); st.IntrusCardStates["i1"] != IntrusCardUnplayed {
		t.Fatal("un refus laisse l'état intact")
	}
}

func TestIntrusSpec_NotStartedOutsideStartedAndWhilePaused(t *testing.T) {
	s := newSpec(t, nil, "red")
	s.e.Pause()
	_, err := s.e.IntrusSelect("i1", false, "", s.e.GetState().IntrusLastResult.Seq)
	refusal(t, err, IntrusRefNotStarted)
	s.e.Continue()
	s.pick("i1")
	s.e.Stop()
	_, err = s.e.IntrusSelect("i2", false, "", s.e.GetState().IntrusLastResult.Seq)
	refusal(t, err, IntrusRefNotStarted)
}

func TestIntrusSpec_SetTeamsOnlyInPrepareReadyOnIntrusQuestion(t *testing.T) {
	s := newSpec(t, nil, "red")
	if err := s.e.SetIntrusParticipatingTeams([]string{"blue"}); err == nil {
		t.Fatal("refusé une fois la manche lancée")
	}
	e := NewEngine()
	e.SetTeams(map[string]*Team{"red": {Name: "red"}})
	e.Ready("q", &Question{ID: "q", Type: QuestionTypeSpeedy, Points: "1"})
	if err := e.SetIntrusParticipatingTeams([]string{"red"}); err == nil {
		t.Fatal("refusé pour une question qui n'est pas INTRUS")
	}
}

// --- Concurrence : deux désignations simultanées (§5.3) ------------------------------------------------------

func TestIntrusSpec_SimultaneousDesignationsFirstWins(t *testing.T) {
	for round := 0; round < 30; round++ {
		s := newSpec(t, nil, "red")
		var wg sync.WaitGroup
		var ok, refused int32
		var reasons sync.Map
		seq := s.e.GetState().IntrusLastResult.Seq // all the clients display the same verdict number
		for _, id := range []string{"i1", "i2", "i3", "i4"} {
			wg.Add(1)
			go func(id string) {
				defer wg.Done()
				if _, err := s.e.IntrusSelect(id, false, "", seq); err != nil {
					atomic.AddInt32(&refused, 1)
					reasons.Store(err.(*IntrusError).Reason, true)
				} else {
					atomic.AddInt32(&ok, 1)
				}
			}(id)
		}
		wg.Wait()
		if ok != 1 || refused != 3 {
			t.Fatalf("une seule désignation l'emporte : ok=%d refusées=%d", ok, refused)
		}
		reasons.Range(func(k, _ any) bool {
			if k != IntrusRefStaleSelection {
				t.Fatalf("les suivantes reçoivent STALE_SELECTION (rév. 8), obtenu %v", k)
			}
			return true
		})
		s.e.Stop()
	}
}

// --- Remises à zéro et sérialisation (§4) ----------------------------------------------------------------------

func TestIntrusSpec_StateFieldsAlwaysSerializedNeverOmitted(t *testing.T) {
	s := newSpec(t, nil, "red")
	for _, label := range []string{"en manche", "après InitGame"} {
		if label == "après InitGame" {
			s.e.Stop()
			s.e.InitGame()
		}
		raw, err := json.Marshal(s.e.GetState())
		if err != nil {
			t.Fatal(err)
		}
		var m map[string]json.RawMessage
		json.Unmarshal(raw, &m)
		for _, f := range []string{"INTRUS_SUBPHASE", "INTRUS_ORDER", "INTRUS_CARD_STATES", "INTRUS_CARD_TEAMS", "INTRUS_CURRENT_TEAM",
			"INTRUS_CURRENT_TEAM_COLOR", "INTRUS_PARTICIPATING_TEAMS", "INTRUS_ELIMINATED_TEAMS", "INTRUS_LAST_RESULT", "INTRUS_COUNTS",
			"INTRUS_TEAM_SERIES", "INTRUS_WINNERS", "INTRUS_END_REASON"} {
			v, ok := m[f]
			if !ok {
				t.Errorf("%s : champ absent (%s), jamais omitempty sur GameState", f, label)
			}
			if string(v) == "null" {
				t.Errorf("%s = null (%s), jamais nil", f, label)
			}
		}
	}
	st := s.e.GetState()
	if st.IntrusSubPhase != "" || len(st.IntrusParticipating) != 0 || st.IntrusEndReason != "" {
		t.Fatalf("InitGame remet tout à vide : %+v", st)
	}
}

func TestIntrusSpec_StartShufflesOrderAndCountsTotals(t *testing.T) {
	seen := map[string]bool{}
	for i := 0; i < 12; i++ {
		s := newSpec(t, nil, "red")
		st := s.e.GetState()
		if len(st.IntrusOrder) != 5 {
			t.Fatalf("ORDER = %v", st.IntrusOrder)
		}
		sorted := slices.Clone(st.IntrusOrder)
		slices.Sort(sorted)
		if !slices.Equal(sorted, []string{"i1", "i2", "i3", "i4", "i5"}) {
			t.Fatalf("ORDER n'est pas une permutation des ID : %v", st.IntrusOrder)
		}
		seen[strings.Join(st.IntrusOrder, ",")] = true
		if c := st.IntrusCounts; c.GoodTotal != 3 || c.WrongTotal != 2 || c.GoodFound != 0 || c.WrongFound != 0 {
			t.Fatalf("COUNTS = %+v (totaux X et Y publics)", c)
		}
		for _, v := range st.IntrusCardStates {
			if v != IntrusCardUnplayed {
				t.Fatalf("toutes UNPLAYED au départ : %v", st.IntrusCardStates)
			}
		}
		if st.IntrusSubPhase != IntrusSubPhaseGrid {
			t.Fatalf("VISIBLE démarre en GRID : %s", st.IntrusSubPhase)
		}
	}
	if len(seen) < 2 {
		t.Fatal("l'ordre doit être mélangé à chaque START")
	}
}

func TestIntrusSpec_CountersOnlyCountRevealedVerdicts(t *testing.T) {
	s := newSpec(t, nil, "red")
	s.pick("i1")
	s.next()
	s.pick("i4")
	c := s.e.GetState().IntrusCounts
	if c.GoodFound != 1 || c.WrongFound != 1 {
		t.Fatalf("COUNTS = %+v", c)
	}
	if got := s.e.GetState().IntrusCardStates["i2"]; got != IntrusCardUnplayed {
		t.Fatalf("le verdict d'une proposition non désignée n'est jamais publié : %s", got)
	}
}

func TestIntrusSpec_RenameAndPurgeTeam(t *testing.T) {
	s := newSpec(t, reset, "red", "blue")
	s.pick("i1")
	s.e.RenameTeamState("red", "rouge")
	st := s.e.GetState()
	if !slices.Equal(st.IntrusParticipating, []string{"rouge", "blue"}) || st.IntrusCurrentTeam != "rouge" ||
		st.IntrusCardTeams["i1"] != "rouge" || st.IntrusLastResult.Team != "rouge" {
		t.Fatalf("renommage non reporté : %+v", st)
	}
	if _, ok := st.IntrusTeamSeries["rouge"]; !ok {
		t.Fatalf("série non reportée : %v", st.IntrusTeamSeries)
	}
	s.e.PurgeTeamState("rouge")
	st = s.e.GetState()
	if slices.Contains(st.IntrusParticipating, "rouge") || st.IntrusCurrentTeam == "rouge" {
		t.Fatalf("purge incomplète : %+v", st)
	}
	if _, ok := st.IntrusTeamSeries["rouge"]; ok {
		t.Fatalf("série non purgée")
	}
}

func TestIntrusSpec_ConformityFollowsMode(t *testing.T) {
	cases := []struct {
		mut   func(*Question)
		teams []string
		want  GamePhase
	}{
		{nil, []string{"red"}, PhaseReady},
		{nil, []string{"red", "blue"}, PhasePrepare},
		{chacun, []string{"red"}, PhasePrepare},
		{chacun, []string{"red", "blue"}, PhaseReady},
		{tqjg, []string{"red", "blue", "green"}, PhaseReady},
	}
	for i, tc := range cases {
		e := NewEngine()
		td := map[string]*Team{}
		bd := map[string]*Bumper{}
		for _, n := range []string{"red", "blue", "green"} {
			td[n] = &Team{Name: n, Ready: true}
			bd["b-"+n] = &Bumper{Name: n, Team: n, Connected: true, Ready: true}
		}
		e.SetTeams(td)
		e.SetBumpers(bd)
		q := &Question{ID: "q", Type: QuestionTypeIntrus, Points: "1", TypedContent: TypedContent{
			IntrusItems: []IntrusItem{{ID: "a", Text: "a"}, {ID: "b", Text: "b"}, {ID: "c", Text: "c"}, {ID: "d", Text: "d"}}, IntrusWrong: []string{"d"}}}
		if tc.mut != nil {
			tc.mut(q)
		}
		e.Ready("q", q)
		for id := range bd {
			e.SetBumperReady(id)
		}
		if err := e.SetIntrusParticipatingTeams(tc.teams); err != nil {
			t.Fatal(err)
		}
		if got := e.GetPhase(); got != tc.want {
			t.Errorf("cas %d : phase %s, attendu %s", i, got, tc.want)
		}
		e.Stop()
	}
}
