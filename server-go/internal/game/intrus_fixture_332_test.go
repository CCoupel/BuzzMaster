package game

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

// La fixture testdata/questions/intrus.json (round-trip, #332) est un contenu valide pour ValidateIntrusContent.
func TestIntrusFixture_IsValidContent(t *testing.T) {
	raw, err := os.ReadFile(filepath.Join("testdata", "questions", "intrus.json"))
	if err != nil {
		t.Fatal(err)
	}
	var q Question
	if err := json.Unmarshal(raw, &q); err != nil {
		t.Fatal(err)
	}
	if q.Type != QuestionTypeIntrus || len(q.IntrusItems) != 5 || len(q.IntrusWrong) != 1 {
		t.Fatalf("fixture inattendue : %+v", q)
	}
	if e := ValidateIntrusContent(IntrusContent{
		Items: q.IntrusItems, Wrong: q.IntrusWrong, Mode: q.IntrusMode, Display: q.IntrusDisplay,
		MemorizeDuration: q.IntrusMemorizeDuration, Reset: q.IntrusReset,
	}); e != nil {
		t.Fatalf("la fixture doit être valide : %v", e)
	}
}
