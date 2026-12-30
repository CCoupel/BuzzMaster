package server

import (
	"encoding/json"
	"fmt"
	"math/rand"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"buzzcontrol/internal/game"
)

// INTRUS upload (v14.0.0, #332, contracts/intrus.md §3.2, §3.3).

// intrusUpload is the outcome of applyIntrusFields: the post-commit cleanup of the proposition images no longer
// referenced (run only once question.json is written).
type intrusUpload struct {
	commit   func()
	rollback func() // removes the images written by THIS request (called when question.json is not written)
}

// intrusItemInput is one entry of the `intrus_items` form field.
type intrusItemInput struct {
	ID    string `json:"ID"`
	Text  string `json:"TEXT"`
	Image string `json:"IMAGE"`
}

// intrusRefusal builds the refusal of the upload: HTTP 400, text "CODE: message".
func intrusRefusal(e *game.IntrusInvalid) (int, string) { return http.StatusBadRequest, e.Error() }

// validIntrusKeptImage reports whether a kept IMAGE designates a file of THIS question (§3.1): "/question/<id>/"
// followed by a plain file name, never a "..", a separator or a backslash.
func validIntrusKeptImage(image, questionID string) bool {
	prefix := "/question/" + questionID + "/"
	if !strings.HasPrefix(image, prefix) {
		return false
	}
	rest := image[len(prefix):]
	return rest != "" && !strings.Contains(rest, "..") && !strings.ContainsAny(rest, `/\`) && !strings.ContainsRune(rest, 0)
}

// insideDir reports whether path, once cleaned, is a direct child of dir (defence in depth, M-1).
func insideDir(dir, path string) bool {
	return filepath.Dir(filepath.Clean(path)) == filepath.Clean(dir)
}

// intrusImageExt returns the lower-cased extension of an uploaded image when it is a supported one.
func intrusImageExt(filename string) (string, bool) {
	ext := strings.ToLower(filepath.Ext(filename))
	for _, ok := range defaultQuestionImageExts {
		if ext == ok {
			return ext, true
		}
	}
	return "", false
}

// applyIntrusFields validates and writes the INTRUS fields of a question save (contracts/intrus.md §3):
// `intrus_items` (JSON), `intrus_wrong` (JSON, row indexes converted to IDs), the options, the TIME rule and the
// proposition images (`intrus_item_image_<index>`). handleUploadQuestion rebuilds the question from scratch:
// every field read here MUST be written back, or it is destroyed (RAFALE bugfix 2026-08-31). A refusal answers
// 400 prefixed by its code and writes nothing (#278: nothing is written to disk before the whole request is valid).
func (h *HTTPServer) applyIntrusFields(r *http.Request, questionID, questionsDir string, question map[string]interface{}) (int, string, *intrusUpload) {
	fail := func(e *game.IntrusInvalid) (int, string, *intrusUpload) {
		status, msg := intrusRefusal(e)
		return status, msg, nil
	}

	var inputs []intrusItemInput
	if err := json.Unmarshal([]byte(r.FormValue("intrus_items")), &inputs); err != nil {
		return fail(&game.IntrusInvalid{Code: game.IntrusErrItemCount, Message: "intrus_items est illisible (tableau JSON attendu)"})
	}
	items := make([]game.IntrusItem, len(inputs))
	for i, in := range inputs {
		items[i] = game.IntrusItem{ID: strings.TrimSpace(in.ID), Text: strings.TrimSpace(in.Text), Image: strings.TrimSpace(in.Image)}
	}
	if e := game.AssignIntrusItemIDs(items); e != nil {
		return fail(e)
	}

	// intrus_wrong: row indexes in intrus_items → IDs (§3.2).
	var wrongIdx []int
	if raw := strings.TrimSpace(r.FormValue("intrus_wrong")); raw != "" {
		if err := json.Unmarshal([]byte(raw), &wrongIdx); err != nil {
			return fail(&game.IntrusInvalid{Code: game.IntrusErrWrongCount, Message: "intrus_wrong est illisible (tableau JSON d'index attendu)"})
		}
	}
	wrongIDs := make([]string, 0, len(wrongIdx))
	seenIdx := map[int]bool{}
	for _, idx := range wrongIdx {
		if idx < 0 || idx >= len(items) {
			return fail(&game.IntrusInvalid{Code: game.IntrusErrWrongCount, Message: fmt.Sprintf("l'index d'intrus %d est hors de la liste", idx)})
		}
		if !seenIdx[idx] {
			seenIdx[idx] = true
			wrongIDs = append(wrongIDs, items[idx].ID)
		}
	}

	mode := strings.TrimSpace(r.FormValue("intrus_mode"))
	display := strings.TrimSpace(r.FormValue("intrus_display"))
	reset := r.FormValue("intrus_reset") == "true"
	suddenDeath := r.FormValue("intrus_sudden_death") == "true"
	memorize := 0
	if display == game.IntrusDisplayHidden {
		// An absent / unreadable duration is refused below (-1 is out of range); an explicit 0 means "no memorisation".
		memorize = -1
		if n, err := strconv.Atoi(strings.TrimSpace(r.FormValue("intrus_memorize_duration"))); err == nil {
			memorize = n
		}
	}

	if e := game.ValidateIntrusContent(game.IntrusContent{
		Items: items, Wrong: wrongIDs, Mode: mode, Display: display, MemorizeDuration: memorize, Reset: reset,
	}); e != nil {
		return fail(e)
	}

	// Images (§3.3): every new file is checked (extension, 2 MiB) and every kept IMAGE controlled BEFORE any
	// byte is written.
	type pendingImage struct {
		index int
		file  multipart.File
		ext   string
	}
	var pending []pendingImage
	closeAll := func() {
		for _, p := range pending {
			p.file.Close()
		}
	}
	for i := range items {
		file, header, err := r.FormFile(fmt.Sprintf("intrus_item_image_%d", i))
		if err != nil {
			continue // no new file for this proposition
		}
		ext, ok := intrusImageExt(header.Filename)
		if !ok {
			file.Close()
			closeAll()
			return fail(&game.IntrusInvalid{Code: game.IntrusErrImageInvalid, Message: fmt.Sprintf("l'image de la proposition %d n'a pas un format admis (png, jpg, jpeg, gif, webp, svg)", i+1)})
		}
		if header.Size > game.IntrusImageMaxBytes {
			file.Close()
			closeAll()
			return fail(&game.IntrusInvalid{Code: game.IntrusErrImageInvalid, Message: fmt.Sprintf("l'image de la proposition %d dépasse 2 Mo", i+1)})
		}
		pending = append(pending, pendingImage{index: i, file: file, ext: ext})
	}
	hasNewFile := map[int]bool{}
	for _, p := range pending {
		hasNewFile[p.index] = true
	}
	for i := range items {
		if hasNewFile[i] || items[i].Image == "" {
			continue
		}
		if !validIntrusKeptImage(items[i].Image, questionID) {
			closeAll()
			return fail(&game.IntrusInvalid{Code: game.IntrusErrImageInvalid, Message: fmt.Sprintf("l'image conservée de la proposition %d ne désigne pas un fichier de cette question", i+1)})
		}
		// M-6: the kept file must exist in the question folder.
		kept := filepath.Join(questionsDir, filepath.Base(items[i].Image))
		if st, err := os.Stat(kept); err != nil || !st.Mode().IsRegular() {
			closeAll()
			return fail(&game.IntrusInvalid{Code: game.IntrusErrImageInvalid, Message: fmt.Sprintf("l'image conservée de la proposition %d n'existe pas", i+1)})
		}
	}

	// Everything is valid: write the new images. A failure removes the ones already written (M-5).
	var written []string
	rollback := func() {
		for _, f := range written {
			os.Remove(f)
		}
		written = nil
	}
	for _, p := range pending {
		fileName := fmt.Sprintf("intrus_%s_%d%s", items[p.index].ID, rand.Intn(9000)+1000, p.ext)
		fullPath := filepath.Join(questionsDir, fileName)
		if !insideDir(questionsDir, fullPath) {
			closeAll()
			rollback()
			return fail(&game.IntrusInvalid{Code: game.IntrusErrImageInvalid, Message: fmt.Sprintf("le chemin de l'image de la proposition %d sort du dossier de la question", p.index+1)})
		}
		dst, err := os.Create(fullPath)
		if err != nil {
			closeAll()
			rollback()
			return http.StatusInternalServerError, "échec d'écriture de l'image d'une proposition", nil
		}
		written = append(written, fullPath)
		_, copyErr := copyLimited(dst, p.file, game.IntrusImageMaxBytes)
		dst.Close()
		p.file.Close()
		if copyErr != nil {
			closeAll()
			rollback()
			return fail(&game.IntrusInvalid{Code: game.IntrusErrImageInvalid, Message: fmt.Sprintf("l'image de la proposition %d dépasse 2 Mo", p.index+1)})
		}
		items[p.index].Image = "/question/" + questionID + "/" + fileName
	}

	// Write the question fields. Zero values are not written (every field is omitempty).
	outItems := make([]map[string]interface{}, len(items))
	referenced := map[string]bool{}
	for i, it := range items {
		m := map[string]interface{}{"ID": it.ID, "TEXT": it.Text}
		if it.Image != "" {
			m["IMAGE"] = it.Image
			referenced[filepath.Base(it.Image)] = true
		}
		outItems[i] = m
	}
	question["INTRUS_ITEMS"] = outItems
	question["INTRUS_WRONG"] = wrongIDs
	if mode != "" {
		question["INTRUS_MODE"] = mode
	}
	if display != "" {
		question["INTRUS_DISPLAY"] = display
	}
	if display == game.IntrusDisplayHidden {
		question["INTRUS_MEMORIZE_DURATION"] = memorize
	}
	if suddenDeath {
		question["INTRUS_SUDDEN_DEATH"] = true
	}
	if reset {
		question["INTRUS_RESET"] = true
	}
	// A penalty is tolerant (invalid reads as 0, no error) and ignored with the reset (§3.1, §6.4).
	if !reset {
		if p, err := strconv.Atoi(strings.TrimSpace(r.FormValue("intrus_wrong_penalty"))); err == nil {
			if p = game.NormalizeQCMWrongPenalty(p); p != 0 {
				question["INTRUS_WRONG_PENALTY"] = p
			}
		}
	}
	// TIME: integer 0..3600; any other non-empty value reads as 0 (no timer), without error (§3.1).
	if raw := strings.TrimSpace(r.FormValue("time")); raw != "" {
		if t, err := strconv.Atoi(raw); err == nil && t >= 0 && t <= game.IntrusTimeMax {
			question["TIME"] = strconv.Itoa(t)
		} else {
			question["TIME"] = "0"
		}
	}

	up := &intrusUpload{rollback: rollback, commit: func() {
		// A proposition sent without IMAGE nor file loses its image (§3.3): drop the files no longer referenced.
		entries, err := os.ReadDir(questionsDir)
		if err != nil {
			return
		}
		for _, e := range entries {
			if !e.IsDir() && strings.HasPrefix(e.Name(), "intrus_") && !referenced[e.Name()] {
				os.Remove(filepath.Join(questionsDir, e.Name()))
			}
		}
	}}
	return 0, "", up
}

// copyLimited copies at most limit bytes of src to dst and fails when src holds more.
func copyLimited(dst *os.File, src multipart.File, limit int64) (int64, error) {
	buf := make([]byte, 32*1024)
	var total int64
	for {
		n, err := src.Read(buf)
		if n > 0 {
			total += int64(n)
			if total > limit {
				return total, fmt.Errorf("fichier trop gros")
			}
			if _, werr := dst.Write(buf[:n]); werr != nil {
				return total, werr
			}
		}
		if err != nil {
			return total, nil
		}
	}
}
