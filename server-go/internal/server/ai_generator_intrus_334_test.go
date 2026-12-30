package server

// #334 (LOT-3, v14.0.0) — génération IA des questions INTRUS, depuis contracts/intrus.md §11 (rév. 9).
// Réponses enregistrées (testdata/ai/intrus_<fournisseur>_<cas>.json) rejouées par la VRAIE couche fournisseur
// (flux SSE Anthropic, enveloppe chat-completions Groq) puis validation, mappage et relecture par le modèle.
// Aucun appel réel, aucune clé.

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"

	"buzzcontrol/internal/config"
	"buzzcontrol/internal/game"
)

var intrusGenCategories = []string{"GEOGRAPHY", "ENTERTAINMENT"}
var intrusGenDifficulties = []string{"Facile", "Moyen", "Difficile", "Expert"}

func intrusFixture(t *testing.T, provider, name string) []map[string]interface{} {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join("testdata", "ai", "intrus_"+provider+"_"+name+".json"))
	if err != nil {
		t.Fatal(err)
	}
	var root struct {
		Questions []map[string]interface{} `json:"questions"`
	}
	if err := json.Unmarshal(raw, &root); err != nil {
		t.Fatalf("fixture %s/%s illisible : %v", provider, name, err)
	}
	return root.Questions
}

// replay sends the recorded questions through the real provider wire format and returns the raw content the
// provider hands back to the generator.
func replayThroughProvider(t *testing.T, provider string, questions []map[string]interface{}) string {
	t.Helper()
	s, _ := setupTestHTTPServer(t)
	cfg := config.AIConfig{Provider: provider, TimeoutSeconds: 5, MaxQuestions: 200,
		AnthropicAPIKey: "sk-ant-test-key-0001", Model: "claude-opus-5", GroqAPIKey: "gsk_test_key_0001", GroqModel: "openai/gpt-oss-120b"}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if provider == "groq" {
			writeGroqSuccess(w, questions)
		} else {
			writeSSEQuestions(t, w, questions)
		}
	}))
	t.Cleanup(srv.Close)
	if provider == "groq" {
		withGroqBaseURL(t, srv.URL)
	} else {
		withAnthropicBaseURL(t, srv.URL)
	}
	p := s.selectProvider(cfg)
	if p.Name() != provider {
		t.Fatalf("fournisseur %q, attendu %q", p.Name(), provider)
	}
	schema := p.AdaptSchema(buildQuestionSchema(intrusGenCategories, intrusGenDifficulties, []string{"INTRUS"}))
	out, err := p.Generate(context.Background(), cfg, "prompt", schema)
	if err != nil {
		t.Fatalf("Generate : %v", err)
	}
	return out
}

func generateFromFixture(t *testing.T, provider, name string) (valid []llmRawQuestion, reasons []string) {
	t.Helper()
	content := replayThroughProvider(t, provider, intrusFixture(t, provider, name))
	raw, err := parseLLMResponse(content)
	if err != nil {
		t.Fatalf("parseLLMResponse : %v", err)
	}
	return validateGeneratedQuestions(raw, intrusGenCategories, intrusGenDifficulties, 200)
}

var providersUnderTest = []string{"anthropic", "groq"}

// --- Validation : cas valides et invalides, motif « INTRUS: <CODE> » -----------------------------------------------

func TestIntrusGen334_InvalidFixtures_SkippedWithCodedReason(t *testing.T) {
	cases := map[string]string{
		"no_wrong":         game.IntrusErrWrongCount,
		"no_good":          game.IntrusErrWrongCount,
		"duplicate_accent": game.IntrusErrItemDuplicate,
		"too_long":         game.IntrusErrItemLength,
		"empty_text":       game.IntrusErrItemLength,
		"three_items":      game.IntrusErrItemCount,
		"thirteen_items":   game.IntrusErrItemCount,
	}
	for _, provider := range providersUnderTest {
		for name, code := range cases {
			t.Run(provider+"/"+name, func(t *testing.T) {
				valid, reasons := generateFromFixture(t, provider, name)
				if len(valid) != 0 {
					t.Fatalf("la question invalide doit être écartée, got %d valides", len(valid))
				}
				if len(reasons) != 1 || !strings.HasPrefix(reasons[0], "INTRUS: "+code+": ") {
					t.Fatalf("motif attendu « INTRUS: %s: … », got %v", code, reasons)
				}
			})
		}
	}
}

