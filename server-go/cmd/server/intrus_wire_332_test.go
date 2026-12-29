package main

// #332 (v14.0.0) — INTRUS de bout en bout sur la vraie WebSocket (contracts/intrus.md §5.3, §7, §8) :
// non-fuite de INTRUS_WRONG au fan-out réel (TV + tablette, admin + anim la gardent), désignation par une tablette
// liée (équipe tirée de la connexion), refus ciblés ACTION_REFUSED à l'émetteur seul, LAUNCH_LOCK (la tablette reste
// exemptée, la conduite est suspendue). Harnais : picto_wire_192_193_test.go.

import (
	"strings"
	"testing"
	"time"

	"buzzcontrol/internal/game"
	"buzzcontrol/internal/protocol"
	"buzzcontrol/internal/server"
)

const intrusWireSecret = "intrus-secret-id"

type intrusWire struct {
	app              *App
	admin, anim, tv  *wireClient
	alice, carol     *wireClient // Alice : TeamA (la main), Carol : TeamB
	aliceID, carolID string
}

func newIntrusWire(t *testing.T) *intrusWire {
	t.Helper()
	app := newBroadcast127TestApp(t)
	app.httpServer = server.NewHTTPServer(0, app.engine, app.wsHub, app.buzzerHub, server.NewLogsWebSocketHub(10))
	app.wsHub.OnPlayerDisconnected = app.onPlayerDisconnected
	app.engine.SetPhase(game.PhaseEnroll)
	app.engine.SetTeams(map[string]*game.Team{"TeamA": {Name: "TeamA"}, "TeamB": {Name: "TeamB"}})
	w := &intrusWire{app: app}
	w.aliceID = setupVirtualPlayer(t, app, "Alice", "TeamA")
	w.carolID = setupVirtualPlayer(t, app, "Carol", "TeamB")
	app.engine.SetPhase(game.PhaseStopped)
	q := &game.Question{
		ID: "intrus-wire-q", Question: "Thème", Type: game.QuestionTypeIntrus, Points: "2", Time: "0",
		TypedContent: game.TypedContent{
			IntrusItems: []game.IntrusItem{{ID: "g1", Text: "A"}, {ID: intrusWireSecret, Text: "B"}, {ID: "g2", Text: "C"}, {ID: "g3", Text: "D"}},
			IntrusWrong: []string{intrusWireSecret}, IntrusMode: "CHACUN_SON_TOUR",
		},
	}
	app.engine.Ready(q.ID, q)
	base := startAnimAllowlistTestServer(t, app)
	dial := func(name, path string) *wireClient {
		c := dialWS(t, base, path)
		learnClientID(t, app, c)
		return newWireClient(t, name, c)
	}
	w.admin, w.anim, w.tv = dial("admin", "/ws/admin"), dial("anim", "/ws/anim"), dial("tv", "/ws/tv")
	w.alice, w.carol = dial("alice", "/ws/player"), dial("carol", "/ws/player")
	for _, p := range []struct {
		c    *wireClient
		name string
		id   string
	}{{w.alice, "Alice", w.aliceID}, {w.carol, "Carol", w.carolID}} {
		sendAction(t, app, p.c.conn, protocol.ActionPlayerConnect, protocol.PlayerConnectPayload{Name: p.name, ID: p.id})
		p.c.waitAction(t, "PLAYER_CONNECTED", 1, 3*time.Second)
	}
	return w
}

func (w *intrusWire) startRound(t *testing.T) {
	t.Helper()
	sendAction(t, w.app, w.admin.conn, protocol.ActionIntrusSetTeams, map[string]interface{}{"TEAMS": []string{"TeamA", "TeamB"}})
	waitGameField(t, w.admin, "INTRUS_CURRENT_TEAM", "TeamA", 3*time.Second)
	sendAction(t, w.app, w.admin.conn, protocol.ActionForceReady, struct{}{})
	waitGameField(t, w.admin, "PHASE", "READY", 3*time.Second)
	sendAction(t, w.app, w.admin.conn, protocol.ActionStart, protocol.StartPayload{Delay: 0})
	waitGameField(t, w.admin, "PHASE", "STARTED", 15*time.Second)
	waitGameField(t, w.tv, "PHASE", "STARTED", 3*time.Second)
}

