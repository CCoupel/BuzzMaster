package game

import (
	"encoding/json"
	"slices"
	"testing"
)

// #332 (contracts/intrus.md §6) — renommage et purge d'équipe : les champs INTRUS indexés par équipe suivent.
// Matrice : équipe en main, éliminée, séries (RAZ), cards désignées par équipe, gagnantes, dernier verdict.

func TestIntrusRename332_HandTeam_FollowsEverywhere_AndPlayContinues(t *testing.T) {
	s := newSpec(t, tqjg, "red", "blue", "green") // rév. 8: en Tant que je gagne, red garde la main après une bonne réponse
	s.pick("i1")                                  // red désigne i1 (carte jouée par red, dernier verdict)
	s.e.RenameTeamState("red", "rouge")
	st := s.e.GetState()
	if st.IntrusCurrentTeam != "rouge" || !slices.Equal(st.IntrusParticipating, []string{"rouge", "blue", "green"}) {
		t.Fatalf("main / participantes : %q %v", st.IntrusCurrentTeam, st.IntrusParticipating)
	}
	if st.IntrusCardTeams["i1"] != "rouge" || st.IntrusLastResult.Team != "rouge" {
		t.Fatalf("card et dernier verdict : %v %+v", st.IntrusCardTeams, st.IntrusLastResult)
	}
	if len(st.IntrusCurrentTeamColor) != 3 {
		t.Fatalf("la couleur de la main reste renseignée : %v", st.IntrusCurrentTeamColor)
	}
	// la manche continue sous le nouveau nom : « rouge » garde la main après sa bonne réponse, puis la rotation
	// reprend après « rouge » à son intrus (rév. 8 : tout dans la désignation)
	s.wantHand("rouge")
	s.pick("i4")
	s.wantHand("blue")
}

func TestIntrusRename332_EliminatedTeamKeepsItsElimination(t *testing.T) {
	s := newSpec(t, both(chacun, sudden), "red", "blue", "green")
	s.pick("i4") // red éliminée
	s.next()
	s.e.RenameTeamState("red", "rouge")
	st := s.e.GetState()
	if !slices.Equal(st.IntrusEliminated, []string{"rouge"}) {
		t.Fatalf("ELIMINATED = %v", st.IntrusEliminated)
	}
	// éliminée sous son nouveau nom : toujours sautée par la rotation
	s.pick("i1")
	s.next()
	s.pick("i2")
	s.next()
	s.wantHand("blue")
	if _, err := s.e.IntrusSelect("i3", true, "rouge", s.e.GetState().IntrusLastResult.Seq); err == nil {
		t.Fatal("l'équipe éliminée renommée reste refusée")
	} else if ie, ok := err.(*IntrusError); !ok || (ie.Reason != IntrusRefTeamEliminated && ie.Reason != IntrusRefNotYourTurn) {
		t.Fatalf("refus attendu, obtenu %v", err)
	}
}

func TestIntrusRename332_SeriesAndMaxFollow_ThenCreditUsesTheNewName(t *testing.T) {
	s := newSpec(t, reset, "red", "blue")
	s.pick("i1")
	s.next()
	s.pick("i2") // red : série 2, MAX 4
	s.e.RenameTeamState("red", "rouge")
	st := s.e.GetState()
	if ser, ok := st.IntrusTeamSeries["rouge"]; !ok || ser.Good != 2 || ser.Max != 4 {
		t.Fatalf("série de rouge = %+v", st.IntrusTeamSeries)
	}
	if _, old := st.IntrusTeamSeries["red"]; old {
		t.Fatal("l'ancienne clé de série doit disparaître")
	}
	s.next()
	s.pick("i4") // rouge perd sa série ; son MAX est conservé
	s.next()
	s.pick("i1")
	s.next()
	s.e.Stop()
	s.e.Reveal()
	if w := s.e.GetState().IntrusWinners; !slices.Equal(w, []string{"rouge"}) {
		t.Fatalf("la gagnante (MAX 4) porte le nouveau nom : %v", w)
	}
}

