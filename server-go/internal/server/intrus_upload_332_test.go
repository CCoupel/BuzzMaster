package server

// #332 — POST /questions pour le type INTRUS (contracts/intrus.md §3.1 règles de refus, §3.2 champs multipart,
// §3.3 images). Chemin HTTP réel (handleUploadQuestion) : le handler reconstruit la question de zéro, donc
// chaque champ doit être relu ET réécrit (piège RAFALE 2026-08-31).

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

type intrusFile struct {
	field, name string
	data        []byte
}

func postIntrus(t *testing.T, s *HTTPServer, fields map[string]string, files ...intrusFile) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	for k, v := range fields {
		if err := mw.WriteField(k, v); err != nil {
			t.Fatal(err)
		}
	}
	for _, f := range files {
		fw, err := mw.CreateFormFile(f.field, f.name)
		if err != nil {
			t.Fatal(err)
		}
		fw.Write(f.data)
	}
	mw.Close()
	req := httptest.NewRequest(http.MethodPost, "/questions", &buf)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	w := httptest.NewRecorder()
	s.mux.ServeHTTP(w, req)
	return w
}

func newIntrusServer(t *testing.T) (*HTTPServer, string) {
	t.Helper()
	s, dataDir := setupTestHTTPServer(t)
	os.MkdirAll(filepath.Join(dataDir, "files", "questions"), 0755)
	return s, dataDir
}

func items(texts ...string) string {
	arr := make([]map[string]string, len(texts))
	for i, tx := range texts {
		arr[i] = map[string]string{"TEXT": tx}
	}
	b, _ := json.Marshal(arr)
	return string(b)
}

func intrusFields(over map[string]string) map[string]string {
	f := map[string]string{
		"question":     "Capitales européennes",
		"type":         "INTRUS",
		"category":     "GEOGRAPHY",
		"points":       "2",
		"time":         "120",
		"intrus_items": items("Paris", "Berlin", "Madrid", "Rome", "Sydney"),
		"intrus_wrong": "[4]",
	}
	for k, v := range over {
		if v == "\x00" {
			delete(f, k)
		} else {
			f[k] = v
		}
	}
	return f
}

func questionDirs(t *testing.T, dataDir string) []string {
	t.Helper()
	entries, err := os.ReadDir(filepath.Join(dataDir, "files", "questions"))
	if err != nil {
		t.Fatal(err)
	}
	var out []string
	for _, e := range entries {
		out = append(out, e.Name())
	}
	return out
}

func readQuestion(t *testing.T, dataDir, id string) map[string]interface{} {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(dataDir, "files", "questions", id, "question.json"))
	if err != nil {
		t.Fatal(err)
	}
	var m map[string]interface{}
	if err := json.Unmarshal(raw, &m); err != nil {
		t.Fatal(err)
	}
	return m
}

func pngBytes(n int) []byte {
	return append([]byte("\x89PNG\r\n\x1a\n"), bytes.Repeat([]byte{0}, n)...)
}

func TestIntrusUpload_PersistsAllFields(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	w := postIntrus(t, s, intrusFields(map[string]string{
		"intrus_mode": "TANT_QUE_JE_GAGNE", "intrus_display": "HIDDEN", "intrus_memorize_duration": "15",
		"intrus_sudden_death": "true", "intrus_reset": "false", "intrus_wrong_penalty": "-2",
	}))
	if w.Code != http.StatusOK {
		t.Fatalf("want 200, got %d: %s", w.Code, w.Body.String())
	}
	dirs := questionDirs(t, dataDir)
	if len(dirs) != 1 {
		t.Fatalf("une question attendue, %v", dirs)
	}
	m := readQuestion(t, dataDir, dirs[0])
	if m["TYPE"] != "INTRUS" || m["QUESTION"] != "Capitales européennes" || m["CATEGORY"] != "GEOGRAPHY" {
		t.Errorf("champs génériques perdus : %v", m)
	}
	if toStr(m["TIME"]) != "120" || toStr(m["POINTS"]) != "2" {
		t.Errorf("TIME/POINTS = %v / %v", m["TIME"], m["POINTS"])
	}
	its, _ := m["INTRUS_ITEMS"].([]interface{})
	if len(its) != 5 {
		t.Fatalf("INTRUS_ITEMS = %v", m["INTRUS_ITEMS"])
	}
	for i, it := range its {
		o := it.(map[string]interface{})
		if o["ID"] != "i"+string(rune('1'+i)) {
			t.Errorf("ID attribué par le serveur attendu i%d, obtenu %v", i+1, o["ID"])
		}
	}
	if !reflect.DeepEqual(m["INTRUS_WRONG"], []interface{}{"i5"}) {
		t.Errorf("INTRUS_WRONG = %v (l'index de ligne 4 doit devenir l'ID i5)", m["INTRUS_WRONG"])
	}
	if m["INTRUS_MODE"] != "TANT_QUE_JE_GAGNE" || m["INTRUS_DISPLAY"] != "HIDDEN" || m["INTRUS_SUDDEN_DEATH"] != true {
		t.Errorf("options perdues : %v", m)
	}
	if toStr(m["INTRUS_MEMORIZE_DURATION"]) != "15" || toStr(m["INTRUS_WRONG_PENALTY"]) != "-2" {
		t.Errorf("mémorisation / pénalité : %v / %v", m["INTRUS_MEMORIZE_DURATION"], m["INTRUS_WRONG_PENALTY"])
	}
	if _, has := m["INTRUS_RESET"]; has {
		t.Errorf("INTRUS_RESET=false ne s'écrit pas")
	}
}

