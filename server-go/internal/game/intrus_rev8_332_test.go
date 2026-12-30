package game

import (
	"slices"
	"testing"
)

// #332 — contrat INTRUS rév. 8 finale : plus d'étape « Continuer » (verdict, compteur, série, élimination, fin et
// passage de main dans la même désignation), SEQ / STALE_SELECTION, compteur de manche INTRUS_ROUND_POINTS (rien n'est
// crédité au score par le moteur), gagnante(s) = plus grand compteur > 0. Fixture : i1 i2 i3 bonnes, i4 i5 intrus,
// POINTS = 2 (helpers de intrus_matrix_332_test.go).

func (s *spec) seq() int { return s.e.GetState().IntrusLastResult.Seq }

func (s *spec) selectWith(id string, byPlayer bool, team string, seq int) (IntrusSelectResult, error) {
	return s.e.IntrusSelect(id, byPlayer, team, seq)
}

func (s *spec) teamScore(team string) int { return s.e.GetTeam(team).Score }

// --- SEQ et STALE_SELECTION (§5.3) --------------------------------------------------------------------------------

func TestIntrusRev8_SeqStartsAtZeroAndGrowsByOnePerAcceptedDesignation(t *testing.T) {
	s := newSpec(t, tqjg, "red", "blue")
	if s.seq() != 0 {
		t.Fatalf("SEQ = %d au démarrage, attendu 0", s.seq())
	}
	s.pick("i1")
	s.pick("i4")
	s.pick("i2")
	if s.seq() != 3 {
		t.Fatalf("SEQ = %d après 3 désignations, attendu 3", s.seq())
	}
	// une désignation refusée ne consomme pas de SEQ
	_, err := s.selectWith("i1", false, "", s.seq()) // déjà jouée (blue : grille rouverte → i1 libre ; on prend i4)
	_ = err
	before := s.seq()
	if _, err := s.selectWith("zz", false, "", before); err == nil {
		t.Fatal("proposition inconnue refusée")
	}
	if s.seq() != before {
		t.Fatalf("un refus ne change pas SEQ : %d → %d", before, s.seq())
	}
	if lr := s.e.GetState().IntrusLastResult; lr.ID == "" || lr.Result == "" {
		t.Fatalf("LAST_RESULT doit décrire le dernier verdict : %+v", lr)
	}
}

func TestIntrusRev8_SeqResetAtReady(t *testing.T) {
	s := newSpec(t, nil, "red")
	s.pick("i1")
	s.e.Stop()
	s.e.Reveal()
	q := &Question{ID: "iq", Question: "Thème", Type: QuestionTypeIntrus, Points: "2", TypedContent: TypedContent{
		IntrusItems: []IntrusItem{{ID: "i1", Text: "A"}, {ID: "i2", Text: "B"}, {ID: "i3", Text: "C"}, {ID: "i4", Text: "D"}}, IntrusWrong: []string{"i4"}}}
	s.e.Ready("iq", q)
	if lr := s.e.GetState().IntrusLastResult; lr.Seq != 0 || lr.ID != "" {
		t.Fatalf("Ready remet LAST_RESULT à zéro : %+v", lr)
	}
}

func TestIntrusRev8_StaleSelectionRefused_StateUntouched(t *testing.T) {
	s := newSpec(t, nil, "red")
	cur := s.seq()
	for _, bad := range []int{cur + 1, cur + 5, -1, cur - 1} {
		if bad == cur {
			continue
		}
		_, err := s.selectWith("i1", false, "", bad)
		refusal(t, err, IntrusRefStaleSelection)
	}
	if st := s.e.GetState(); st.IntrusCardStates["i1"] != IntrusCardUnplayed || st.IntrusLastResult.Seq != cur {
		t.Fatalf("un refus laisse l'état intact : %+v", st.IntrusLastResult)
	}
	if _, err := s.selectWith("i1", false, "", cur); err != nil {
		t.Fatalf("le SEQ courant est accepté : %v", err)
	}
}

// La désignation d'une anim qui a vu l'état d'avant l'intrus de Rouge est refusée : la grille a changé de main.
func TestIntrusRev8_StaleAfterHandChangedWithoutAnyContinue(t *testing.T) {
	s := newSpec(t, reset, "red", "blue")
	seen := s.seq()
	s.pick("i4") // intrus de red : la main passe à blue et la grille est remise à zéro, dans la même action
	s.wantHand("blue")
	_, err := s.selectWith("i1", false, "", seen)
	refusal(t, err, IntrusRefStaleSelection)
	if _, err := s.selectWith("i1", false, "", s.seq()); err != nil {
		t.Fatalf("avec le SEQ à jour : %v", err)
	}
}