func TestIntrusRename332_WinnersFollowAfterTheEnd(t *testing.T) {
	s := newSpec(t, reset, "red", "blue")
	s.pick("i1")
	s.next()
	s.e.Stop()
	s.e.Reveal()
	s.e.RenameTeamState("red", "rouge")
	st := s.e.GetState()
	if !slices.Equal(st.IntrusWinners, []string{"rouge"}) || !slices.Equal(st.IntrusParticipating, []string{"rouge", "blue"}) {
		t.Fatalf("winners %v participating %v", st.IntrusWinners, st.IntrusParticipating)
	}
	if st.IntrusCardTeams["i1"] != "rouge" {
		t.Fatalf("la card dévoilée porte le nouveau nom : %v", st.IntrusCardTeams)
	}
}

func TestIntrusPurge332_NonHandTeam_LeavesHandAndSeriesOfOthers(t *testing.T) {
	s := newSpec(t, reset, "red", "blue", "green")
	s.pick("i1")
	s.next()
	s.e.PurgeTeamState("blue")
	st := s.e.GetState()
	if slices.Contains(st.IntrusParticipating, "blue") || st.IntrusCurrentTeam != "red" {
		t.Fatalf("blue retirée, la main reste à red : %v %q", st.IntrusParticipating, st.IntrusCurrentTeam)
	}
	if _, ok := st.IntrusTeamSeries["blue"]; ok {
		t.Fatal("série de blue purgée")
	}
	if ser := st.IntrusTeamSeries["red"]; ser.Good != 1 {
		t.Fatalf("la série de red est intacte : %+v", ser)
	}
}

func TestIntrusPurge332_HandTeam_HandLostAndColorEmptyNotNil(t *testing.T) {
	s := newSpec(t, tqjg, "red", "blue")
	s.pick("i1") // red désigne
	s.e.PurgeTeamState("red")
	st := s.e.GetState()
	if st.IntrusCurrentTeam != "" || st.IntrusCurrentTeamColor == nil || len(st.IntrusCurrentTeamColor) != 0 {
		t.Fatalf("main perdue : %q %v (la couleur est [], jamais nil)", st.IntrusCurrentTeam, st.IntrusCurrentTeamColor)
	}
	if _, ok := st.IntrusCardTeams["i1"]; ok {
		t.Fatalf("la désignation de l'équipe purgée est retirée : %v", st.IntrusCardTeams)
	}
	if st.IntrusLastResult.Team == "red" {
		t.Fatal("le dernier verdict ne cite plus l'équipe purgée")
	}
	raw, _ := json.Marshal(st)
	var m map[string]json.RawMessage
	json.Unmarshal(raw, &m)
	for _, f := range []string{"INTRUS_PARTICIPATING_TEAMS", "INTRUS_ELIMINATED_TEAMS", "INTRUS_CURRENT_TEAM_COLOR", "INTRUS_TEAM_SERIES", "INTRUS_WINNERS", "INTRUS_CARD_TEAMS"} {
		if string(m[f]) == "null" {
			t.Errorf("%s sérialisé null après la purge (jamais nil)", f)
		}
	}
}

func TestIntrusPurge332_EliminatedTeamRemovedFromEliminated(t *testing.T) {
	s := newSpec(t, both(chacun, sudden), "red", "blue", "green")
	s.pick("i4") // red éliminée
	s.next()
	s.e.PurgeTeamState("red")
	st := s.e.GetState()
	if slices.Contains(st.IntrusEliminated, "red") || slices.Contains(st.IntrusParticipating, "red") {
		t.Fatalf("red purgée partout : %v %v", st.IntrusEliminated, st.IntrusParticipating)
	}
}

func TestIntrusRenamePurge332_NoOpOutsideAnIntrusRound(t *testing.T) {
	e := NewEngine()
	e.SetTeams(map[string]*Team{"red": {Name: "red"}})
	e.RenameTeamState("red", "rouge") // ne doit ni paniquer ni créer d'état INTRUS
	e.PurgeTeamState("rouge")
	st := e.GetState()
	if len(st.IntrusParticipating) != 0 || st.IntrusCurrentTeam != "" || len(st.IntrusTeamSeries) != 0 {
		t.Fatalf("aucun état INTRUS attendu : %+v", st)
	}
}