func TestIntrusUpload_TextsAreTrimmedAndIDsKeptOnEdit(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	postIntrus(t, s, intrusFields(map[string]string{"intrus_items": items("  Paris ", "Berlin", "Madrid", "Rome", "Sydney")}))
	id := questionDirs(t, dataDir)[0]
	m := readQuestion(t, dataDir, id)
	if got := m["INTRUS_ITEMS"].([]interface{})[0].(map[string]interface{})["TEXT"]; got != "Paris" {
		t.Errorf("texte non « trimé » : %q", got)
	}
	// Réédition avec des ID conservés et une nouvelle proposition : les ID restent, le nouveau ne les heurte pas.
	edit := `[{"ID":"i1","TEXT":"Paris"},{"ID":"i3","TEXT":"Madrid"},{"TEXT":"Rome"},{"ID":"i5","TEXT":"Sydney"}]`
	w := postIntrus(t, s, intrusFields(map[string]string{"number": id, "intrus_items": edit, "intrus_wrong": "[3]"}))
	if w.Code != http.StatusOK {
		t.Fatalf("édition : %d %s", w.Code, w.Body.String())
	}
	m = readQuestion(t, dataDir, id)
	var ids []interface{}
	for _, it := range m["INTRUS_ITEMS"].([]interface{}) {
		ids = append(ids, it.(map[string]interface{})["ID"])
	}
	if !reflect.DeepEqual(ids, []interface{}{"i1", "i3", "i2", "i5"}) {
		t.Errorf("IDs = %v, attendu [i1 i3 i2 i5] (conservés, nouveau = premier libre)", ids)
	}
	if !reflect.DeepEqual(m["INTRUS_WRONG"], []interface{}{"i5"}) {
		t.Errorf("INTRUS_WRONG = %v", m["INTRUS_WRONG"])
	}
}

