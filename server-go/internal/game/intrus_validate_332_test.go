package game

import (
	"strings"
	"testing"
)

// #332 — règles de contenu INTRUS (contracts/intrus.md §3.1), implémentation unique ValidateIntrusContent.

func intrusItemsN(n int) []IntrusItem {
	items := make([]IntrusItem, n)
	for i := range items {
		items[i] = IntrusItem{ID: "i" + string(rune('a'+i)), Text: "Proposition " + string(rune('A'+i))}
	}
	return items
}

func validIntrus() IntrusContent {
	items := intrusItemsN(5)
	return IntrusContent{Items: items, Wrong: []string{items[4].ID}}
}

func wantCode(t *testing.T, c IntrusContent, code string) {
	t.Helper()
	err := ValidateIntrusContent(c)
	if code == "" {
		if err != nil {
			t.Fatalf("attendu valide, refus %v", err)
		}
		return
	}
	if err == nil || err.Code != code {
		t.Fatalf("attendu %s, obtenu %v", code, err)
	}
	if !strings.HasPrefix(err.Error(), code+": ") {
		t.Errorf("le texte du refus doit être « CODE: message », obtenu %q", err.Error())
	}
}

func TestIntrusValidate_Valid(t *testing.T) { wantCode(t, validIntrus(), "") }

func TestIntrusValidate_ItemCountBounds(t *testing.T) {
	for _, n := range []int{0, 1, 3, 13, 20} {
		items := intrusItemsN(n)
		c := IntrusContent{Items: items}
		if n > 1 {
			c.Wrong = []string{items[n-1].ID}
		}
		wantCode(t, c, IntrusErrItemCount)
	}
	for _, n := range []int{4, 12} {
		items := intrusItemsN(n)
		wantCode(t, IntrusContent{Items: items, Wrong: []string{items[n-1].ID}}, "")
	}
}

func TestIntrusValidate_TextLength(t *testing.T) {
	cases := []struct {
		name string
		text string
		code string
	}{
		{"vide", "", IntrusErrItemLength},
		{"espaces seuls", "   \t", IntrusErrItemLength},
		{"40 caractères", strings.Repeat("x", 40), ""},
		{"41 caractères", strings.Repeat("x", 41), IntrusErrItemLength},
		{"40 runes multi-octets (compte en caractères, pas en octets)", strings.Repeat("é", 40), ""},
		{"41 runes multi-octets", strings.Repeat("é", 41), IntrusErrItemLength},
		{"40 après trim", "  " + strings.Repeat("x", 40) + "  ", ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			c := validIntrus()
			c.Items[0].Text = tc.text
			wantCode(t, c, tc.code)
		})
	}
}

func TestIntrusValidate_Duplicates(t *testing.T) {
	for _, pair := range [][2]string{{"Paris", "paris"}, {"Paris", "  PARIS  "}, {"Éléphant", "elephant"}, {"Noël", "NOEL"}} {
		c := validIntrus()
		c.Items[0].Text, c.Items[1].Text = pair[0], pair[1]
		t.Run(pair[0]+"/"+pair[1], func(t *testing.T) { wantCode(t, c, IntrusErrItemDuplicate) })
	}
	c := validIntrus()
	c.Items[0].Text, c.Items[1].Text = "Paris", "Pari"
	wantCode(t, c, "")
}

func TestIntrusValidate_WrongKey(t *testing.T) {
	c := validIntrus()
	c.Wrong = nil
	wantCode(t, c, IntrusErrWrongCount) // aucun intrus
	c = validIntrus()
	c.Wrong = []string{"inconnu"}
	wantCode(t, c, IntrusErrWrongCount) // ID inexistant
	c = validIntrus()
	c.Wrong = nil
	for _, it := range c.Items {
		c.Wrong = append(c.Wrong, it.ID)
	}
	wantCode(t, c, IntrusErrWrongCount) // aucune bonne réponse
	c = validIntrus()
	c.Wrong = []string{c.Items[4].ID, c.Items[4].ID}
	wantCode(t, c, "") // un ID répété ne compte qu'une fois
	c = validIntrus()
	c.Wrong = []string{c.Items[0].ID, c.Items[1].ID, c.Items[2].ID, c.Items[3].ID}
	wantCode(t, c, "") // une seule bonne réponse suffit
}

func TestIntrusValidate_ModeAndDisplay(t *testing.T) {
	for _, m := range []string{"", "SOLO", "CHACUN_SON_TOUR", "TANT_QUE_JE_GAGNE"} {
		c := validIntrus()
		c.Mode = m
		wantCode(t, c, "")
	}
	for _, m := range []string{"solo", "AUTRE", "MAILLON_FAIBLE"} {
		c := validIntrus()
		c.Mode = m
		wantCode(t, c, IntrusErrModeInvalid)
	}
	for _, d := range []string{"", "VISIBLE"} {
		c := validIntrus()
		c.Display = d
		c.MemorizeDuration = 999 // ignoré hors HIDDEN
		wantCode(t, c, "")
	}
	c := validIntrus()
	c.Display = "hidden"
	wantCode(t, c, IntrusErrDisplayInvalid)
}