func refusedReason(f string) string {
	i := strings.Index(f, `"REASON":"`)
	if i < 0 {
		return ""
	}
	r := f[i+len(`"REASON":"`):]
	return r[:strings.Index(r, `"`)]
}

// critical — la liste des intrus ne sort jamais vers la TV ni les tablettes, à aucun moment de la manche.
func TestIntrusWire332_WrongNeverReachesTVOrTablet_AdminAnimKeepIt(t *testing.T) {
	w := newIntrusWire(t)
	w.startRound(t)
	sendAction(t, w.app, w.alice.conn, protocol.ActionIntrusSelect, map[string]interface{}{"ID": "g1"})
	waitGameField(t, w.admin, "INTRUS_SUBPHASE", "REVEAL", 3*time.Second)
	sendAction(t, w.app, w.admin.conn, protocol.ActionIntrusContinue, struct{}{})
	waitGameField(t, w.admin, "INTRUS_CURRENT_TEAM", "TeamB", 3*time.Second)
	sendAction(t, w.app, w.admin.conn, protocol.ActionPause, struct{}{})
	waitGameField(t, w.admin, "PHASE", "PAUSED", 3*time.Second)
	sendAction(t, w.app, w.admin.conn, protocol.ActionContinue, struct{}{})
	waitGameField(t, w.admin, "PHASE", "STARTED", 3*time.Second)
	sendAction(t, w.app, w.admin.conn, protocol.ActionStop, struct{}{})
	waitGameField(t, w.admin, "PHASE", "STOPPED", 3*time.Second)
	time.Sleep(300 * time.Millisecond)

	for _, c := range []*wireClient{w.tv, w.alice, w.carol} {
		if len(c.snapshot()) == 0 {
			t.Fatalf("%s : aucune trame reçue, le test ne prouverait rien", c.name)
		}
		if c.containsAnywhere(`"INTRUS_WRONG"`) {
			t.Errorf("%s : INTRUS_WRONG fuit sur le fan-out réel (contrat §8)", c.name)
		}
	}
	for _, c := range []*wireClient{w.admin, w.anim} {
		if !c.containsAnywhere(`"INTRUS_WRONG"`) || !c.containsAnywhere(intrusWireSecret) {
			t.Errorf("%s doit recevoir INTRUS_WRONG (conduite de la manche)", c.name)
		}
	}
}

// Une tablette désigne : l'équipe est celle de sa connexion (pas du payload) ; hors tour → NOT_YOUR_TURN à elle seule.
func TestIntrusWire332_TabletSelect_TeamFromConnection_RefusalToEmitterOnly(t *testing.T) {
	w := newIntrusWire(t)
	w.startRound(t)
	sendAction(t, w.app, w.carol.conn, protocol.ActionIntrusSelect, map[string]interface{}{"ID": "g1"}) // TeamB n'a pas la main
	got := w.carol.waitAction(t, protocol.ActionActionRefused, 1, 3*time.Second)
	if r := refusedReason(got[0]); r != game.IntrusRefNotYourTurn || !strings.Contains(got[0], `"INTRUS_SELECT"`) {
		t.Errorf("NOT_YOUR_TURN attendu avec ACTION=INTRUS_SELECT, got %s", got[0])
	}
	time.Sleep(200 * time.Millisecond)
	for _, c := range []*wireClient{w.admin, w.anim, w.tv, w.alice} {
		if len(c.of(protocol.ActionActionRefused)) != 0 {
			t.Errorf("%s : ACTION_REFUSED n'est adressé qu'à l'émetteur", c.name)
		}
	}
	if st := w.app.engine.GetState(); st.IntrusCardStates["g1"] != game.IntrusCardUnplayed {
		t.Fatal("un refus laisse l'état intact")
	}
	// Alice (TeamA, la main) désigne un intrus en se faisant passer pour Carol : l'identité du payload est ignorée.
	sendAction(t, w.app, w.alice.conn, protocol.ActionIntrusSelect, map[string]interface{}{"ID": intrusWireSecret, "TEAM": "TeamB"})
	waitGameField(t, w.admin, "INTRUS_SUBPHASE", "REVEAL", 3*time.Second)
	if st := w.app.engine.GetState(); st.IntrusCardTeams[intrusWireSecret] != "TeamA" {
		t.Fatalf("équipe du verdict = %q, attendu TeamA (connexion)", st.IntrusCardTeams[intrusWireSecret])
	}
	// seconde désignation pendant l'affichage du verdict
	sendAction(t, w.app, w.alice.conn, protocol.ActionIntrusSelect, map[string]interface{}{"ID": "g1"})
	got = w.alice.waitAction(t, protocol.ActionActionRefused, 1, 3*time.Second)
	if r := refusedReason(got[0]); r != game.IntrusRefWrongSubPhase {
		t.Errorf("WRONG_SUBPHASE attendu, got %s", r)
	}
}