func TestIntrusUpload_Refusals(t *testing.T) {
	many := func(n int) string {
		tx := make([]string, n)
		for i := range tx {
			tx[i] = "P" + string(rune('a'+i))
		}
		return items(tx...)
	}
	cases := []struct {
		name string
		over map[string]string
		code string
	}{
		{"3 propositions", map[string]string{"intrus_items": many(3), "intrus_wrong": "[2]"}, "INTRUS_ITEM_COUNT"},
		{"13 propositions", map[string]string{"intrus_items": many(13), "intrus_wrong": "[2]"}, "INTRUS_ITEM_COUNT"},
		{"JSON illisible", map[string]string{"intrus_items": "pas du json"}, "INTRUS_ITEM_COUNT"},
		{"texte vide", map[string]string{"intrus_items": items("Paris", "Berlin", "Madrid", "  ", "Sydney")}, "INTRUS_ITEM_LENGTH"},
		{"texte de 41 caractères", map[string]string{"intrus_items": items("Paris", "Berlin", "Madrid", "Rome", strings.Repeat("x", 41))}, "INTRUS_ITEM_LENGTH"},
		{"doublon sans casse ni accents", map[string]string{"intrus_items": items("Paris", "paris", "Madrid", "Rome", "Sydney")}, "INTRUS_ITEM_DUPLICATE"},
		{"aucun intrus", map[string]string{"intrus_wrong": "[]"}, "INTRUS_WRONG_COUNT"},
		{"champ intrus_wrong absent", map[string]string{"intrus_wrong": "\x00"}, "INTRUS_WRONG_COUNT"},
		{"aucune bonne réponse", map[string]string{"intrus_wrong": "[0,1,2,3,4]"}, "INTRUS_WRONG_COUNT"},
		{"index hors liste", map[string]string{"intrus_wrong": "[9]"}, "INTRUS_WRONG_COUNT"},
		{"index négatif", map[string]string{"intrus_wrong": "[-1]"}, "INTRUS_WRONG_COUNT"},
		{"mode inconnu", map[string]string{"intrus_mode": "MAILLON_FAIBLE"}, "INTRUS_MODE_INVALID"},
		{"affichage inconnu", map[string]string{"intrus_display": "FLOU"}, "INTRUS_DISPLAY_INVALID"},
		{"mémorisation 2 s", map[string]string{"intrus_display": "HIDDEN", "intrus_memorize_duration": "2"}, "INTRUS_MEMORIZE_INVALID"},
		{"mémorisation 121 s", map[string]string{"intrus_display": "HIDDEN", "intrus_memorize_duration": "121"}, "INTRUS_MEMORIZE_INVALID"},
		{"mémorisation absente en face cachée", map[string]string{"intrus_display": "HIDDEN"}, "INTRUS_MEMORIZE_INVALID"},
		{"mémorisation illisible", map[string]string{"intrus_display": "HIDDEN", "intrus_memorize_duration": "abc"}, "INTRUS_MEMORIZE_INVALID"},
		{"RAZ en SOLO", map[string]string{"intrus_reset": "true"}, "INTRUS_RESET_MODE"},
		{"RAZ en Chacun son tour", map[string]string{"intrus_reset": "true", "intrus_mode": "CHACUN_SON_TOUR"}, "INTRUS_RESET_MODE"},
		{"image conservée d'une autre question", map[string]string{"intrus_items": `[{"TEXT":"Paris","IMAGE":"/question/99/a.png"},{"TEXT":"B"},{"TEXT":"C"},{"TEXT":"D"},{"TEXT":"E"}]`}, "INTRUS_IMAGE_INVALID"},
		{"image conservée avec ..", map[string]string{"intrus_items": `[{"TEXT":"Paris","IMAGE":"/question/1/../2/a.png"},{"TEXT":"B"},{"TEXT":"C"},{"TEXT":"D"},{"TEXT":"E"}]`}, "INTRUS_IMAGE_INVALID"},
		{"image conservée hors /question/", map[string]string{"intrus_items": `[{"TEXT":"Paris","IMAGE":"/etc/passwd"},{"TEXT":"B"},{"TEXT":"C"},{"TEXT":"D"},{"TEXT":"E"}]`}, "INTRUS_IMAGE_INVALID"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			s, dataDir := newIntrusServer(t)
			w := postIntrus(t, s, intrusFields(tc.over))
			if w.Code != http.StatusBadRequest {
				t.Fatalf("want 400, got %d: %s", w.Code, w.Body.String())
			}
			if !strings.HasPrefix(w.Body.String(), tc.code+": ") {
				t.Errorf("corps = %q, attendu « %s: … »", w.Body.String(), tc.code)
			}
			if d := questionDirs(t, dataDir); len(d) != 0 {
				t.Errorf("un refus ne laisse rien sur disque (#278), dossiers : %v", d)
			}
		})
	}
}

func TestIntrusUpload_ToleratedValues(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	// durée de mémorisation invalide mais face visible : ignorée ; TIME hors bornes = 0 ; pénalité invalide = 0.
	w := postIntrus(t, s, intrusFields(map[string]string{
		"intrus_display": "VISIBLE", "intrus_memorize_duration": "9999", "time": "4000", "intrus_wrong_penalty": "-500",
	}))
	if w.Code != http.StatusOK {
		t.Fatalf("want 200, got %d: %s", w.Code, w.Body.String())
	}
	m := readQuestion(t, dataDir, questionDirs(t, dataDir)[0])
	if toStr(m["TIME"]) != "0" {
		t.Errorf("TIME hors 0..3600 doit être lu comme 0, obtenu %v", m["TIME"])
	}
	if _, has := m["INTRUS_WRONG_PENALTY"]; has {
		t.Errorf("pénalité invalide lue comme 0 (non écrite), obtenu %v", m["INTRUS_WRONG_PENALTY"])
	}
	if _, has := m["INTRUS_MEMORIZE_DURATION"]; has {
		t.Errorf("mémorisation ignorée en face visible, obtenu %v", m["INTRUS_MEMORIZE_DURATION"])
	}
}

