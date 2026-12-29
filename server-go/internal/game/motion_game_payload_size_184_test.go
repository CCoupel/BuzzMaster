// Tests for #184 — mesure du nœud "GAME" (Risque R1 du plan
// `_work/reports/plan-memotion-v700-20260821.md`), assignée à B-T1
// explicitement (dev-backend l'a signalée hors périmètre B-B* dans son
// handoff, `_work/handoff/dev-backend-20260821-163800.md`).
//
// Réduction du problème "comparer à une référence v6.5.2" : un diff des
// champs de GameState entre v6.5.2 (`git show d2d8479:server-go/internal/
// game/models.go`, le tag de release juste avant ce milestone) et l'état
// courant montre EXACTEMENT un champ nouveau et toujours sérialisé —
// `MotionActive MotionActive `json:"MEMOTION_ACTIVE"“, inséré entre
// MotionCurrentTeamColor et VirtualPlayerCount. MotionSubPhase/
// MotionCardStates ont changé de TYPE Go (string → MotionSubPhase/
// MotionCardState) mais pas de FORME JSON (mêmes chaînes) ; l'embarquement
// TypedContent est prouvé octet-identique pour les données existantes par
// models_roundtrip_test.go (B-B1). Donc "comparer au v6.5.2" se réduit
// exactement à : que coûte MEMOTION_ACTIVE sur le fil — pas besoin de
// reconstruire un second binaire pour l'isoler.
//
// Run: go test ./internal/game/... -run 184_GamePayload -v
//
// #187 (v7.1.0, contract §10.1) split the old single
// Test184_GamePayload_MotionActiveAbsoluteBound — which measured a
// map[string]interface{} literal written by hand, byte-identical to a QCM
// STATE by luck rather than by construction — into one bound PER nestable
// type (SPEEDY/QCM/MEMORY below), each measured on the STATE actually
// produced by the engine driving a real flip/tick sequence. A MEMORY grid
// is the type that would have silently blown past the old single bound
// without ever failing it.
package game

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func loadFixtureQuestion184GamePayload(t *testing.T, id string) *Question {
	t.Helper()
	path := filepath.Join("..", "..", "data", "files", "questions", id, "question.json")
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("impossible de lire la fixture %s : %v", path, err)
	}
	var q Question
	if err := json.Unmarshal(raw, &q); err != nil {
		t.Fatalf("impossible de décoder la fixture %s : %v", path, err)
	}
	return &q
}

// Test184_GamePayload_MotionActiveCostConstantAcrossCardCount exerce le vrai
// chemin moteur (SelectMotionCard) sur la plus petite (4 cartes, fixture 14)
// et la plus grande (20 cartes, fixture 85) question MEMOTION réelle du
// dépôt, et exige un MEMOTION_ACTIVE de taille IDENTIQUE dans les deux cas —
// c'est la preuve exécutable de la revendication de conception de R1 : « un
// emplacement unique, pas une carte indexée par ID ». Une régression future
// qui ferait dépendre MEMOTION_ACTIVE du nombre de cartes (ex: le transformer
// en map indexée) ferait échouer ce test immédiatement.
func Test184_GamePayload_MotionActiveCostConstantAcrossCardCount(t *testing.T) {
	sizeFor := func(fixtureID string) int {
		q := loadFixtureQuestion184GamePayload(t, fixtureID)
		e := NewEngine()
		startMEMOTION(t, e, q.ID, q)
		cardID := q.MotionCards[0].ID
		if err := e.SelectMotionCard(cardID); err != nil {
			t.Fatalf("fixture %s : SelectMotionCard(%s) : %v", fixtureID, cardID, err)
		}
		defer e.Stop()

		raw, err := json.Marshal(e.state.MotionActive)
		if err != nil {
			t.Fatalf("fixture %s : marshal MotionActive : %v", fixtureID, err)
		}
		return len(raw)
	}

	size4 := sizeFor("14")  // 4 cartes
	size20 := sizeFor("85") // 20 cartes

	if size4 != size20 {
		t.Errorf("MEMOTION_ACTIVE dépend du nombre de cartes de la question (4 cartes → %d octets, "+
			"20 cartes → %d octets) — R1 exige un emplacement unique, pas un coût qui grandit avec N",
			size4, size20)
	}
}