func TestIntrusGen334_ValidFixtures_Accepted_TextsTrimmed(t *testing.T) {
	for _, provider := range providersUnderTest {
		for _, name := range []string{"valid", "valid_trim"} {
			t.Run(provider+"/"+name, func(t *testing.T) {
				valid, reasons := generateFromFixture(t, provider, name)
				if len(valid) != 1 || len(reasons) != 0 {
					t.Fatalf("valid=%d reasons=%v", len(valid), reasons)
				}
			})
		}
	}
}

// --- TIME : plancher 30 s pour INTRUS seulement, plafond 300 -------------------------------------------------------

func TestIntrusGen334_TimeClamp_5To30_900To300(t *testing.T) {
	for _, provider := range providersUnderTest {
		for name, want := range map[string]int{"time_low": 30, "time_high": 300, "valid": 90} {
			t.Run(provider+"/"+name, func(t *testing.T) {
				valid, _ := generateFromFixture(t, provider, name)
				if len(valid) != 1 || valid[0].Time != want {
					t.Fatalf("TIME = %v, attendu %d", valid, want)
				}
				if m := mapGeneratedQuestion(valid[0], "q1", 1); m["TIME"] != itoa(want) {
					t.Fatalf("TIME mappé = %v (chaîne attendue %q)", m["TIME"], itoa(want))
				}
			})
		}
	}
	t.Run("les autres types gardent le plancher de 5 s", func(t *testing.T) {
		raw := []llmRawQuestion{{Type: "SPEEDY", Category: "GEOGRAPHY", Question: "Q ?", Answer: "R", Time: 5, Difficulty: "Facile"}}
		valid, _ := validateGeneratedQuestions(raw, intrusGenCategories, intrusGenDifficulties, 200)
		if len(valid) != 1 || valid[0].Time != 5 {
			t.Fatalf("SPEEDY TIME 5 inchangé, got %+v", valid)
		}
	})
}

func itoa(n int) string { return strconv.Itoa(n) }

// --- Mappage vers question.json et relecture par le modèle ---------------------------------------------------------

func TestIntrusGen334_Mapping_RoundTripsThroughTheModel_AndPassesTheSharedValidator(t *testing.T) {
	for _, provider := range providersUnderTest {
		t.Run(provider, func(t *testing.T) {
			valid, _ := generateFromFixture(t, provider, "valid_trim")
			m := mapGeneratedQuestion(valid[0], "gen-1", 3)
			if m["TYPE"] != "INTRUS" || m["QUESTION"] != "Capitales européennes" {
				t.Fatalf("TYPE / QUESTION : %v %v", m["TYPE"], m["QUESTION"])
			}
			// aucun réglage de jeu écrit : SOLO, face visible, sans option (§11.4)
			for _, k := range []string{"INTRUS_MODE", "INTRUS_DISPLAY", "INTRUS_MEMORIZE_DURATION", "INTRUS_SUDDEN_DEATH", "INTRUS_RESET", "INTRUS_WRONG_PENALTY"} {
				if _, has := m[k]; has {
					t.Errorf("%s ne doit pas être écrit par la génération", k)
				}
			}
			raw, _ := json.Marshal(m)
			var q game.Question
			if err := json.Unmarshal(raw, &q); err != nil {
				t.Fatal(err)
			}
			if q.Type != game.QuestionTypeIntrus || len(q.IntrusItems) != 5 {
				t.Fatalf("relue : %+v", q)
			}
			for i, it := range q.IntrusItems {
				if want := "i" + string(rune('1'+i)); it.ID != want {
					t.Errorf("ID %d = %q, attendu %q (i1…iN dans l'ordre reçu)", i, it.ID, want)
				}
				if it.Text != strings.TrimSpace(it.Text) || it.Text == "" || it.Image != "" {
					t.Errorf("texte trimé et sans image attendu : %+v", it)
				}
			}
			if len(q.IntrusWrong) != 1 || q.IntrusWrong[0] != "i5" {
				t.Fatalf("INTRUS_WRONG = %v (Sydney = i5)", q.IntrusWrong)
			}
			if e := game.ValidateIntrusContent(game.IntrusContent{Items: q.IntrusItems, Wrong: q.IntrusWrong}); e != nil {
				t.Fatalf("la question mappée doit passer le validateur partagé : %v", e)
			}
			if q.IntrusEffectiveMode() != "SOLO" || q.IntrusHidden() || q.IntrusTime() != 90 {
				t.Errorf("défauts de jeu : mode=%s hidden=%v time=%d", q.IntrusEffectiveMode(), q.IntrusHidden(), q.IntrusTime())
			}
			// points par difficulté (speedyOrQCMPoints), par bonne réponse
			if q.Points != "20" {
				t.Errorf("POINTS = %q, attendu 20 (Moyen)", q.Points)
			}
			// aller-retour : la relecture sérialisée redonne les mêmes champs INTRUS
			again, _ := json.Marshal(q)
			var back game.Question
			if err := json.Unmarshal(again, &back); err != nil || len(back.IntrusItems) != 5 || back.IntrusWrong[0] != "i5" {
				t.Fatalf("aller-retour : %v %+v", err, back)
			}
		})
	}
}