func TestIntrusRev8_TwoSelectionsInARowNeedNoStepBetween(t *testing.T) {
	s := newSpec(t, chacun, "red", "blue", "green")
	if r, err := s.selectWith("i1", true, "red", s.seq()); err != nil || r.NextTeam != "blue" {
		t.Fatalf("red : %+v %v (la main passe à blue dans la même action)", r, err)
	}
	if sp := s.e.GetState().IntrusSubPhase; sp != IntrusSubPhaseGrid {
		t.Fatalf("la sous-phase reste GRID, jamais d'attente : %s", sp)
	}
	if r, err := s.selectWith("i2", true, "blue", s.seq()); err != nil || r.NextTeam != "green" {
		t.Fatalf("blue peut désigner aussitôt : %+v %v", r, err)
	}
	// un double toucher de la même équipe avec le même SEQ : seul le premier s'applique
	seq := s.seq()
	if _, err := s.selectWith("i4", true, "green", seq); err != nil {
		t.Fatal(err)
	}
	_, err := s.selectWith("i3", true, "green", seq)
	refusal(t, err, IntrusRefStaleSelection)
}

// Ordre des refus (§5.3) : NOT_STARTED, WRONG_SUBPHASE, STALE_SELECTION, ITEM_NOT_FOUND, TEAM_ELIMINATED, NOT_YOUR_TURN, ITEM_ALREADY_PLAYED.
func TestIntrusRev8_RefusalOrder(t *testing.T) {
	s := newSpec(t, both(chacun, sudden), "red", "blue", "green")
	s.pick("i4") // red éliminée ; la main est à blue
	cur := s.seq()
	// obsolète prime sur proposition inconnue, équipe éliminée et hors tour
	_, err := s.selectWith("zz", true, "red", cur+1)
	refusal(t, err, IntrusRefStaleSelection)
	// proposition inconnue prime sur éliminée / hors tour
	_, err = s.selectWith("zz", true, "red", cur)
	refusal(t, err, IntrusRefItemNotFound)
	// équipe éliminée testée AVANT « pas votre tour » (red éliminée n'a pas la main)
	_, err = s.selectWith("i1", true, "red", cur)
	refusal(t, err, IntrusRefTeamEliminated)
	// hors tour (green n'a pas la main) prime sur « déjà jouée »
	_, err = s.selectWith("i4", true, "green", cur)
	refusal(t, err, IntrusRefNotYourTurn)
	// la main à blue : i4 déjà jouée
	_, err = s.selectWith("i4", true, "blue", cur)
	refusal(t, err, IntrusRefItemPlayed)
}

// --- Compteur de manche INTRUS_ROUND_POINTS (§4, §6.2) ---------------------------------------------------------------

func TestIntrusRev8_RoundPointsZeroForEveryParticipatingTeamFromTheStart(t *testing.T) {
	s := newSpec(t, nil, "red", "blue", "green")
	rp := s.e.GetState().IntrusRoundPoints
	if rp == nil || len(rp) != 3 || rp["red"] != 0 || rp["blue"] != 0 || rp["green"] != 0 {
		t.Fatalf("toutes les équipes participantes à 0 : %v", rp)
	}
}

func TestIntrusRev8_RoundPointsFollowDesignationsAndNeverTouchTheScore(t *testing.T) {
	s := newSpec(t, func(q *Question) { chacun(q); q.IntrusWrongPenalty = -5 }, "red", "blue")
	s.pick("i1") // red +2
	s.pick("i4") // blue −5 (le compteur peut descendre sous 0)
	s.pick("i2") // red +2
	rp := s.e.GetState().IntrusRoundPoints
	if rp["red"] != 4 || rp["blue"] != -5 {
		t.Fatalf("compteurs = %v, attendu red 4, blue −5", rp)
	}
	if s.teamScore("red") != 0 || s.teamScore("blue") != 0 {
		t.Fatalf("le moteur ne crédite jamais le score : red=%d blue=%d", s.teamScore("red"), s.teamScore("blue"))
	}
	if lr := s.e.GetState().IntrusLastResult; lr.Points != 2 || lr.Team != "red" {
		t.Fatalf("LAST_RESULT.POINTS = points ajoutés au compteur : %+v", lr)
	}
}

func TestIntrusRev8_RoundPointsWithResetEqualMax(t *testing.T) {
	s := newSpec(t, reset, "red", "blue")
	s.pick("i1")
	s.pick("i2") // série 4
	if s.e.GetState().IntrusRoundPoints["red"] != 4 {
		t.Fatalf("compteur = MAX = 4, got %v", s.e.GetState().IntrusRoundPoints)
	}
	s.pick("i4") // série perdue : le compteur garde le MAX
	if rp := s.e.GetState().IntrusRoundPoints; rp["red"] != 4 || rp["blue"] != 0 {
		t.Fatalf("une erreur ne retire rien : %v", rp)
	}
	s.pick("i1") // blue : série 2 < 4, MAX 2
	if rp := s.e.GetState().IntrusRoundPoints; rp["blue"] != 2 {
		t.Fatalf("blue = 2 : %v", rp)
	}
	if s.teamScore("red") != 0 || s.teamScore("blue") != 0 {
		t.Fatal("aucun crédit automatique, même avec la RAZ")
	}
}

