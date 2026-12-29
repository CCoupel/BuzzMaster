package server

// #332 (cycle 1 de correctifs, contrat rév. 6 §3.1) — identifiants de proposition hostiles, rollback des images,
// image conservée inexistante. Chemin HTTP réel. Le test unitaire de la forme de l'ID est dans le jeu du dev
// (internal/game/intrus_id_dev_test.go) : non dupliqué ici.

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func itemsWithIDs(ids ...string) string {
	var b strings.Builder
	b.WriteString("[")
	for i, id := range ids {
		if i > 0 {
			b.WriteString(",")
		}
		b.WriteString(`{"ID":` + jsonStr(id) + `,"TEXT":"P` + string(rune('A'+i)) + `"}`)
	}
	b.WriteString("]")
	return b.String()
}

func jsonStr(s string) string {
	var b strings.Builder
	b.WriteString(`"`)
	for _, r := range s {
		switch {
		case r == '"' || r == '\\':
			b.WriteString(`\` + string(r))
		case r < 0x20:
			b.WriteString(`\u00` + string("0123456789abcdef"[r>>4]) + string("0123456789abcdef"[r&15]))
		default:
			b.WriteRune(r)
		}
	}
	b.WriteString(`"`)
	return b.String()
}

// tout fichier sous questions/ (récursif), pour prouver qu'aucune écriture n'a échappé au dossier de la question.
func allFilesUnder(t *testing.T, root string) []string {
	t.Helper()
	var out []string
	filepath.Walk(root, func(p string, info os.FileInfo, err error) error {
		if err == nil && !info.IsDir() {
			out = append(out, p)
		}
		return nil
	})
	return out
}

func TestIntrusUploadIDs_HostileIDRefused_NothingOnDisk(t *testing.T) {
	hostile := map[string]string{
		"remontée ../":        "../evil",
		"traversée profonde":  "x/../../evil",
		"barre oblique":       "a/b",
		"antislash":           `a\b`,
		"caractère nul":       "a\x00b",
		"33 caractères":       strings.Repeat("a", 33),
		"espace":              "a b",
		"point":               "a.b",
		"accent":              "é",
		"ID de la grille doc": "..",
	}
	for name, id := range hostile {
		t.Run(name, func(t *testing.T) {
			s, dataDir := newIntrusServer(t)
			ids := []string{id, "b", "c", "d", "e"}
			w := postIntrus(t, s, intrusFields(map[string]string{"intrus_items": itemsWithIDs(ids...)}),
				intrusFile{"intrus_item_image_0", "x.png", pngBytes(50)})
			if w.Code != http.StatusBadRequest || !strings.HasPrefix(w.Body.String(), "INTRUS_ITEM_ID_INVALID: ") {
				t.Fatalf("want 400 INTRUS_ITEM_ID_INVALID, got %d: %s", w.Code, w.Body.String())
			}
			if d := questionDirs(t, dataDir); len(d) != 0 {
				t.Errorf("rien sur disque, dossiers : %v", d)
			}
			if f := allFilesUnder(t, filepath.Join(dataDir, "files")); len(f) != 0 {
				t.Errorf("aucun fichier ne doit être écrit (ni hors du dossier de la question) : %v", f)
			}
			if f := allFilesUnder(t, dataDir); len(f) != 0 {
				for _, p := range f {
					if strings.Contains(p, "evil") {
						t.Errorf("fichier hors dossier créé : %s", p)
					}
				}
			}
		})
	}
}

func TestIntrusUploadIDs_ValidShapesAndEmptyAccepted(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	valid := []string{"", "i1", "A_b-9", strings.Repeat("z", 32), "d", "e"}
	w := postIntrus(t, s, intrusFields(map[string]string{"intrus_items": itemsWithIDs(valid...), "intrus_wrong": "[5]"}))
	if w.Code != http.StatusOK {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	its := readQuestion(t, dataDir, questionDirs(t, dataDir)[0])["INTRUS_ITEMS"].([]interface{})
	first, _ := its[0].(map[string]interface{})["ID"].(string)
	if first == "" {
		t.Error("un ID vide = nouvelle proposition : l'ID est attribué par le serveur")
	}
	if got := its[3].(map[string]interface{})["ID"]; got != strings.Repeat("z", 32) {
		t.Errorf("un ID de 32 caractères est admis, got %v", got)
	}
}

func TestIntrusUploadIDs_DuplicateIDRefused(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	w := postIntrus(t, s, intrusFields(map[string]string{"intrus_items": itemsWithIDs("a", "b", "a", "d", "e")}))
	if w.Code != http.StatusBadRequest || !strings.HasPrefix(w.Body.String(), "INTRUS_ITEM_ID_INVALID: ") &&
		!strings.HasPrefix(w.Body.String(), "INTRUS_ITEM_DUPLICATE: ") {
		t.Fatalf("un ID en double est refusé (400), got %d: %s", w.Code, w.Body.String())
	}
	if d := questionDirs(t, dataDir); len(d) != 0 {
		t.Errorf("rien sur disque : %v", d)
	}
}

// M-5 — un refus survenant APRÈS l'écriture des images de la requête les retire (ici : son .mp3, refusé plus loin).
func TestIntrusUploadIDs_LaterRefusalRollsBackWrittenImages(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	w := postIntrus(t, s, intrusFields(nil),
		intrusFile{"intrus_item_image_0", "a.png", pngBytes(50)},
		intrusFile{"intrus_item_image_1", "b.png", pngBytes(50)},
		intrusFile{"sound", "bruit.mp3", []byte("ID3")})
	if w.Code != http.StatusBadRequest {
		t.Fatalf("le son non .wav est refusé (400), got %d %s", w.Code, w.Body.String())
	}
	if f := allFilesUnder(t, filepath.Join(dataDir, "files", "questions")); len(f) != 0 {
		t.Errorf("les images écrites par la requête refusée doivent être retirées : %v", f)
	}
}

// M-5 (édition) — le rollback ne touche jamais la question existante ni ses images.
func TestIntrusUploadIDs_RollbackOnEditKeepsExistingImages(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	postIntrus(t, s, intrusFields(nil), intrusFile{"intrus_item_image_0", "a.png", pngBytes(50)})
	id := questionDirs(t, dataDir)[0]
	before := allFilesUnder(t, filepath.Join(dataDir, "files", "questions"))
	w := postIntrus(t, s, intrusFields(map[string]string{"number": id}),
		intrusFile{"intrus_item_image_2", "c.png", pngBytes(50)},
		intrusFile{"sound", "bruit.mp3", []byte("ID3")})
	if w.Code != http.StatusBadRequest {
		t.Fatalf("got %d %s", w.Code, w.Body.String())
	}
	after := allFilesUnder(t, filepath.Join(dataDir, "files", "questions"))
	if len(after) != len(before) {
		t.Errorf("avant %v, après %v : seules les images de la requête refusée disparaissent", before, after)
	}
}

// M-6 — une IMAGE conservée qui ne désigne aucun fichier existant du dossier de la question est refusée.
func TestIntrusUploadIDs_KeptImageMustExist(t *testing.T) {
	s, dataDir := newIntrusServer(t)
	postIntrus(t, s, intrusFields(nil), intrusFile{"intrus_item_image_0", "a.png", pngBytes(50)})
	id := questionDirs(t, dataDir)[0]
	ghost := `[{"ID":"i1","TEXT":"Paris","IMAGE":"/question/` + id + `/fantome.png"},{"ID":"i2","TEXT":"B"},{"ID":"i3","TEXT":"C"},{"ID":"i4","TEXT":"D"},{"ID":"i5","TEXT":"E"}]`
	w := postIntrus(t, s, intrusFields(map[string]string{"number": id, "intrus_items": ghost}))
	if w.Code != http.StatusBadRequest || !strings.HasPrefix(w.Body.String(), "INTRUS_IMAGE_INVALID: ") {
		t.Fatalf("want 400 INTRUS_IMAGE_INVALID, got %d: %s", w.Code, w.Body.String())
	}
	// L'édition refusée laisse la question et son image intactes.
	img := readQuestion(t, dataDir, id)["INTRUS_ITEMS"].([]interface{})[0].(map[string]interface{})["IMAGE"].(string)
	if _, err := os.Stat(filepath.Join(dataDir, "files", "questions", id, filepath.Base(img))); err != nil {
		t.Errorf("image existante disparue : %v", err)
	}
	// Caractère nul dans l'IMAGE conservée : refusé aussi.
	nul := `[{"ID":"i1","TEXT":"Paris","IMAGE":"/question/` + id + `/a\u0000.png"},{"ID":"i2","TEXT":"B"},{"ID":"i3","TEXT":"C"},{"ID":"i4","TEXT":"D"},{"ID":"i5","TEXT":"E"}]`
	w = postIntrus(t, s, intrusFields(map[string]string{"number": id, "intrus_items": nul}))
	if w.Code != http.StatusBadRequest || !strings.HasPrefix(w.Body.String(), "INTRUS_IMAGE_INVALID: ") {
		t.Fatalf("NUL : want 400 INTRUS_IMAGE_INVALID, got %d: %s", w.Code, w.Body.String())
	}
}