func TestIntrusUpload_TimeNonNumericReadsAsZero(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	postIntrus(t, s, intrusFields(map[string]string{"time": "bientôt"}))
	if got := toStr(readQuestion(t, dataDir, questionDirs(t, dataDir)[0])["TIME"]); got != "0" {
		t.Errorf("TIME = %q, attendu 0", got)
	}
}

func TestIntrusUpload_ResetForcesNoPenalty(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	w := postIntrus(t, s, intrusFields(map[string]string{"intrus_mode": "TANT_QUE_JE_GAGNE", "intrus_reset": "true", "intrus_wrong_penalty": "-3"}))
	if w.Code != http.StatusOK {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	m := readQuestion(t, dataDir, questionDirs(t, dataDir)[0])
	if m["INTRUS_RESET"] != true {
		t.Errorf("INTRUS_RESET perdu")
	}
	if _, has := m["INTRUS_WRONG_PENALTY"]; has {
		t.Errorf("pénalité ignorée avec la RAZ (§6.4 P12), obtenu %v", m["INTRUS_WRONG_PENALTY"])
	}
}

func TestIntrusUpload_Boundaries(t *testing.T) {
	s, _ := newIntrusServer(t)
	// 4 et 12 propositions, texte de 40 caractères multi-octets, mémorisation 3 et 120 : tous acceptés.
	twelve := make([]string, 12)
	for i := range twelve {
		twelve[i] = strings.Repeat("é", 39) + string(rune('a'+i))
	}
	for _, f := range []map[string]string{
		{"intrus_items": items("a", "b", "c", "d"), "intrus_wrong": "[3]"},
		{"intrus_items": items(twelve...), "intrus_wrong": "[11]"},
		{"intrus_display": "HIDDEN", "intrus_memorize_duration": "3"},
		{"intrus_display": "HIDDEN", "intrus_memorize_duration": "120"},
	} {
		if w := postIntrus(t, s, intrusFields(f)); w.Code != http.StatusOK {
			t.Errorf("%v : want 200, got %d: %s", f, w.Code, w.Body.String())
		}
	}
}

func TestIntrusUpload_Images(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	w := postIntrus(t, s, intrusFields(nil),
		intrusFile{"intrus_item_image_0", "paris.PNG", pngBytes(100)},
		intrusFile{"intrus_item_image_4", "sydney.svg", []byte("<svg/>")})
	if w.Code != http.StatusOK {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	id := questionDirs(t, dataDir)[0]
	its := readQuestion(t, dataDir, id)["INTRUS_ITEMS"].([]interface{})
	img0, _ := its[0].(map[string]interface{})["IMAGE"].(string)
	img4, _ := its[4].(map[string]interface{})["IMAGE"].(string)
	if !strings.HasPrefix(img0, "/question/"+id+"/intrus_i1_") || !strings.HasSuffix(img0, ".png") {
		t.Errorf("IMAGE 0 = %q (attendu /question/%s/intrus_i1_<aléa>.png, extension en minuscules)", img0, id)
	}
	if !strings.HasPrefix(img4, "/question/"+id+"/intrus_i5_") || !strings.HasSuffix(img4, ".svg") {
		t.Errorf("IMAGE 4 = %q", img4)
	}
	if _, has := its[1].(map[string]interface{})["IMAGE"]; has {
		t.Errorf("une proposition sans fichier n'a pas d'image")
	}
	for _, img := range []string{img0, img4} {
		if _, err := os.Stat(filepath.Join(dataDir, "files", "questions", id, filepath.Base(img))); err != nil {
			t.Errorf("fichier absent : %v", err)
		}
	}
	// Les noms de fichiers ne portent que l'ID de la proposition, jamais sa nature (§8).
	if strings.Contains(img4, "wrong") || strings.Contains(img4, "intrus_sydney") {
		t.Errorf("le nom de fichier ne doit rien révéler : %q", img4)
	}
}

func TestIntrusUpload_ImageRefusals(t *testing.T) {
	cases := []struct {
		name string
		file intrusFile
	}{
		{"extension non admise", intrusFile{"intrus_item_image_0", "x.exe", []byte("MZ")}},
		{"sans extension", intrusFile{"intrus_item_image_0", "image", pngBytes(10)}},
		{"plus de 2 Mo", intrusFile{"intrus_item_image_0", "gros.png", pngBytes(2<<20 + 1)}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			s, dataDir := newIntrusServer(t)
			w := postIntrus(t, s, intrusFields(nil), tc.file)
			if w.Code != http.StatusBadRequest || !strings.HasPrefix(w.Body.String(), "INTRUS_IMAGE_INVALID: ") {
				t.Fatalf("want 400 INTRUS_IMAGE_INVALID, got %d: %s", w.Code, w.Body.String())
			}
			if d := questionDirs(t, dataDir); len(d) != 0 {
				t.Errorf("un refus ne laisse rien sur disque, dossiers : %v", d)
			}
		})
	}
	t.Run("exactement 2 Mo accepté", func(t *testing.T) {
		s, _ := newIntrusServer(t)
		if w := postIntrus(t, s, intrusFields(nil), intrusFile{"intrus_item_image_0", "limite.png", pngBytes(2<<20 - 8)}); w.Code != http.StatusOK {
			t.Fatalf("%d %s", w.Code, w.Body.String())
		}
	})
}

func TestIntrusUpload_KeptImageThenRemoved(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	postIntrus(t, s, intrusFields(nil), intrusFile{"intrus_item_image_0", "a.png", pngBytes(50)})
	id := questionDirs(t, dataDir)[0]
	img := readQuestion(t, dataDir, id)["INTRUS_ITEMS"].([]interface{})[0].(map[string]interface{})["IMAGE"].(string)
	file := filepath.Join(dataDir, "files", "questions", id, filepath.Base(img))

	// Conservation : l'IMAGE du JSON est gardée et le fichier reste.
	keep := `[{"ID":"i1","TEXT":"Paris","IMAGE":"` + img + `"},{"ID":"i2","TEXT":"Berlin"},{"ID":"i3","TEXT":"Madrid"},{"ID":"i4","TEXT":"Rome"},{"ID":"i5","TEXT":"Sydney"}]`
	if w := postIntrus(t, s, intrusFields(map[string]string{"number": id, "intrus_items": keep})); w.Code != http.StatusOK {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	if got := readQuestion(t, dataDir, id)["INTRUS_ITEMS"].([]interface{})[0].(map[string]interface{})["IMAGE"]; got != img {
		t.Errorf("IMAGE conservée = %v, attendu %s", got, img)
	}
	if _, err := os.Stat(file); err != nil {
		t.Errorf("fichier conservé disparu : %v", err)
	}

	// Retrait : proposition renvoyée sans IMAGE ni fichier → l'image disparaît du JSON et du disque (§3.3).
	drop := `[{"ID":"i1","TEXT":"Paris"},{"ID":"i2","TEXT":"Berlin"},{"ID":"i3","TEXT":"Madrid"},{"ID":"i4","TEXT":"Rome"},{"ID":"i5","TEXT":"Sydney"}]`
	if w := postIntrus(t, s, intrusFields(map[string]string{"number": id, "intrus_items": drop})); w.Code != http.StatusOK {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	if _, has := readQuestion(t, dataDir, id)["INTRUS_ITEMS"].([]interface{})[0].(map[string]interface{})["IMAGE"]; has {
		t.Errorf("l'image retirée est restée dans question.json")
	}
	if _, err := os.Stat(file); !os.IsNotExist(err) {
		t.Errorf("le fichier image non référencé doit être supprimé (err=%v)", err)
	}
}

func TestIntrusUpload_RefusedEditKeepsPreviousQuestion(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	postIntrus(t, s, intrusFields(nil))
	id := questionDirs(t, dataDir)[0]
	before, _ := os.ReadFile(filepath.Join(dataDir, "files", "questions", id, "question.json"))
	if w := postIntrus(t, s, intrusFields(map[string]string{"number": id, "intrus_wrong": "[]"})); w.Code != http.StatusBadRequest {
		t.Fatalf("want 400, got %d", w.Code)
	}
	after, _ := os.ReadFile(filepath.Join(dataDir, "files", "questions", id, "question.json"))
	if !bytes.Equal(before, after) {
		t.Errorf("un refus d'édition ne doit pas modifier la question existante")
	}
}

func TestIntrusUpload_FieldsIgnoredForOtherTypes(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	f := intrusFields(map[string]string{"type": "SPEEDY", "answer": "Paris"})
	f["intrus_mode"] = "TANT_QUE_JE_GAGNE"
	if w := postIntrus(t, s, f); w.Code != http.StatusOK {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	m := readQuestion(t, dataDir, questionDirs(t, dataDir)[0])
	for k := range m {
		if strings.HasPrefix(k, "INTRUS_") {
			t.Errorf("champ %s écrit pour un type SPEEDY", k)
		}
	}
}
