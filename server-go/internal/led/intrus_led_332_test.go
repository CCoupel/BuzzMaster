package led

// #332 (v14.0.0) — LED des buzzers pendant une manche INTRUS (contracts/intrus.md §9) : l'équipe qui a la main est
// SOLID à sa couleur, toutes les autres (éliminées comprises) DIM ; pause : tout DIM ; arrêt / révélation : règles
// usuelles (couleur pleine) ; sans équipe choisie : couleur d'équipe pleine ; les VJoueurs n'ont pas de LED.
// Modèle : picto_led_194_test.go.

import (
	"testing"

	"buzzcontrol/internal/game"
)

func newIntrusLEDApp332(t *testing.T) *App {
	t.Helper()
	app := newTestApp(t)
	q := &game.Question{
		ID: "iq1", Type: game.QuestionTypeIntrus, Points: "1", Time: "0", TypedContent: game.TypedContent{
			IntrusItems: []game.IntrusItem{{ID: "a", Text: "a"}, {ID: "b", Text: "b"}, {ID: "c", Text: "c"}, {ID: "d", Text: "d"}},
			IntrusWrong: []string{"d"}, IntrusMode: "CHACUN_SON_TOUR",
		},
	}
	app.engine.SetTeams(map[string]*game.Team{"TeamA": {Name: "TeamA"}, "TeamB": {Name: "TeamB"}, "TeamC": {Name: "TeamC"}})
	app.engine.Ready(q.ID, q)
	app.engine.SetBumpers(map[string]*game.Bumper{
		"MAC:A1": {Team: "TeamA"}, "MAC:A2": {Team: "TeamA"}, "MAC:B1": {Team: "TeamB"}, "MAC:C1": {Team: "TeamC"},
	})
	return app
}

// hand donne la main à l'équipe (le premier de la liste a la main : INTRUS_SET_TEAMS, avant le lancement).
func hand332(t *testing.T, app *App, teams ...string) {
	t.Helper()
	if err := app.engine.SetIntrusParticipatingTeams(teams); err != nil {
		t.Fatal(err)
	}
}

func wantLED332(t *testing.T, app *App, mac, effect string, intensity int, why string) {
	t.Helper()
	s := app.bumperLEDState[mac]
	if s.Effect != effect || (intensity >= 0 && s.Intensity != intensity) {
		t.Errorf("%s %s : attendu %s %d, got %s %d", why, mac, effect, intensity, s.Effect, s.Intensity)
	}
}

func TestLEDIntrus332_TeamWithTheHandSolid_OthersDim_AndFollowsTheHand(t *testing.T) {
	app := newIntrusLEDApp332(t)
	hand332(t, app, "TeamA", "TeamB")
	app.ctl.IntrusTeams()
	for _, mac := range []string{"MAC:A1", "MAC:A2"} {
		wantLED332(t, app, mac, "SOLID", 255, "équipe qui a la main")
	}
	for _, mac := range []string{"MAC:B1", "MAC:C1"} {
		wantLED332(t, app, mac, "DIM", -1, "autre équipe")
	}
	if got := app.bumperLEDState["MAC:A1"].Color; got != app.teamNameToRGB("TeamA") {
		t.Errorf("couleur d'équipe conservée, got %v", got)
	}
	hand332(t, app, "TeamB", "TeamA")
	app.ctl.IntrusTeams()
	wantLED332(t, app, "MAC:B1", "SOLID", 255, "la main a passé")
	wantLED332(t, app, "MAC:A1", "DIM", -1, "ancienne équipe")
}

func TestLEDIntrus332_PausedDimmed_StoppedRevealedUsualFull(t *testing.T) {
	app := newIntrusLEDApp332(t)
	hand332(t, app, "TeamA", "TeamB")
	app.engine.SetPhase(game.PhasePaused)
	app.sendLEDSetAllBuzzers()
	for _, mac := range []string{"MAC:A1", "MAC:B1", "MAC:C1"} {
		wantLED332(t, app, mac, "DIM", -1, "PAUSED")
	}
	for _, phase := range []game.GamePhase{game.PhaseStopped, game.PhaseRevealed} {
		app.engine.SetPhase(phase)
		app.sendLEDSetAllBuzzers()
		for _, mac := range []string{"MAC:A1", "MAC:B1", "MAC:C1"} {
			if s := app.bumperLEDState[mac]; s.Effect == "OFF" || s.Intensity == 0 {
				t.Errorf("%s %s : couleur d'équipe pleine attendue, got %s %d", phase, mac, s.Effect, s.Intensity)
			}
		}
	}
}

func TestLEDIntrus332_NoTeamYet_UsualColors_VPlayersNotDriven(t *testing.T) {
	app := newIntrusLEDApp332(t)
	app.engine.SetBumpers(map[string]*game.Bumper{
		"MAC:A1": {Team: "TeamA"}, "MAC:B1": {Team: "TeamB"},
		"vjoueur_Alice_1": {Team: "TeamA", IsVirtual: true, IsVPlayer: true},
	})
	app.engine.SetPhase(game.PhaseStarted)
	app.ctl.IntrusTeams()
	for _, mac := range []string{"MAC:A1", "MAC:B1"} {
		wantLED332(t, app, mac, "SOLID", 255, "aucune équipe choisie")
	}
	if _, ok := app.bumperLEDState["vjoueur_Alice_1"]; ok {
		t.Error("un VJoueur ne reçoit pas de LED_SET")
	}
}