// Test184_GamePayload_MotionActiveAbsoluteBound_SPEEDY borne le coût de
// MEMOTION_ACTIVE pour une carte SPEEDY (STATE toujours vide — aucun
// handler de type n'y écrit rien) — état réellement produit par le moteur,
// pas un littéral écrit à la main (§10.1).
func Test184_GamePayload_MotionActiveAbsoluteBound_SPEEDY(t *testing.T) {
	e := NewEngine()
	q := makeMotionQuestion("mq-bound-speedy", []MotionCard{
		{ID: "mc-1", RectoTheme: "T", Difficulty: 1},
	}, "SOLO")
	startMEMOTION(t, e, "mq-bound-speedy", q)
	defer e.Stop()

	if err := e.SelectMotionCard("mc-1"); err != nil {
		t.Fatalf("SelectMotionCard: %v", err)
	}

	raw, err := json.Marshal(e.state.MotionActive)
	if err != nil {
		t.Fatalf("marshal MotionActive : %v", err)
	}
	const bound = 80
	if len(raw) > bound {
		t.Errorf("MEMOTION_ACTIVE (SPEEDY) = %d octets (%s), attendu < %d", len(raw), raw, bound)
	}
}

// Test184_GamePayload_MotionActiveAbsoluteBound_QCM borne le coût de
// MEMOTION_ACTIVE pour une carte QCM.
//
// #279 (LOT-6) : une carte n'a plus d'indices, le moteur n'écrit donc plus
// jamais QCM_INVALIDATED dans le STATE d'une carte QCM — le cas « 2 indices
// produits par le tick » n'existe plus. On garde la garde de taille sur le
// pire état qu'un STATE de carte QCM pourrait encore porter (2 couleurs
// invalidées, injectées directement : ancienne donnée / futur type), plus le
// cas réel produit par le moteur (STATE vide).
func Test184_GamePayload_MotionActiveAbsoluteBound_QCM(t *testing.T) {
	e := NewEngine()
	card := MotionCard{
		ID:         "mc-qcm",
		Type:       QuestionTypeQCM,
		RectoTheme: "T",
		Difficulty: 1,
		TypedContent: TypedContent{
			QCMAnswers: &QCMAnswers{Red: "a", Green: "b", Yellow: "c", Blue: "d"},
			QCMCorrect: "GREEN",
		},
	}
	q := makeMotionQuestion("mq-bound-qcm", []MotionCard{card}, "SOLO")
	startMEMOTION(t, e, "mq-bound-qcm", q)
	defer e.Stop()

	if err := e.SelectMotionCard("mc-qcm"); err != nil {
		t.Fatalf("SelectMotionCard: %v", err)
	}
	if err := e.FlipMotionCard(); err != nil {
		t.Fatalf("FlipMotionCard: %v", err)
	}

	const bound = 200 // mesuré ~90 octets pour 2 couleurs invalidées ; marge large
	measure := func(label string) {
		raw, err := json.Marshal(e.state.MotionActive)
		if err != nil {
			t.Fatalf("marshal MotionActive : %v", err)
		}
		if len(raw) > bound {
			t.Errorf("MEMOTION_ACTIVE (QCM, %s) = %d octets (%s), attendu < %d — coût d'un seul état de type censé rester petit",
				label, len(raw), raw, bound)
		}
	}

	// État réel produit par le moteur après des tics : STATE sans indices.
	e.mu.Lock()
	e.state.CurrentTime = 21
	e.state.Delay = 100
	e.mu.Unlock()
	for i := 0; i < 20; i++ {
		e.processMotionCardTick()
	}
	measure("état produit par le moteur")

	// Pire cas théorique : 2 couleurs invalidées injectées directement.
	e.mu.Lock()
	e.state.MotionActive.State = map[string]interface{}{"QCM_INVALIDATED": []string{"RED", "YELLOW"}}
	e.mu.Unlock()
	measure("2 indices injectés")
}

