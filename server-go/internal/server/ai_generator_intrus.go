package server

import (
	"fmt"
	"strings"

	"buzzcontrol/internal/game"
)

// AI generation of INTRUS questions — LOT-3 (#334), contracts/intrus.md §11 (rév. 9). The generation only produces
// the content of a question (theme, propositions with their key, timer, category, difficulty); every game setting
// is left absent (SOLO, face up, no option). Hooks in ai_generator.go are limited to the type list, the schema
// variant, the validation switch, the mapping and the prompt block; the rules themselves are never rewritten here
// (game.ValidateIntrusContent is the one shared with the upload).

// intrusGenMinTime is the floor of the timer of a generated INTRUS question (contract §11.3): a 5 s round would
// make the grid unplayable. Other types keep the common [5, 300] clamp.
const intrusGenMinTime = 30

// llmIntrusItem is one proposition as the model returns it: the text and whether it is an odd one out. The model
// never handles an identifier (the server assigns i1…iN).
type llmIntrusItem struct {
	Text  string `json:"TEXT"`
	Wrong bool   `json:"WRONG"`
}

// intrusItemsSchema is the INTRUS_ITEMS property of the INTRUS variant: strict-mode compatible (Groq, leçon #142):
// additionalProperties false on the items, every property required, no minItems/maxItems/maxLength.
func intrusItemsSchema() map[string]any {
	return map[string]any{
		"type": "array",
		"items": map[string]any{
			"type":                 "object",
			"additionalProperties": false,
			"required":             []string{"TEXT", "WRONG"},
			"properties": map[string]any{
				"TEXT":  map[string]any{"type": "string"},
				"WRONG": map[string]any{"type": "boolean"},
			},
		},
	}
}

// intrusContentFromLLM converts a raw generated question into the content checked by the shared validator: texts
// trimmed, IDs i1…iN in the received order, Wrong = IDs of the WRONG items, no mode / display.
func intrusContentFromLLM(items []llmIntrusItem) (game.IntrusContent, []game.IntrusItem) {
	out := make([]game.IntrusItem, len(items))
	var wrong []string
	for i, it := range items {
		out[i] = game.IntrusItem{ID: fmt.Sprintf("i%d", i+1), Text: strings.TrimSpace(it.Text)}
		if it.Wrong {
			wrong = append(wrong, out[i].ID)
		}
	}
	return game.IntrusContent{Items: out, Wrong: wrong}, out
}

// validateGeneratedIntrus returns the reason of the first refusal ("INTRUS: <CODE>: <message>"), or "" if valid.
func validateGeneratedIntrus(items []llmIntrusItem) string {
	c, _ := intrusContentFromLLM(items)
	if bad := game.ValidateIntrusContent(c); bad != nil {
		return "INTRUS: " + bad.Error()
	}
	return ""
}

// mapGeneratedIntrus adds the INTRUS fields to the question map (TYPE, TIME, POINTS_TARGET… are set by the caller).
func mapGeneratedIntrus(question map[string]interface{}, q llmRawQuestion) {
	c, items := intrusContentFromLLM(q.IntrusItems)
	outItems := make([]map[string]interface{}, len(items))
	for i, it := range items {
		outItems[i] = map[string]interface{}{"ID": it.ID, "TEXT": it.Text}
	}
	question["ANSWER"] = ""
	question["POINTS"] = speedyOrQCMPoints(q.Difficulty)
	question["INTRUS_ITEMS"] = outItems
	question["INTRUS_WRONG"] = c.Wrong
}

// writeIntrusPromptBlock is the conditional prompt block (contract §11.5), written only when INTRUS is requested.
func writeIntrusPromptBlock(b *strings.Builder) {
	b.WriteString("\nFormat détaillé pour TYPE=\"INTRUS\" (une grille de propositions dont certaines sont des intrus) :\n")
	b.WriteString("- QUESTION est un thème précis (ex: \"Planètes du système solaire\"). INTRUS_ITEMS contient de 6 à 10 propositions de préférence (4 à 12 permis, sinon la question est rejetée), chacune {TEXT, WRONG}.\n")
	b.WriteString("- WRONG=false pour une bonne réponse (liée au thème), WRONG=true pour un intrus. Au moins une bonne réponse ET au moins un intrus ; environ un tiers d'intrus.\n")
	b.WriteString("- Les intrus doivent être plausibles mais SANS AMBIGUÏTÉ : aucune proposition ne doit pouvoir être défendue comme liée au thème si WRONG=true, ni une bonne réponse comme étrangère au thème.\n")
	b.WriteString("- TEXT : 40 caractères au plus, courts, sans doublon (même à la casse ou aux accents près). N'invente aucun identifiant.\n")
	b.WriteString("- TIME : de 60 à 180 secondes selon le nombre de propositions et la difficulté.\n")
}