// --- Lot mixte : une question invalide n'empêche pas les autres ---------------------------------------------------

func TestIntrusGen334_MixedBatch_InvalidIntrusSkippedOthersKept(t *testing.T) {
	for _, provider := range providersUnderTest {
		t.Run(provider, func(t *testing.T) {
			valid, reasons := generateFromFixture(t, provider, "mixed_batch")
			if len(valid) != 2 || valid[0].Type != "SPEEDY" || valid[1].Type != "INTRUS" {
				t.Fatalf("SPEEDY et INTRUS valides conservées : %+v", valid)
			}
			if len(reasons) != 1 || !strings.HasPrefix(reasons[0], "INTRUS: "+game.IntrusErrItemCount+": ") {
				t.Fatalf("un seul motif INTRUS_ITEM_COUNT attendu : %v", reasons)
			}
			sp := mapGeneratedQuestion(valid[0], "a", 1)
			if sp["TYPE"] != "SPEEDY" || sp["ANSWER"] != "Rome" {
				t.Errorf("le mappage SPEEDY est inchangé : %v", sp)
			}
			if _, has := sp["INTRUS_ITEMS"]; has {
				t.Error("une question SPEEDY ne porte aucun champ INTRUS")
			}
		})
	}
}

// --- Requête : la clé INTRUS est acceptée dans la répartition ------------------------------------------------------

func TestIntrusGen334_RequestAcceptsIntrusInDistribution(t *testing.T) {
	s, _ := setupTestHTTPServer(t)
	if !stringInSlice(generableQuestionTypes, "INTRUS") {
		t.Fatal("INTRUS doit figurer dans generableQuestionTypes")
	}
	for _, forbidden := range []string{"RAFALE", "ENTRACTE", "ROUE", "PICTO", "RAFALE_PICTO"} {
		if stringInSlice(generableQuestionTypes, forbidden) {
			t.Errorf("%s ne doit pas être générable", forbidden)
		}
	}
	req := baseMemotionPlusPromptRequest()
	req.Distribution = map[string]int{"INTRUS": 100}
	if msg := s.validateGenerateRequest(&req, validAIConfig()); msg != "" {
		t.Fatalf("requête INTRUS 100 %% refusée : %s", msg)
	}
	req.Distribution = map[string]int{"SPEEDY": 50, "INTRUS": 50}
	if msg := s.validateGenerateRequest(&req, validAIConfig()); msg != "" {
		t.Fatalf("répartition mixte refusée : %s", msg)
	}
}

// --- Prompt : bloc INTRUS seulement si demandé ----------------------------------------------------------------------

func TestIntrusGen334_Prompt_BlockOnlyWhenRequested(t *testing.T) {
	s, _ := setupTestHTTPServer(t)
	req := baseMemotionPlusPromptRequest()

	req.Distribution = map[string]int{"INTRUS": 100}
	with := s.buildGenerationPrompt(req, 10, nil)
	for _, want := range []string{`TYPE="INTRUS"`, "INTRUS_ITEMS", "WRONG", "SANS AMBIGUÏTÉ", "40 caractères", "60 à 180"} {
		if !strings.Contains(with, want) {
			t.Errorf("prompt INTRUS sans %q", want)
		}
	}
	req.Distribution = map[string]int{"SPEEDY": 100}
	without := s.buildGenerationPrompt(req, 10, nil)
	if strings.Contains(without, "INTRUS") {
		t.Error("le prompt ne mentionne pas INTRUS quand il n'est pas demandé")
	}
	req.Distribution = map[string]int{"SPEEDY": 100, "INTRUS": 0}
	if strings.Contains(s.buildGenerationPrompt(req, 10, nil), "INTRUS_ITEMS") {
		t.Error("INTRUS à 0 % : aucun bloc")
	}
	req.Distribution = map[string]int{"SPEEDY": 60, "INTRUS": 40}
	mixed := s.buildGenerationPrompt(req, 10, nil)
	if !strings.Contains(mixed, "INTRUS_ITEMS") || !strings.Contains(mixed, "SPEEDY") {
		t.Error("prompt mixte : les deux consignes")
	}
}