func TestIntrusValidate_MemorizeBounds(t *testing.T) {
	for _, d := range []int{-1, 2, 121, 1000} {
		c := validIntrus()
		c.Display, c.MemorizeDuration = IntrusDisplayHidden, d
		wantCode(t, c, IntrusErrMemorizeInvalid)
	}
	for _, d := range []int{0, 3, 10, 120} { // 0 = aucune mémorisation (A4, cycle 3)
		c := validIntrus()
		c.Display, c.MemorizeDuration = IntrusDisplayHidden, d
		wantCode(t, c, "")
	}
}

func TestIntrusValidate_ResetOnlyTantQueJeGagne(t *testing.T) {
	for _, m := range []string{"", "SOLO", "CHACUN_SON_TOUR"} {
		c := validIntrus()
		c.Mode, c.Reset = m, true
		wantCode(t, c, IntrusErrResetMode)
	}
	c := validIntrus()
	c.Mode, c.Reset = "TANT_QUE_JE_GAGNE", true
	wantCode(t, c, "")
}

func TestIntrusValidate_FirstRefusalFollowsTableOrder(t *testing.T) {
	c := validIntrus()
	c.Items = c.Items[:3] // nombre
	c.Mode = "X"          // mode
	wantCode(t, c, IntrusErrItemCount)
}

func TestIntrusValidate_DoesNotMutateInput(t *testing.T) {
	c := validIntrus()
	c.Items[0].Text = "  Paris  "
	_ = ValidateIntrusContent(c)
	if c.Items[0].Text != "  Paris  " {
		t.Errorf("la validation ne doit pas modifier ses entrées")
	}
}

func TestAssignIntrusItemIDs(t *testing.T) {
	items := []IntrusItem{{Text: "a"}, {ID: "i2", Text: "b"}, {Text: "c"}, {ID: "x", Text: "d"}}
	if err := AssignIntrusItemIDs(items); err != nil {
		t.Fatal(err)
	}
	got := []string{items[0].ID, items[1].ID, items[2].ID, items[3].ID}
	want := []string{"i1", "i2", "i3", "x"} // les ID existants sont conservés, les nouveaux ne les heurtent jamais
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("IDs = %v, attendu %v", got, want)
		}
	}
	if err := AssignIntrusItemIDs([]IntrusItem{{ID: "i1"}, {ID: "i1"}}); err == nil {
		t.Errorf("deux propositions de même ID doivent être refusées")
	}
}

func intrusQ(f func(q *Question)) *Question {
	q := &Question{}
	f(q)
	return q
}

func TestIntrusQuestionAccessors(t *testing.T) {
	for _, tc := range []struct {
		time string
		want int
	}{{"120", 120}, {"0", 0}, {"3600", 3600}, {"3601", 0}, {"-5", 0}, {"abc", 0}, {"", 0}, {" 30 ", 30}} {
		if got := (&Question{Time: tc.time}).IntrusTime(); got != tc.want {
			t.Errorf("IntrusTime(%q) = %d, attendu %d", tc.time, got, tc.want)
		}
	}
	if p := intrusQ(func(q *Question) { q.IntrusWrongPenalty = -3 }).IntrusPenalty(); p != -3 {
		t.Errorf("pénalité = %d, attendu -3", p)
	}
	if p := intrusQ(func(q *Question) { q.IntrusWrongPenalty = -3; q.IntrusReset = true }).IntrusPenalty(); p != 0 {
		t.Errorf("avec la RAZ la pénalité est ignorée (§6.4 P12), obtenu %d", p)
	}
	if p := intrusQ(func(q *Question) { q.IntrusWrongPenalty = 5 }).IntrusPenalty(); p != 0 {
		t.Errorf("pénalité positive lue comme 0, obtenu %d", p)
	}
	for in, want := range map[string]string{"": "SOLO", "SOLO": "SOLO", "BIZARRE": "SOLO", "CHACUN_SON_TOUR": "CHACUN_SON_TOUR", "TANT_QUE_JE_GAGNE": "TANT_QUE_JE_GAGNE"} {
		if got := intrusQ(func(q *Question) { q.IntrusMode = in }).IntrusEffectiveMode(); got != want {
			t.Errorf("mode %q → %q, attendu %q", in, got, want)
		}
	}
	if (&Question{}).IntrusHidden() || !intrusQ(func(q *Question) { q.IntrusDisplay = "HIDDEN" }).IntrusHidden() {
		t.Errorf("IntrusHidden")
	}
	s := intrusQ(func(q *Question) { q.IntrusWrong = []string{"a", "b"} }).IntrusWrongSet()
	if !s["a"] || !s["b"] || s["c"] {
		t.Errorf("IntrusWrongSet = %v", s)
	}
}