// Test184_GamePayload_MotionActiveAbsoluteBound_MEMORY borne le coût de
// MEMOTION_ACTIVE pour une carte MEMORY (#187, v7.1.0) dans son pire cas
// réaliste en cours de manche : 2 cartes retournées, N paires déjà
// trouvées, quelques erreurs — état produit par le vrai moteur
// (FlipMotionMemoryCard), jamais par un littéral écrit à la main. C'est
// précisément le cas que l'ancien test (borné sur un littéral QCM) ne
// pouvait pas détecter : #187 §10.1.
//
// Borne dédiée, plus large que celle de SPEEDY/QCM : une grille MEMORY
// porte structurellement plus de données (les ID de paires trouvées croissent
// avec le nombre de paires de la carte) qu'une liste de couleurs QCM
// invalidées — écraser une borne commune jusqu'à l'englober la viderait de
// son sens (contract §10.1).
func Test184_GamePayload_MotionActiveAbsoluteBound_MEMORY(t *testing.T) {
	e := NewEngine()
	card := memoryMotionCard("mc-mem", 3, 8, 0) // pire cas réel : 8 paires (fixture 85's cards go up to this order of magnitude)
	q := makeMotionQuestion("mq-bound-memory", []MotionCard{card}, "SOLO")
	startMEMOTION(t, e, "mq-bound-memory", q)
	defer e.Stop()

	if err := e.SelectMotionCard("mc-mem"); err != nil {
		t.Fatalf("SelectMotionCard: %v", err)
	}
	if err := e.FlipMotionCard(); err != nil {
		t.Fatalf("FlipMotionCard: %v", err)
	}

	// 6 paires trouvées (le pire cas avant complétion, où MEMORY_MATCHED_PAIRS
	// est le plus long possible sans redevenir vide), + 1 tentative ratée qui
	// laisse 2 cartes retournées et incrémente MEMORY_ERRORS — pire mélange
	// réaliste des trois champs de STATE en même temps.
	for pairID := 1; pairID <= 6; pairID++ {
		e.FlipMotionMemoryCard("mc-mem", cardIDFor(pairID, 1))
		e.FlipMotionMemoryCard("mc-mem", cardIDFor(pairID, 2))
	}
	e.FlipMotionMemoryCard("mc-mem", cardIDFor(7, 1))
	e.FlipMotionMemoryCard("mc-mem", cardIDFor(8, 1)) // mismatch → 1 erreur, 2 cartes retournées

	raw, err := json.Marshal(e.state.MotionActive)
	if err != nil {
		t.Fatalf("marshal MotionActive : %v", err)
	}
	const bound = 300 // MEMORY porte structurellement plus que QCM (liste de paires vs liste de couleurs) — borne dédiée, §10.1
	if len(raw) > bound {
		t.Errorf("MEMOTION_ACTIVE (MEMORY) = %d octets (%s), attendu < %d", len(raw), raw, bound)
	}
	t.Logf("MEMOTION_ACTIVE (MEMORY, 6/8 paires + 1 erreur) mesuré : %d octets (borne %d)", len(raw), bound)
}

// Test184_GamePayload_MotionActiveAbsoluteBound_RAFALE borne le coût de
// MEMOTION_ACTIVE pour une carte RAFALE (#217, v9.0.0, contract §14.8) —
// état réellement produit par le moteur (StartRafaleMotionCardRound +
// RafaleValidateCard/InvalidateCard), jamais un littéral écrit à la main
// (§10.1). RAFALE_CURRENT_QUESTION porte un énoncé TEXTE (contrairement à
// QCM/MEMORY, structurellement plus coûteux qu'une liste de couleurs ou de
// paires) + 3 scalaires, et STATE porte 5 scalaires/booléens de plus
// (§14.8) — mais toujours pas de map indexée par équipe (RAFALE_TEAM_*,
// absente en carte, §14.2) — borne dédiée, distincte de celle de QCM,
// dimensionnée pour un énoncé réaliste long (§10.1 : une borne commune trop
// serrée pour un type qui porte du texte le viderait de son sens).
func Test184_GamePayload_MotionActiveAbsoluteBound_RAFALE(t *testing.T) {
	e := NewEngine()
	// Un énoncé volontairement long — pire cas réaliste de longueur de
	// texte. Un réservoir d'UNE seule question garantit (plutôt que de
	// dépendre de l'ordre du tirage stratifié — non déterministe par
	// construction, §7.2) que ce long énoncé est encore
	// RAFALE_CURRENT_QUESTION au moment de la mesure : le round démarre en
	// le tirant (ASKED_COUNT=1), puis un unique RafaleValidateCard épuise
	// le réservoir (ROUND_END) SANS jamais réécrire CURRENT_QUESTION —
	// advanceRafaleCardUnsafe laisse le dernier tirage en place quand le
	// tirage suivant échoue (contract §14.3/engine.go).
	longQuestion := RafaleQuestion{
		Question:   "Quelle est la capitale de ce pays d'Europe de l'Ouest, connue pour sa tour de fer emblématique construite en 1889 ?",
		Category:   CategoryHistory,
		Difficulty: 1,
		Answer:     "Paris",
	}
	seedRafaleReservoir(t, e, []RafaleQuestion{longQuestion})

	card := rafaleMotionCard("mc-bound-rafale", []string{string(CategoryHistory)}, []int{1}, 3, 10)
	startMEMOTIONAtRafaleCardQuestion(t, e, card)
	defer e.Stop()

	// Épuise le réservoir d'un coup — CORRECT_COUNT passe à 1, SUBPHASE →
	// ROUND_END, CURRENT_QUESTION reste le long énoncé (voir commentaire
	// ci-dessus), même chemin moteur que les autres bornes de ce fichier.
	if err := e.RafaleValidateCard(card.ID); err != nil {
		t.Fatalf("RafaleValidateCard: %v", err)
	}

	raw, err := json.Marshal(e.state.MotionActive)
	if err != nil {
		t.Fatalf("marshal MotionActive : %v", err)
	}
	const bound = 600 // énoncé long (118 caractères, mesuré 401 octets) + 3 scalaires + 5 champs STATE — marge large, §14.8
	if len(raw) > bound {
		t.Errorf("MEMOTION_ACTIVE (RAFALE) = %d octets (%s), attendu < %d", len(raw), raw, bound)
	}
	t.Logf("MEMOTION_ACTIVE (RAFALE, énoncé long + 2 avancements) mesuré : %d octets (borne %d)", len(raw), bound)
}

