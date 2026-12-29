package game

import (
	"strings"
	"testing"
)

// M-1 (#332): hostile proposition IDs are refused by the shared validation, before anything reaches the disk.
func TestIntrusItemID_Hostile(t *testing.T) {
	for _, id := range []string{"x/../../evil", "../a", "a/b", `a\b`, "a.b", "a b", "a\x00b", strings.Repeat("a", 33)} {
		items := []IntrusItem{{ID: id, Text: "a"}, {Text: "b"}, {Text: "c"}, {Text: "d"}}
		e := AssignIntrusItemIDs(items)
		if e == nil || e.Code != IntrusErrItemIDInvalid {
			t.Errorf("ID %q: want INTRUS_ITEM_ID_INVALID, got %v", id, e)
		}
		c := IntrusContent{Items: []IntrusItem{{ID: id, Text: "a"}, {ID: "i2", Text: "b"}, {ID: "i3", Text: "c"}, {ID: "i4", Text: "d"}}, Wrong: []string{"i2"}}
		if e := ValidateIntrusContent(c); e == nil || e.Code != IntrusErrItemIDInvalid {
			t.Errorf("Validate ID %q: want INTRUS_ITEM_ID_INVALID, got %v", id, e)
		}
	}
	// An empty ID means "new proposition" (assigned); valid forms pass.
	items := []IntrusItem{{ID: ""}, {ID: "ok_1-A"}, {ID: strings.Repeat("a", 32)}, {}}
	if e := AssignIntrusItemIDs(items); e != nil {
		t.Fatalf("valid IDs refused: %v", e)
	}
	if items[0].ID == "" || items[3].ID == "" {
		t.Errorf("IDs not assigned: %+v", items)
	}
}