// --- Schéma : variante INTRUS compatible avec le mode strict de Groq, autres variantes inchangées -------------------

func intrusVariant(t *testing.T, schema map[string]any) map[string]any {
	t.Helper()
	items := schema["properties"].(map[string]any)["questions"].(map[string]any)["items"].(map[string]any)
	any1, _ := items["anyOf"].([]any)
	for _, v := range any1 {
		vm := v.(map[string]any)
		if tp, ok := vm["properties"].(map[string]any)["TYPE"].(map[string]any); ok {
			if e, _ := tp["enum"].([]any); len(e) == 1 && e[0] == "INTRUS" {
				return vm
			}
			if tp["const"] == "INTRUS" {
				return vm
			}
		}
	}
	return nil
}

// walkObjects calls f on every JSON-schema node that declares properties.
func walkObjects(node any, path string, f func(path string, obj map[string]any)) {
	switch n := node.(type) {
	case map[string]any:
		if _, ok := n["properties"]; ok {
			f(path, n)
		}
		for k, v := range n {
			walkObjects(v, path+"/"+k, f)
		}
	case []any:
		for i, v := range n {
			walkObjects(v, path+"/"+itoa(i), f)
		}
	}
}

func TestIntrusGen334_Schema_StrictGroqCompatible(t *testing.T) {
	for _, adapt := range []string{"anthropic", "groq"} {
		t.Run(adapt, func(t *testing.T) {
			sch := buildQuestionSchema(intrusGenCategories, intrusGenDifficulties, []string{"INTRUS"})
			if adapt == "groq" {
				sch = (&groqProvider{}).AdaptSchema(sch)
			}
			v := intrusVariant(t, sch)
			if v == nil {
				t.Fatal("variante INTRUS absente du schéma alors qu'elle est demandée")
			}
			props := v["properties"].(map[string]any)
			it, ok := props["INTRUS_ITEMS"].(map[string]any)
			if !ok || it["type"] != "array" {
				t.Fatalf("INTRUS_ITEMS doit être un tableau : %v", props["INTRUS_ITEMS"])
			}
			item := it["items"].(map[string]any)
			iprops := item["properties"].(map[string]any)
			if len(iprops) != 2 || iprops["TEXT"] == nil || iprops["WRONG"] == nil {
				t.Fatalf("items = {TEXT, WRONG} seulement (aucun identifiant) : %v", iprops)
			}
			if iprops["TEXT"].(map[string]any)["type"] != "string" || iprops["WRONG"].(map[string]any)["type"] != "boolean" {
				t.Errorf("types TEXT / WRONG : %v", iprops)
			}
			// mode strict : additionalProperties false et tout required à chaque niveau objet de la variante
			walkObjects(v, "INTRUS", func(path string, obj map[string]any) {
				if obj["additionalProperties"] != false {
					t.Errorf("%s : additionalProperties doit valoir false", path)
				}
				req, _ := obj["required"].([]any)
				if req == nil {
					if rs, ok := obj["required"].([]string); ok {
						for _, r := range rs {
							req = append(req, r)
						}
					}
				}
				for p := range obj["properties"].(map[string]any) {
					found := false
					for _, r := range req {
						if r == p {
							found = true
						}
					}
					if !found {
						t.Errorf("%s : la propriété %q doit être dans required", path, p)
					}
				}
			})
			// aucune borne inapplicable en strict
			raw, _ := json.Marshal(v)
			for _, banned := range []string{"minItems", "maxItems", "maxLength", "minLength", `"minimum"`, `"maximum"`, `"ID"`} {
				if strings.Contains(string(raw), banned) {
					t.Errorf("la variante INTRUS contient %s (inapplicable en mode strict)", banned)
				}
			}
			// le TIME est celui de la variante commune (une valeur libre, le serveur clampe)
			if props["TIME"] == nil || props["QUESTION"] == nil || props["CATEGORY"] == nil || props["DIFFICULTY"] == nil {
				t.Errorf("champs communs absents : %v", props)
			}
		})
	}
	// la racine reste compatible strict : un objet {questions: [...]}, pas de anyOf à la racine
	sch := buildQuestionSchema(intrusGenCategories, intrusGenDifficulties, []string{"INTRUS"})
	if _, rootAnyOf := sch["anyOf"]; rootAnyOf || sch["type"] != "object" {
		t.Errorf("racine non-anyOf attendue : %v", sch["type"])
	}
}

