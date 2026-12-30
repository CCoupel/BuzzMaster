package server

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

func intrusRaw(time int, items ...llmIntrusItem) llmRawQuestion {
	return llmRawQuestion{Type: "INTRUS", Category: "C", Difficulty: "Moyen", Question: "Planètes", Time: time, IntrusItems: items}
}

func goodItems() []llmIntrusItem {
	return []llmIntrusItem{{"Mars", false}, {"Vénus", false}, {"Terre", false}, {"Lune", true}}
}

func TestIntrusGen_ValidAndTimeClamp(t *testing.T) {
	cases := []struct{ in, want int }{{5, 30}, {0, 30}, {29, 30}, {120, 120}, {900, 300}}
	for _, c := range cases {
		valid, reasons := validateGeneratedQuestions([]llmRawQuestion{intrusRaw(c.in, goodItems()...)}, []string{"C"}, []string{"Moyen"}, 10)
		if len(valid) != 1 || len(reasons) != 0 || valid[0].Time != c.want {
			t.Fatalf("TIME %d: valid=%d reasons=%v time=%d, want %d", c.in, len(valid), reasons, firstTime(valid), c.want)
		}
	}
	// other types keep [5, 300]
	sp := llmRawQuestion{Type: "SPEEDY", Category: "C", Difficulty: "Moyen", Question: "Q", Answer: "A", Time: 5}
	if v, _ := validateGeneratedQuestions([]llmRawQuestion{sp}, []string{"C"}, []string{"Moyen"}, 10); len(v) != 1 || v[0].Time != 5 {
		t.Fatalf("SPEEDY TIME must stay 5: %+v", v)
	}
}

func firstTime(v []llmRawQuestion) int {
	if len(v) == 0 {
		return -1
	}
	return v[0].Time
}

func TestIntrusGen_RefusalReasons(t *testing.T) {
	long := strings.Repeat("x", 41)
	cases := map[string]struct {
		items []llmIntrusItem
		code  string
	}{
		"no odd one":     {[]llmIntrusItem{{"a", false}, {"b", false}, {"c", false}, {"d", false}}, "INTRUS_WRONG_COUNT"},
		"no good answer": {[]llmIntrusItem{{"a", true}, {"b", true}, {"c", true}, {"d", true}}, "INTRUS_WRONG_COUNT"},
		"accented dup":   {[]llmIntrusItem{{"Été", false}, {"ete", false}, {"c", true}, {"d", false}}, "INTRUS_ITEM_DUPLICATE"},
		"41 chars":       {[]llmIntrusItem{{long, false}, {"b", false}, {"c", true}, {"d", false}}, "INTRUS_ITEM_LENGTH"},
		"3 items":        {[]llmIntrusItem{{"a", false}, {"b", false}, {"c", true}}, "INTRUS_ITEM_COUNT"},
		"13 items":       {append(goodItems(), []llmIntrusItem{{"e", false}, {"f", false}, {"g", false}, {"h", false}, {"i", false}, {"j", false}, {"k", false}, {"l", false}, {"m", true}}...), "INTRUS_ITEM_COUNT"},
		"blank text":     {[]llmIntrusItem{{"  ", false}, {"b", false}, {"c", true}, {"d", false}}, "INTRUS_ITEM_LENGTH"},
	}
	for name, c := range cases {
		valid, reasons := validateGeneratedQuestions([]llmRawQuestion{intrusRaw(60, c.items...)}, []string{"C"}, []string{"Moyen"}, 10)
		if len(valid) != 0 || len(reasons) != 1 || !strings.HasPrefix(reasons[0], "INTRUS: "+c.code+": ") {
			t.Errorf("%s: valid=%d reasons=%v, want prefix INTRUS: %s:", name, len(valid), reasons, c.code)
		}
	}
}