// Test184_GamePayload_GAMENode_MEMOTIONRoundInProgress_Bound mesure la taille
// totale du nœud "GAME" (json.Marshal(GameState), la valeur sérialisée sous
// la clé "GAME" de GameData — internal/game/models.go, GetGameJSON) pour une
// manche MEMOTION réaliste EN COURS : la plus grosse question MEMOTION réelle
// du dépôt (20 cartes, fixture 85), en sous-phase QUESTION (chrono actif,
// MEMOTION_ACTIVE peuplé), avec un mélange d'états de cartes (certaines DONE
// avec gagnant, une en QUESTION, le reste UNPLAYED) — le pire cas observable
// en v7.0.0 pour ce nœud, contrairement aux tests d'engine ci-dessus qui
// n'isolent que MEMOTION_ACTIVE.
//
// Borne : `contracts/vplayer-payload-filter.md` §4.6 documente une mesure de
// référence "~11 Ko" pour ce nœud en MEMOTION (avant #184) — mais en
// conditions réelles de jeu (quiz nommé, thème, notes, arrière-plans, équipes
// avec scores…), tous des champs de GameState sans rapport avec #184 et
// laissés à leur valeur zéro ici pour isoler spécifiquement le coût
// attribuable à MEMOTION. Mesuré ici : 8 195 octets pour le pire cas réel
// (20 cartes, 5 DONE + 1 active), borne 8 704. Depuis v14.0.0 (#332) le nœud
// porte 14 champs INTRUS_* sans `omitempty` (règle du projet : jamais
// d'omission sur GameState), soit 455 octets au repos, y compris pour une
// manche MEMOTION. La borne est un garde contre l'explosion du nœud GAME
// (ex: un futur champ indexé par carte), pas une limite de transport.
func Test184_GamePayload_GAMENode_MEMOTIONRoundInProgress_Bound(t *testing.T) {
	q := loadFixtureQuestion184GamePayload(t, "85") // 20 cartes — le pire cas réel
	e := NewEngine()
	startMEMOTION(t, e, q.ID, q)

	// Mélange d'états réaliste : les 5 premières cartes DONE (avec gagnant
	// alterné), la 6e SELECTED puis flippée en QUESTION (active), le reste
	// UNPLAYED (comportement par défaut d'InitMotionState — rien à faire).
	winners := []string{"Les Bleus", "Les Rouges"}
	for i := 0; i < 5; i++ {
		cardID := q.MotionCards[i].ID
		if err := e.SelectMotionCard(cardID); err != nil {
			t.Fatalf("SelectMotionCard(%s) : %v", cardID, err)
		}
		// DoneMotionCard depuis SELECTED annule (retour UNPLAYED) — il faut
		// être en QUESTION ou REVEAL pour que la carte passe réellement DONE.
		if err := e.FlipMotionCard(); err != nil {
			t.Fatalf("FlipMotionCard(%s) : %v", cardID, err)
		}
		if _, _, err := e.DoneMotionCard(cardID, winners[i%2], 1); err != nil {
			t.Fatalf("DoneMotionCard(%s) : %v", cardID, err)
		}
	}
	activeCardID := q.MotionCards[5].ID
	if err := e.SelectMotionCard(activeCardID); err != nil {
		t.Fatalf("SelectMotionCard(%s) : %v", activeCardID, err)
	}
	if err := e.FlipMotionCard(); err != nil {
		t.Fatalf("FlipMotionCard() : %v", err)
	}
	defer e.Stop()

	raw, err := json.Marshal(&e.state)
	if err != nil {
		t.Fatalf("marshal GameState (nœud GAME) : %v", err)
	}

	// v14.0.0 (#332): 8 Ko → 8,5 Ko. Les 14 champs INTRUS_* de GameState (noms imposés par contracts/intrus.md, pas
	// d'omitempty — règle projet) coûtent 455 octets même au repos : 7 740 octets avant INTRUS, 8 195 après.
	const boundBytes = 8704 // 8,5 Ko — voir justification dans le commentaire de la fonction et ci-dessus
	if len(raw) > boundBytes {
		t.Errorf("nœud GAME = %d octets pour une manche MEMOTION de 20 cartes en cours, "+
			"attendu < %d octets (mesuré ~4,5 Ko au moment d'écrire ce test ; contracts/"+
			"vplayer-payload-filter.md §4.6 documente ~11 Ko en conditions réelles, champs hors "+
			"périmètre MEMOTION inclus)", len(raw), boundBytes)
	}
	t.Logf("nœud GAME mesuré : %d octets (borne %d)", len(raw), boundBytes)
}
