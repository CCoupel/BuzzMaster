package server

import "testing"

// A4 (cycle 3): an explicit 0 memorisation is accepted in HIDDEN (no memorisation phase) and written as 0.
func TestIntrusUpload_MemorizeZeroAccepted(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	w := postIntrus(t, s, intrusFields(map[string]string{"intrus_display": "HIDDEN", "intrus_memorize_duration": "0"}))
	if w.Code != 200 {
		t.Fatalf("0 doit être accepté en HIDDEN : %d %s", w.Code, w.Body.String())
	}
	dirs := questionDirs(t, dataDir)
	if len(dirs) != 1 {
		t.Fatalf("dirs = %v", dirs)
	}
	q := readQuestion(t, dataDir, dirs[0])
	if v, ok := q["INTRUS_MEMORIZE_DURATION"]; !ok || v.(float64) != 0 {
		t.Errorf("INTRUS_MEMORIZE_DURATION = %v, attendu 0", v)
	}
}
