package protocol

import (
	"encoding/json"
	"strings"
	"testing"

	"buzzcontrol/internal/game"
)

// #332 (v14.0.0) — NON-FUITE de INTRUS_WRONG (contracts/intrus.md §8) — CRITICAL.
// La liste des intrus est retirée de tout message destiné à /ws/tv et /ws/player, pour chaque action diffusant le
// GameState et chaque phase ; admin et animateur la gardent. Modèle : roue_leak_test.go.

var intrusLeakActions = []string{ActionUpdate, ActionHello, ActionStart, ActionStop, ActionPause, ActionContinue, ActionUpdateTimer}
var intrusLeakPhases = []string{"PREPARE", "READY", "COUNTDOWN", "STARTED", "PAUSED", "STOPPED", "REVEALED"}

const intrusSecretID = "wrong-secret-77"

func buildIntrusLeakMsg(t *testing.T, action, phase string) *Message {
	t.Helper()
	q := game.Question{
		ID: "in1", Question: "Thème", Type: game.QuestionTypeIntrus,
		TypedContent: game.TypedContent{
			IntrusItems: []game.IntrusItem{{ID: "g1", Text: "A"}, {ID: intrusSecretID, Text: "B"}, {ID: "g2", Text: "C"}, {ID: "g3", Text: "D"}},
			IntrusWrong: []string{intrusSecretID}, IntrusMode: "SOLO",
		},
	}
	payload := map[string]interface{}{
		"GAME": map[string]interface{}{
			"PHASE": phase, "TIME": int64(1), "CURRENT_TIME": 12, "QUESTION": q,
			"INTRUS_SUBPHASE": "GRID", "INTRUS_ORDER": []string{"g1", intrusSecretID, "g2", "g3"},
			"INTRUS_CARD_STATES": map[string]string{"g1": "UNPLAYED"},
		},
		"bumpers": map[string]interface{}{"p-1": map[string]interface{}{"NAME": "Alice", "TEAM": "TeamA", "CONNECTED": true}},
		"teams":   map[string]interface{}{"TeamA": map[string]interface{}{"NAME": "TeamA", "SCORE": 0}},
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		t.Fatal(err)
	}
	msg, err := NewMessage(action, nil)
	if err != nil {
		t.Fatal(err)
	}
	msg.Msg = raw
	return msg
}

func assertNoIntrusWrong(t *testing.T, who string, data []byte) {
	t.Helper()
	s := string(data)
	if strings.Contains(s, "INTRUS_WRONG") {
		t.Errorf("%s : la clé INTRUS_WRONG ne doit jamais être envoyée (§8)", who)
	}
}

func TestIntrusLeak332_TV_AllActionsAndPhases(t *testing.T) {
	for _, a := range intrusLeakActions {
		for _, p := range intrusLeakPhases {
			t.Run(a+"/"+p, func(t *testing.T) {
				data, err := buildIntrusLeakMsg(t, a, p).SerializeForTV()
				if err != nil {
					t.Fatal(err)
				}
				assertNoIntrusWrong(t, "TV", data)
				if q := questionNodeOf(t, data); q["TYPE"] != "INTRUS" || q["INTRUS_ITEMS"] == nil || q["INTRUS_MODE"] != "SOLO" {
					t.Errorf("le reste de la question (TYPE, INTRUS_ITEMS, INTRUS_MODE) doit survivre : %v", q)
				}
			})
		}
	}
}

func TestIntrusLeak332_Tablet_AllPaths(t *testing.T) {
	for _, a := range intrusLeakActions {
		for _, p := range intrusLeakPhases {
			t.Run(a+"/"+p, func(t *testing.T) {
				m := buildIntrusLeakMsg(t, a, p)
				common, err := m.SerializeForVPlayerCommon()
				if err != nil {
					t.Fatal(err)
				}
				assertNoIntrusWrong(t, "VPlayerCommon", common)
				ident, err := m.SerializeForVPlayer("p-1")
				if err != nil {
					t.Fatal(err)
				}
				assertNoIntrusWrong(t, "VPlayer(p-1)", ident)
			})
		}
	}
}

func TestIntrusLeak332_AdminAndAnimKeepWrong(t *testing.T) {
	m := buildIntrusLeakMsg(t, ActionUpdate, "STARTED")
	for name, ser := range map[string]func() ([]byte, error){"admin": m.SerializeForAdmin, "anim": m.SerializeForWebClient} {
		data, err := ser()
		if err != nil {
			t.Fatal(err)
		}
		w, _ := questionNodeOf(t, data)["INTRUS_WRONG"].([]interface{})
		if len(w) != 1 || w[0] != intrusSecretID {
			t.Errorf("%s doit recevoir INTRUS_WRONG (conduite de la manche), got %v", name, w)
		}
	}
}

func TestIntrusLeak332_SecretListIncludesIntrusWrong(t *testing.T) {
	found := false
	for _, f := range SecretQuestionFields {
		if f == "INTRUS_WRONG" {
			found = true
		}
	}
	if !found {
		t.Fatal("INTRUS_WRONG absent de SecretQuestionFields")
	}
	for _, f := range []string{"ROUE_PHRASE", "PICTO_WORDS", "RAFALE_PICTO_WORDS"} {
		if !slicesContains(SecretQuestionFields, f) {
			t.Errorf("non-régression : %s doit rester secret", f)
		}
	}
}

func slicesContains(l []string, v string) bool {
	for _, x := range l {
		if x == v {
			return true
		}
	}
	return false
}