// Les tablettes et la TV n'ont aucun droit sur la conduite (liste blanche) : INTRUS_CONTINUE / SET_TEAMS ignorés.
func TestIntrusWire332_TabletCannotContinueNorSetTeams(t *testing.T) {
	w := newIntrusWire(t)
	w.startRound(t)
	sendAction(t, w.app, w.alice.conn, protocol.ActionIntrusSelect, map[string]interface{}{"ID": "g1"})
	waitGameField(t, w.admin, "INTRUS_SUBPHASE", "REVEAL", 3*time.Second)
	sendAction(t, w.app, w.alice.conn, protocol.ActionIntrusContinue, struct{}{})
	sendAction(t, w.app, w.tv.conn, protocol.ActionIntrusContinue, struct{}{})
	sendAction(t, w.app, w.anim.conn, protocol.ActionIntrusSetTeams, map[string]interface{}{"TEAMS": []string{"TeamB"}})
	time.Sleep(300 * time.Millisecond)
	if st := w.app.engine.GetState(); st.IntrusSubPhase != game.IntrusSubPhaseReveal || len(st.IntrusParticipating) != 2 {
		t.Fatalf("aucune de ces actions n'est permise : %s %v", st.IntrusSubPhase, st.IntrusParticipating)
	}
	sendAction(t, w.app, w.anim.conn, protocol.ActionIntrusContinue, struct{}{}) // l'animateur, lui, peut
	waitGameField(t, w.admin, "INTRUS_SUBPHASE", "GRID", 3*time.Second)
}

// LAUNCH_LOCK : la conduite (INTRUS_CONTINUE) est suspendue, la désignation d'une tablette reste permise.
func TestIntrusWire332_LaunchLock_TabletExempt_ConductSuspended(t *testing.T) {
	w := newIntrusWire(t)
	w.startRound(t)
	sendAction(t, w.app, w.admin.conn, protocol.ActionLaunchLock, protocol.LaunchLockPayload{State: "OPEN"})
	time.Sleep(200 * time.Millisecond)
	sendAction(t, w.app, w.alice.conn, protocol.ActionIntrusSelect, map[string]interface{}{"ID": "g1"})
	waitGameField(t, w.admin, "INTRUS_SUBPHASE", "REVEAL", 3*time.Second)
	if len(w.alice.of(protocol.ActionActionRefused)) != 0 {
		t.Error("la désignation d'une tablette est exemptée du verrou de lancement")
	}
	sendAction(t, w.app, w.anim.conn, protocol.ActionIntrusContinue, struct{}{})
	got := w.anim.waitAction(t, protocol.ActionActionRefused, 1, 3*time.Second)
	if !strings.Contains(got[0], "LAUNCH_IN_PROGRESS") {
		t.Errorf("LAUNCH_IN_PROGRESS attendu, got %s", got[0])
	}
	if st := w.app.engine.GetState(); st.IntrusSubPhase != game.IntrusSubPhaseReveal {
		t.Fatal("Continuer suspendu : le verdict reste affiché")
	}
}