func TestIntrusRev8_RoundPointsResetByReady(t *testing.T) {
	s := newSpec(t, nil, "red")
	s.pick("i1")
	s.e.Stop()
	s.e.Reveal()
	q := &Question{ID: "iq", Question: "T", Type: QuestionTypeIntrus, Points: "2", TypedContent: TypedContent{
		IntrusItems: []IntrusItem{{ID: "i1", Text: "A"}, {ID: "i2", Text: "B"}, {ID: "i3", Text: "C"}, {ID: "i4", Text: "D"}}, IntrusWrong: []string{"i4"}}}
	s.e.Ready("iq", q)
	if rp := s.e.GetState().IntrusRoundPoints; rp == nil || len(rp) != 0 {
		t.Fatalf("Ready vide le compteur ({} jamais nil) : %v", rp)
	}
}

// --- Fin de manche dans la désignation et gagnante(s) proposée(s) (§5.4, §6.3, §6.4) --------------------------------

func TestIntrusRev8_EndOfRoundInTheDesignation_NoStepAfter_WinnerProposedNotCredited(t *testing.T) {
	s := newSpec(t, nil, "red")
	s.pick("i1")
	s.pick("i2")
	r := s.pick("i3") // dernière bonne : fin dans la même action
	if !r.Ended || r.EndReason != IntrusEndAllGoodFound || r.Phase != PhaseRevealed {
		t.Fatalf("fin immédiate : %+v", r)
	}
	st := s.e.GetState()
	if st.Phase != PhaseRevealed || st.IntrusEndReason != IntrusEndAllGoodFound {
		t.Fatalf("phase=%s reason=%s", st.Phase, st.IntrusEndReason)
	}
	if !slices.Equal(st.IntrusWinners, []string{"red"}) || !slices.Equal(r.Winners, []string{"red"}) {
		t.Fatalf("gagnante proposée = red (compteur 6 > 0) : %v / %v", st.IntrusWinners, r.Winners)
	}
	if s.teamScore("red") != 0 {
		t.Fatalf("rien n'est crédité tant que l'animateur n'a pas confirmé : %d", s.teamScore("red"))
	}
}

func TestIntrusRev8_WinnersAreHighestPositiveCounter(t *testing.T) {
	t.Run("ex æquo", func(t *testing.T) {
		s := newSpec(t, chacun, "red", "blue")
		s.pick("i1")
		s.pick("i2")
		s.e.Stop()
		s.e.Reveal()
		if w := s.e.GetState().IntrusWinners; !slices.Equal(w, []string{"red", "blue"}) {
			t.Fatalf("égalité à 2 : les deux sont proposées, got %v", w)
		}
	})
	t.Run("plus grand compteur seul", func(t *testing.T) {
		s := newSpec(t, tqjg, "red", "blue")
		s.pick("i4")
		s.pick("i1")
		s.e.Stop()
		s.e.Reveal()
		if w := s.e.GetState().IntrusWinners; !slices.Equal(w, []string{"blue"}) {
			t.Fatalf("blue (2) devant red (0) : %v", w)
		}
	})
	t.Run("aucun compteur positif : aucune proposition", func(t *testing.T) {
		s := newSpec(t, func(q *Question) { chacun(q); q.IntrusWrongPenalty = -3 }, "red", "blue")
		s.pick("i4")
		s.pick("i5")
		s.e.Stop()
		s.e.Reveal()
		if w := s.e.GetState().IntrusWinners; len(w) != 0 {
			t.Fatalf("compteurs −3 et −3 : aucune gagnante, got %v", w)
		}
	})
	t.Run("sans désignation", func(t *testing.T) {
		s := newSpec(t, nil, "red")
		s.e.Stop()
		s.e.Reveal()
		if w := s.e.GetState().IntrusWinners; w == nil || len(w) != 0 {
			t.Fatalf("[] jamais nil : %v", w)
		}
	})
}

func TestIntrusRev8_EndTeamCompletedProposesWinnerAtOnce(t *testing.T) {
	s := newSpec(t, reset, "red", "blue")
	s.pick("i4")
	s.pick("i1")
	s.pick("i2")
	r := s.pick("i3")
	if !r.Ended || r.EndReason != IntrusEndTeamCompleted {
		t.Fatalf("%+v", r)
	}
	if w := s.e.GetState().IntrusWinners; !slices.Equal(w, []string{"blue"}) {
		t.Fatalf("blue (MAX 6) : %v", w)
	}
	if s.teamScore("blue") != 0 {
		t.Fatal("aucun crédit automatique")
	}
}

func TestIntrusRev8_NoSubPhaseRevealNorSelectedField(t *testing.T) {
	s := newSpec(t, nil, "red")
	s.pick("i1")
	if sp := s.e.GetState().IntrusSubPhase; sp != IntrusSubPhaseGrid {
		t.Fatalf("sous-phase %q après un verdict, attendu GRID (REVEAL supprimée)", sp)
	}
}
