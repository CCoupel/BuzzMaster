package server

import (
	"testing"

	"buzzcontrol/internal/protocol"
)

// #332 (contracts/intrus.md §7.1) — qui peut envoyer quelle action INTRUS (liste blanche entrante, refus par défaut).
func TestIntrusAllowlist332(t *testing.T) {
	cases := []struct {
		action  string
		allowed []ClientType
	}{
		{protocol.ActionIntrusSetTeams, []ClientType{ClientTypeAdmin}},
		{protocol.ActionIntrusSelect, []ClientType{ClientTypeTV, ClientTypeVPlayer, ClientTypeAnim}},
		{protocol.ActionIntrusContinue, []ClientType{ClientTypeAdmin, ClientTypeAnim}},
	}
	all := []ClientType{ClientTypeAdmin, ClientTypeTV, ClientTypeVPlayer, ClientTypeAnim, ClientTypeBuzzer}
	for _, c := range cases {
		for _, ct := range all {
			want := false
			for _, a := range c.allowed {
				if a == ct {
					want = true
				}
			}
			if got := IsActionAllowed(c.action, ct); got != want {
				t.Errorf("%s pour %v : autorisé=%v, attendu %v", c.action, ct, got, want)
			}
		}
		if IsActionAllowedDuringEntracte(c.action) {
			t.Errorf("%s refusé pendant un entracte", c.action)
		}
	}
	if IsActionAllowed(protocol.ActionIntrusSelect, ClientType("")) {
		t.Error("type de client inconnu : refusé")
	}
}
