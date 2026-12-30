package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"

	"buzzcontrol/internal/game"
	"buzzcontrol/internal/protocol"
)

// Cycle 3 (#332), KO B2 « personne ne peut sélectionner » : chemin complet côté serveur, avec une question lue sur
// disque comme l'upload l'écrit (READY → INTRUS_SET_TEAMS → START → INTRUS_SELECT par l'anim puis par la tablette),
// état muté ET diffusé. Le serveur n'était pas en cause (cause : champs INTRUS_* non mappés par useWebSocket.js).
func TestIntrusWire332_RealQuestionFile_AnimThenTabletSelect_MutatesAndBroadcasts(t *testing.T) {
	w := newIntrusWire(t)
	dir := t.TempDir()
	w.app.config.Storage.QuestionsDir = dir
	os.MkdirAll(filepath.Join(dir, "7"), 0755)
	os.WriteFile(filepath.Join(dir, "7", "question.json"), []byte(`{"ID":"7","QUESTION":"Capitales","TYPE":"INTRUS","CATEGORY":"GEOGRAPHY","POINTS":"2","TIME":"120",
"INTRUS_ITEMS":[{"ID":"i1","TEXT":"Paris"},{"ID":"i2","TEXT":"Berlin"},{"ID":"i3","TEXT":"Madrid"},{"ID":"i4","TEXT":"Rome"},{"ID":"i5","TEXT":"Sydney"}],"INTRUS_WRONG":["i5"],"INTRUS_MODE":"CHACUN_SON_TOUR"}`), 0644)
	sendAction(t, w.app, w.admin.conn, protocol.ActionReady, protocol.ReadyPayload{Question: "7"})
	waitGameField(t, w.admin, "PHASE", "PREPARE", 3*time.Second)
	w.startRound(t)
	if st := w.app.engine.GetState(); st.IntrusSubPhase != game.IntrusSubPhaseGrid || st.IntrusCurrentTeam != "TeamA" {
		t.Fatalf("manche non démarrée : sub=%q cur=%q", st.IntrusSubPhase, st.IntrusCurrentTeam)
	}
	sendAction(t, w.app, w.anim.conn, protocol.ActionIntrusSelect, map[string]interface{}{"ID": "i1"})
	waitGameField(t, w.tv, "INTRUS_SUBPHASE", "REVEAL", 3*time.Second) // diffusé à la TV
	if st := w.app.engine.GetState(); st.IntrusCardStates["i1"] != game.IntrusCardGood {
		t.Fatalf("i1 devait être GOOD : %v", st.IntrusCardStates)
	}
	sendAction(t, w.app, w.anim.conn, protocol.ActionIntrusContinue, struct{}{})
	waitGameField(t, w.tv, "INTRUS_SUBPHASE", "GRID", 3*time.Second)
	sendAction(t, w.app, w.carol.conn, protocol.ActionIntrusSelect, map[string]interface{}{"ID": "i2"})
	waitGameField(t, w.carol, "INTRUS_SUBPHASE", "REVEAL", 3*time.Second) // diffusé à la tablette
}
