# Procédure de Test — Génération IA des questions INTRUS (#334, LOT-3 v14.0.0)

**Version** : v14.0.0.x (QUALIF)
**Date** : 2026-12-30
**Testeur** : l'utilisateur, avec **son propre fournisseur** (Anthropic ou Groq) — aucune clé IA ne passe par l'équipe ni par le dépôt
**Contrats** : `contracts/intrus.md` §11 (rév. 9), `contracts/ai-generation.md`, `contracts/ai-multi-provider.md`
**Tests automatiques** : `tests/INDEX.md` (lignes `#334` : fixtures `internal/server/testdata/ai/intrus_*.json`, schéma strict, prompt, modal)

> Cette procédure est le seul appel **réel** à un modèle (GATE 2 P10) : l'automatique ne rejoue que des réponses enregistrées.
> Sauvegarder `data/` avant. La clé se saisit dans l'interface (Paramètres → IA) ou par variable d'environnement
> (`BUZZCONTROL_ANTHROPIC_API_KEY` / `BUZZCONTROL_GROQ_API_KEY`) : **ne jamais la copier dans un fichier du dépôt, un rapport ou un commentaire du plan de test**.
> Un essai coûte quelques centimes (5 questions) ; prévoir une minute par essai.

## Prérequis

- [ ] QUALIF 14.0.0.x démarrée, `/admin` ouvert
- [ ] Clé du fournisseur choisi enregistrée et validée (bouton « Vérifier la clé » : OK)
- [ ] Une catégorie et une difficulté au moins cochées dans la fenêtre « Générer avec l'IA »

---

## Scénario 1 — La ligne « Intrus » de la fenêtre de génération

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : `chrome` connecté en admin sur `/admin` — **Issues** : #334

**Objectif** : le type est proposé, désactivé par défaut, sans toucher aux autres répartitions.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Page Quiz → « Générer avec l'IA » | La répartition liste notamment « 🕵️ Intrus » ; ni RAFALE, ni Entracte, ni Roue, ni Picto | | |
| 2 | Regarder la ligne Intrus | Case **décochée**, pourcentage **0** ; les autres types gardent leurs valeurs habituelles | | |
| 3 | Cocher Intrus, mettre 100 % | La somme des pourcentages reste cohérente (les autres types passent à 0 selon la règle habituelle) ; le bouton de génération est actif | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 2 — Essai réel : 5 questions INTRUS (HUMAIN)

**Execution** : HUMAIN — **Motif** : compte réel (clé de fournisseur IA) et jugement subjectif sur la qualité des questions — **Issues** : #334

**Objectif** : un vrai modèle produit des questions INTRUS valides, jouables, rangées dans le quiz et ouvrables dans l'éditeur.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Fenêtre de génération : thème libre (ex. « Capitales européennes »), Intrus à 100 %, 5 questions, difficulté Moyen ; lancer | La progression avance sans erreur ; à la fin « 5 questions générées » (éventuellement quelques « écartées » avec motif) ; aucune erreur globale | | |
| 2 | Si des questions sont écartées, lire les motifs | Chaque motif commence par « INTRUS: <CODE> » (ex. `INTRUS: INTRUS_WRONG_COUNT`) ; ce sont de vrais défauts du modèle, pas un blocage du serveur | | |
| 3 | Ouvrir une question générée dans l'éditeur | Elle s'ouvre dans l'éditeur INTRUS **sans modification** : thème, 4 à 12 propositions (texte ≤ 40 caractères), au moins une bonne réponse et un intrus marqués, mode Solo, face visible, sans option, pénalité 0, **chronomètre entre 30 et 300 s** | | |
| 4 | Enregistrer la question telle quelle | Enregistrement accepté sans correction | | |
| 5 | Juger 5 questions : les intrus sont-ils plausibles mais **sans ambiguïté** ? les bonnes réponses toutes défendables ? un tiers environ d'intrus ? pas de doublon | Au moins 4 questions sur 5 sont jouables sans retouche ; noter en commentaire les défauts récurrents (ambiguïtés, intrus trop évidents) | | |
| 6 | Jouer une des questions en SOLO sur `/tv` avec une tablette | La partie se déroule comme une question saisie à la main (verdict immédiat, compteur de manche) | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 3 — Essai réel avec un second fournisseur (HUMAIN, facultatif)

**Execution** : HUMAIN — **Motif** : compte réel (clé de fournisseur IA) — **Issues** : #334

**Objectif** : le comportement est le même avec l'autre fournisseur (le mode strict de Groq est plus contraignant que celui d'Anthropic).

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Changer de fournisseur (Paramètres → IA), valider la clé, relancer l'étape 1 du scénario 2 | Mêmes résultats : questions valides, motifs `INTRUS: <CODE>` pour les écartées, aucun message « schéma invalide » du fournisseur | | |
| 2 | Si la clé du second fournisseur n'est pas disponible | Marquer N/T avec ce motif ; le premier essai suffit à valider #334 | | |

**Verdict** : [ ] PASS  [ ] FAIL  [ ] N/T

---

## Scénario 4 — Génération mixte et non-régression des autres types

**Execution** : HUMAIN — **Motif** : compte réel (clé de fournisseur IA) — **Issues** : #334

**Objectif** : demander Intrus avec d'autres types ne dégrade pas ceux-ci ; sans Intrus, rien ne change.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Répartition mixte : 50 % Speedy, 50 % Intrus, 6 questions ; lancer | Les questions Speedy et Intrus arrivent dans le même quiz, chacune du bon type ; aucune n'est ignorée à cause de l'autre | | |
| 2 | Relancer **sans** Intrus (Speedy 100 %) | Génération normale, identique à avant : le type Intrus n'est jamais produit quand il n'est pas demandé | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Critères de Validation

- [ ] Scénarios 1 et 4 passent ; scénario 2 : au moins 4 questions sur 5 jouables ; scénario 3 PASS ou N/T motivé
- [ ] Aucune clé, aucun jeton n'apparaît dans un fichier, un journal ou un rapport

## Notes QA

[Espace pour observations]