func TestIntrusGen334_Schema_AbsentWhenNotRequested(t *testing.T) {
	for _, set := range [][]string{{"SPEEDY"}, {"SPEEDY", "QCM", "MEMORY"}, {"MEMOTION", "MEMOTION_PLUS", "ARDOISE"}} {
		sch := buildQuestionSchema(intrusGenCategories, intrusGenDifficulties, set)
		if intrusVariant(t, sch) != nil {
			t.Errorf("variante INTRUS présente pour %v alors qu'elle n'est pas demandée", set)
		}
		if raw, _ := json.Marshal(sch); strings.Contains(string(raw), "INTRUS") {
			t.Errorf("le schéma de %v mentionne INTRUS", set)
		}
	}
}

// Non-régression : les variantes des types déjà générables sont inchangées OCTET POUR OCTET par rapport au schéma
// enregistré avant le LOT-3 (testdata/ai/schema_golden_pre_intrus.json), côté Anthropic et côté Groq.
func TestIntrusGen334_Schema_OtherVariantsByteIdentical(t *testing.T) {
	raw, err := os.ReadFile(filepath.Join("testdata", "ai", "schema_golden_pre_intrus.json"))
	if err != nil {
		t.Fatal(err)
	}
	golden := map[string]json.RawMessage{}
	if err := json.Unmarshal(raw, &golden); err != nil {
		t.Fatal(err)
	}
	types := []string{"SPEEDY", "QCM", "MEMORY", "MEMOTION", "MEMOTION_PLUS", "ARDOISE"}
	sets := map[string][]string{"ALL": types, "SPEEDY+QCM": {"SPEEDY", "QCM"}}
	for _, ty := range types {
		sets[ty] = []string{ty}
	}
	for name, set := range sets {
		sch := buildQuestionSchema(intrusGenCategories, intrusGenDifficulties, set)
		got, _ := json.Marshal(sch)
		var a, b any
		json.Unmarshal(golden[name], &a)
		json.Unmarshal(got, &b)
		ga, _ := json.Marshal(a)
		gb, _ := json.Marshal(b)
		if string(ga) != string(gb) {
			t.Errorf("schéma %s modifié par le LOT-3 (variantes existantes)", name)
		}
		g, _ := json.Marshal((&groqProvider{}).AdaptSchema(buildQuestionSchema(intrusGenCategories, intrusGenDifficulties, set)))
		var gc, gd any
		json.Unmarshal(golden["groq:"+name], &gc)
		json.Unmarshal(g, &gd)
		gca, _ := json.Marshal(gc)
		gdb, _ := json.Marshal(gd)
		if string(gca) != string(gdb) {
			t.Errorf("schéma Groq %s modifié par le LOT-3", name)
		}
	}
	t.Run("ajouter INTRUS n'altère pas les variantes voisines", func(t *testing.T) {
		with := buildQuestionSchema(intrusGenCategories, intrusGenDifficulties, append(append([]string{}, types...), "INTRUS"))
		items := with["properties"].(map[string]any)["questions"].(map[string]any)["items"].(map[string]any)["anyOf"].([]any)
		if len(items) != len(types)+1 {
			t.Fatalf("%d variantes, attendu %d", len(items), len(types)+1)
		}
		var base map[string]any
		json.Unmarshal(golden["ALL"], &base)
		baseItems := base["properties"].(map[string]any)["questions"].(map[string]any)["items"].(map[string]any)["anyOf"].([]any)
		for i, v := range baseItems {
			x, _ := json.Marshal(v)
			y, _ := json.Marshal(items[i])
			if string(x) != string(y) {
				t.Errorf("variante %d modifiée par l'ajout d'INTRUS", i)
			}
		}
	})
}