func TestIntrusGen_Mapping(t *testing.T) {
	q := intrusRaw(60, llmIntrusItem{" Mars ", false}, llmIntrusItem{"Vénus", false}, llmIntrusItem{"Terre", false}, llmIntrusItem{"Lune", true})
	q.Difficulty = "Difficile"
	m := mapGeneratedQuestion(q, "q-1", 3)
	if m["TYPE"] != "INTRUS" || m["TIME"] != "60" || m["POINTS"] != "30" || m["QUESTION"] != "Planètes" {
		t.Fatalf("base fields: %v", m)
	}
	items := m["INTRUS_ITEMS"].([]map[string]interface{})
	if len(items) != 4 || items[0]["ID"] != "i1" || items[0]["TEXT"] != "Mars" || items[3]["ID"] != "i4" {
		t.Fatalf("items: %v", items)
	}
	if _, has := items[0]["IMAGE"]; has {
		t.Fatal("no IMAGE expected")
	}
	if !reflect.DeepEqual(m["INTRUS_WRONG"], []string{"i4"}) {
		t.Fatalf("INTRUS_WRONG: %v", m["INTRUS_WRONG"])
	}
	for _, k := range []string{"INTRUS_MODE", "INTRUS_DISPLAY", "INTRUS_MEMORIZE_DURATION", "INTRUS_SUDDEN_DEATH", "INTRUS_RESET", "INTRUS_WRONG_PENALTY"} {
		if _, has := m[k]; has {
			t.Errorf("%s must be absent", k)
		}
	}
}

func TestIntrusGen_SchemaStrictAndConditional(t *testing.T) {
	with := buildQuestionSchema([]string{"C"}, []string{"Moyen"}, []string{"INTRUS"})
	raw, _ := json.Marshal(with)
	s := string(raw)
	for _, banned := range []string{"minItems", "maxItems", "maxLength"} {
		if strings.Contains(s, banned) {
			t.Errorf("strict schema must not contain %s", banned)
		}
	}
	branches := with["properties"].(map[string]any)["questions"].(map[string]any)["items"].(map[string]any)["anyOf"].([]any)
	if len(branches) != 1 {
		t.Fatalf("one branch expected, got %d", len(branches))
	}
	b := branches[0].(map[string]any)
	if b["additionalProperties"] != false {
		t.Fatal("branch additionalProperties must be false")
	}
	req := b["required"].([]string)
	if !stringInSlice(req, "INTRUS_ITEMS") || !stringInSlice(req, "TYPE") {
		t.Fatalf("required: %v", req)
	}
	items := b["properties"].(map[string]any)["INTRUS_ITEMS"].(map[string]any)["items"].(map[string]any)
	if items["additionalProperties"] != false || !reflect.DeepEqual(items["required"], []string{"TEXT", "WRONG"}) {
		t.Fatalf("items must be strict: %v", items)
	}
	// not requested: the other schemas do not mention INTRUS at all
	without, _ := json.Marshal(buildQuestionSchema([]string{"C"}, []string{"Moyen"}, []string{"SPEEDY", "QCM", "MEMORY", "MEMOTION", "MEMOTION_PLUS", "ARDOISE"}))
	if strings.Contains(string(without), "INTRUS") {
		t.Error("INTRUS must not appear in a schema built without it")
	}
}

func TestIntrusGen_PromptBlockConditional(t *testing.T) {
	server, _ := setupTestHTTPServer(t)
	base := generateQuestionsRequest{Theme: "T", Populations: []string{"Adulte (18-64 ans)"}, Language: "Français", Difficulties: []string{"Moyen"}, Categories: []string{"C"}}
	on := base
	on.Distribution = map[string]int{"SPEEDY": 50, "INTRUS": 50}
	if p := server.buildGenerationPrompt(on, 5, nil); !strings.Contains(p, "TYPE=\"INTRUS\"") || !strings.Contains(p, "WRONG=true") {
		t.Errorf("INTRUS block expected:\n%s", p)
	}
	off := base
	off.Distribution = map[string]int{"SPEEDY": 100, "INTRUS": 0}
	if p := server.buildGenerationPrompt(off, 5, nil); strings.Contains(p, "WRONG=true") || strings.Contains(p, "INTRUS_ITEMS") {
		t.Errorf("no INTRUS block expected:\n%s", p)
	}
}

func TestIntrusGen_DistributionAcceptsIntrus(t *testing.T) {
	if !stringInSlice(generableQuestionTypes, "INTRUS") {
		t.Fatal("INTRUS must be generable")
	}
}
