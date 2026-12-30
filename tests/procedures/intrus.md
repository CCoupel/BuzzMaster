# Procédure de Test — Jeu INTRUS (#332, LOT-2 v14.0.0)

**Version** : v14.0.0.x (QUALIF)
**Date** : 2026-12-30
**Testeur** : QA (scénarios `AUTO` et `AGENT`) ; **l'utilisateur** pour les scénarios `HUMAIN` (jugement visuel, tablettes réelles)
**Contrats** : `contracts/intrus.md` rév. 8 finale (§3 modèle, §5 déroulé sans « Continuer », §6 règles, §8 confidentialité, §9 périphériques), `docs/mockup/DECISIONS.md` (« tv »)
**Maquettes** : `docs/mockup/v14.0.0/ui/game_intrus__memotion_cards.html` (M1 = B, révélation sur place), `docs/mockup/v14.0.0/ui/admin_question_editor__intrus.html` (M2 = A, liste à bascule)
**Tests automatiques** : `tests/INDEX.md` (lignes INTRUS : `server-go/internal/game/intrus_*_test.go`, `cmd/server/intrus_*_test.go`, `internal/server/intrus_*_test.go`, `web/src/**/intrus*.test.jsx`)

> Sauvegarder `data/` avant. Postes : `/admin`, `/anim`, `/tv`, `/vplayer` (une session par équipe). 3 équipes (Rouge, Bleu, Vert) avec un joueur lié chacune. Questions de test créées au scénario 1 (la question A sert aux scénarios 2 à 8).
> Fixture de référence (question A, 8 propositions, thème « Capitales européennes ») : Paris, Berlin, Madrid, Rome, Lisbonne **bonnes** ; Sydney, Toronto, Pékin **intrus**. `POINTS` 2, `TIME` 120, pénalité −1.

## Prérequis

- [ ] QUALIF, `data/` sauvegardé, 3 équipes prêtes avec un buzzer virtuel chacune
- [ ] Chrome connecté sur `/admin` (rôle admin), `kubectl` / shell non requis ; l'agent QA ouvre `/tv`, `/anim` et 3 onglets `/vplayer` (un par équipe)
- [ ] Trois images de test < 2 Mo (png, jpg, svg) et un fichier de 3 Mo (pour le refus)

---

## Scénario 0 — Non-régression automatique INTRUS (rappel QA)

**Execution** : AUTO — **Issues** : #332

**Objectif** : le moteur, le chrono, la confidentialité de la clé, la liste blanche et les affichages respectent le contrat.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | `go test -race ./internal/game ./internal/server ./cmd/server -run 'Intrus'` | Verts : matrice des modes, fins, rotation, points, refus d'upload, chrono, concurrence, fuite de `INTRUS_WRONG` | | |
| 2 | `npx vitest run` sur `intrus*.test.*`, `MotionCardTile.flip.test.jsx` et `*.nr.test.*` | Verts : faces, éditeur, retournement, non-régression MEMOTION | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 1 — Éditeur : création, compteurs, refus sur la ligne, images

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : `chrome` connecté en admin sur `/admin` — **Issues** : #332

**Objectif** : l'éditeur INTRUS (M2 = A) crée la question A, affiche les compteurs et relaie les refus du serveur sur la ligne fautive.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Page Quiz → nouvelle question, type « Intrus » ; saisir thème, catégorie, points 2, temps 120, mode Tant que je gagne ; saisir les 8 propositions de la fixture, marquer Sydney, Toronto, Pékin comme intrus | Compteurs « 5 bonnes réponses · 3 intrus » ; liste à bascule bonne / intrus par ligne ; aperçu de la grille | | |
| 2 | Enregistrer ; rouvrir la question | Question relue à l'identique ; icône 🕵️ et libellé « Intrus » dans la liste | | |
| 3 | Tenter : 3 propositions seulement ; 13 propositions ; une proposition vide ; une de 41 caractères ; deux « Paris » / « paris » ; aucun intrus ; aucune bonne réponse | Refus de l'enregistrement, message d'erreur **visible en tête de l'éditeur** (sans défiler) et signalé sur la ligne fautive (`INTRUS_ITEM_COUNT`, `INTRUS_ITEM_LENGTH`, `INTRUS_ITEM_DUPLICATE` (texte) / `INTRUS_ITEM_ID_INVALID` (ID), `INTRUS_WRONG_COUNT`) affiché **sur la ligne fautive** ; question non créée | | |
| 4 | Mode « face cachée » avec mémorisation 1 s, 2 s, 121 s, puis 3 s, 10 s, 120 s, puis **0** | 1, 2 et 121 refusés (`INTRUS_MEMORIZE_INVALID`) ; 3, 10, 120 acceptés ; **0 accepté** (rév. 7 : pas de phase de mémorisation) | | |
| 5 | Ajouter une image png, une jpg, une svg à trois propositions ; tenter le fichier de 3 Mo ; retirer l'image d'une proposition puis enregistrer | Images enregistrées sous `/question/<id>/…` et affichées dans l'aperçu ; fichier 3 Mo refusé (`INTRUS_IMAGE_INVALID`) ; l'image retirée a disparu après relecture ; le texte reste obligatoire avec une image | | |
| 6 | Mode SOLO puis Chacun son tour : observer la case RAZ ; mode Tant que je gagne : cocher la RAZ puis observer le champ pénalité ; recocher SOLO | RAZ grisée hors Tant que je gagne et décochée au changement de mode ; pénalité grisée (valeur ignorée) quand la RAZ est cochée | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 2 — Mode SOLO, face visible : verdict immédiat, compteur de manche, crédit en fin de manche

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : `chrome` : `/admin` en admin, `/tv`, `/anim` ; un onglet `/vplayer` lié à Rouge — **Issues** : #332

**Objectif** : désignation depuis le VPlayer, verdict aussitôt **sans « Continuer »**, compteur de manche (jamais le score), fin de manche, crédit confirmé par l'animateur.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Question A en mode SOLO, face visible, sans option ; sélectionner Rouge ; lancer la manche | `/tv` : grille des 8 propositions lisibles dans l'ordre mélangé, mêmes positions sur `/tv`, `/vplayer` et `/anim` ; chrono 2:00 ; équipe Rouge au tour ; compteur de manche de Rouge à « 0 pts » sur sa chip | | |
| 2 | Sur `/vplayer` Rouge, toucher « Paris » (bonne) | Verdict immédiat : card « Paris » en face de verdict sur place (couleur Rouge), bandeau « ✓ Paris — Rouge +2 » ; compteur de Rouge = 2 **sans animation de gain** ; le **score d'équipe reste inchangé** ; bruitage `gagne` ; aucun bouton « Continuer » nulle part | | |
| 3 | Aussitôt après (sans rien d'autre), toucher « Sydney » (intrus) | Accepté tout de suite : face intrus hachurée, compteur 2 − 1 = 1 (pénalité −1, peut devenir négatif), bruitage `perdu` ; la main reste à Rouge (SOLO) | | |
| 4 | Retoucher « Paris » | Sans effet (`ITEM_ALREADY_PLAYED`) | | |
| 5 | Désigner les 4 autres bonnes réponses d'affilée (Berlin, Madrid, Rome, Lisbonne) | À la dernière : **fin de manche immédiate** (`ALL_GOOD_FOUND`), grille dévoilée (« non trouvée » / « intrus non trouvé » pour les autres), bruitage `reveal` ; compteur final 5 × 2 − 1 = 9 ; score d'équipe toujours inchangé | | |
| 6 | Régie `/admin` en `REVEALED` | Rouge **présélectionnée** avec le montant 9 ; l'animateur / l'admin peut modifier ; « Attribuer les points » → animation `TvPointsAward` sur la TV, score de Rouge +9 | | |
| 7 | Relancer ; compteur ≤ 0 (ex. premier toucher = intrus) puis « Terminer la manche » | Aucune équipe présélectionnée (jamais un montant ≤ 0) | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 3 — Chacun son tour et mort subite

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : trois `/vplayer` (Rouge, Bleu, Vert), `/admin`, `/tv` — **Issues** : #332

**Objectif** : rotation à chaque désignation (sans « Continuer »), refus hors tour, élimination et saut des équipes éliminées.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Mode Chacun son tour, mort subite cochée, équipes Rouge, Bleu, Vert (dans cet ordre) ; lancer | Rouge a la main ; les tablettes Bleu et Vert ne peuvent pas toucher de card | | |
| 2 | Bleu touche une card | Refusé (`NOT_YOUR_TURN`) | | |
| 3 | Rouge désigne « Paris » ; puis Bleu désigne « Sydney » (intrus) | La main passe à Bleu **dans la désignation de Rouge** ; Bleu éliminé (nom barré dans le bandeau) ; la main passe à Vert aussitôt | | |
| 4 | Vert désigne « Berlin » | La main revient à Rouge en **sautant** Bleu | | |
| 5 | Rouge désigne « Toronto » (intrus), Vert désigne « Pékin » (intrus) | Rouge puis Vert éliminées ; plus aucune équipe active : manche terminée (`ALL_ELIMINATED`) ; gagnante(s) proposée(s) = plus grand compteur > 0 | | |
| 6 | Relancer ; en mode SOLO avec mort subite, Rouge désigne un intrus | Fin immédiate dès le premier intrus (`ALL_ELIMINATED`) | | |
| 7 | Tant que je gagne + mort subite, équipes Rouge, Bleu, Vert : Rouge désigne une bonne puis une autre bonne, puis un intrus ; Bleu désigne ensuite un intrus ; Vert désigne une bonne puis une autre | Rouge garde la main sur bonne réponse ; son intrus l'élimine et donne la main à Bleu ; l'intrus de Bleu l'élimine à son tour et donne la main à Vert, seule équipe active : elle **continue seule** et garde la main de bonne réponse en bonne réponse | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 4 — Option RAZ : série, MAX, grille remise en jeu, équipe gagnante, crédit du MAX

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : trois `/vplayer`, `/admin`, `/anim`, `/tv`, question A en mode Tant que je gagne avec RAZ — **Issues** : #332

**Objectif** : règle série / MAX (§6.4), compteur de manche = MAX, grille refermée à chaque changement d'équipe dans la désignation, victoire à X bonnes réponses, crédit du MAX confirmé en fin de manche.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Lancer en face visible ; Rouge : Paris, Berlin | Série « 2/5 · 4 pts » ; compteur de Rouge = MAX = 4 (en direct, sans animation) ; score d'équipe inchangé ; tableau série / MAX sur `/anim` et `/admin` | | |
| 2 | Rouge désigne « Sydney » (intrus) | Pas de pénalité ; série de Rouge à 0, MAX et compteur 4 conservés ; la main passe à Bleu dans la même action ; **toute la grille repasse non jouée** (les textes redeviennent lisibles) ; le verdict « ✗ Sydney — INTRUS · Rouge · série perdue » reste lisible ~1,5 s | | |
| 3 | Pendant ces 1,5 s, Bleu touche une card | Accepté dès que la grille est à jour ; un toucher envoyé avec l'ancien état est refusé (`STALE_SELECTION`) et l'écran se resynchronise | | |
| 4 | Bleu : Paris, Berlin, Madrid puis un intrus | MAX Bleu 6 ; compteur 6 ; main à Vert | | |
| 5 | Vert désigne successivement Paris, Berlin, Madrid, Rome, Lisbonne (les 5 bonnes) | Dès la 5ᵉ, **sans autre action** : manche terminée (`TEAM_COMPLETED`), « Vert gagne ! », compteur Vert 10 ; rien n'est crédité au score | | |
| 6 | Régie en `REVEALED` : Vert présélectionnée avec 10 ; « Attribuer les points » | Animation `TvPointsAward` ; score Vert +10 | | |
| 7 | Relancer ; Rouge 2 bonnes + intrus ; Bleu 2 bonnes + intrus ; Vert 1 bonne + intrus ; « Terminer la manche » | `ADMIN` ; gagnantes proposées = Rouge **et** Bleu (compteurs égaux à 4), pas Vert ; les deux sont présélectionnées avec 4 chacune | | |
| 8 | Relancer ; mort subite + RAZ ; les trois équipes désignent chacune un intrus d'entrée | `ALL_ELIMINATED` ; compteurs nuls : aucune gagnante proposée, rien de présélectionné | | |
| 9 | Relancer avec RAZ en **face cachée** : Rouge ouvre une card puis commet un intrus | Toutes les cards se referment (dos à coordonnées) au changement d'équipe ; la mémorisation n'est **pas** rejouée | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 5 — Face cachée : mémorisation (0 = aucune), dos à coordonnées, retournement sur place

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : `/tv`, `/anim`, `/admin`, un `/vplayer` — question A en face cachée (mémorisation 10 s), puis la même avec mémorisation 0 — **Issues** : #332

**Objectif** : phase de mémorisation (ou son absence), dos à coordonnées, retournement avec verdict sur place, `/anim` et `/admin` toujours informés.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Lancer la manche (mémorisation 10 s) ; observer `/tv` pendant 10 s | Bandeau « Mémorisez ! », minuterie de mémorisation dans `zone-timer`, toutes les propositions visibles ; aucune card touchable (`WRONG_SUBPHASE`) ; pas de chrono de manche encore | | |
| 2 | Fin de la mémorisation | Passage automatique en `GRID` : cards retournées, **coordonnées seulement** (A1…C3) ; chrono de manche démarré à 2:00 ; la manche n'est **pas** arrêtée | | |
| 3 | `/anim` et `/admin` pendant `GRID` | Textes visibles, intrus marqués d'un petit ✗ discret ; cards encore retournées sur la TV marquées « dos » | | |
| 4 | `/tv` : lire les trames reçues (`read_network_requests`, console) | Aucune trace de la liste des intrus (`INTRUS_WRONG` absente) ; `INTRUS_ROUND_POINTS` présent (public) | | |
| 5 | Désigner une card depuis le VPlayer | La card se retourne **sur place** (pas de zoom plein écran), montre proposition et verdict ; message dans le bandeau haut ~1,5 s ; la désignation suivante est acceptée aussitôt | | |
| 6 | Relancer avec mémorisation **0** | **Aucune** phase « Mémorisez ! » : les cards sont de dos dès le lancement, chrono de manche immédiat | | |
| 7 | Fin de manche | Toutes les cards face visible ; non trouvées marquées « non trouvée » | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 6 — Chronomètre global : expiration, pause, `TIME = 0`

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : `/admin`, `/tv`, `/anim` ; questions A avec `TIME` 15, B identique avec `TIME` 0 — **Issues** : #332

**Objectif** : le chrono de manche suit le contrat (§5.6) : il continue pendant l'affichage du verdict, expire en un seul geste, pause et sans chrono.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Question A, `TIME` 15, SOLO ; lancer ; désigner une bonne réponse | Le chrono continue de décompter pendant et après l'affichage du verdict | | |
| 2 | Pause depuis la régie ; tenter une désignation ; reprendre | En pause : désignation refusée (`NOT_STARTED`), chrono figé ; à la reprise il repart | | |
| 3 | Laisser le chrono atteindre 0 | Bruitage `temps-ecoule` puis fin (`TIME_UP`) ; verdicts déjà donnés conservés ; grille dévoilée ; pas de bruitage `reveal` en plus ; désignation tardive refusée (`NOT_STARTED`) ; gagnante(s) proposée(s) = plus grand compteur > 0 | | |
| 4 | Relancer avec RAZ, chrono expiré avec compteurs Rouge 4, Bleu 2 | Gagnante proposée : Rouge (plus grand compteur = MAX) | | |
| 5 | Question B (`TIME` 0) | Aucun chrono affiché ; la manche ne finit que par les règles ou la régie ; « Terminer la manche » → `ADMIN` | | |
| 6 | Face cachée : laisser la mémorisation se terminer | La fin de mémorisation ne produit jamais `STOPPED` ni le son `temps-ecoule` | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 7 — Confidentialité de la clé, droits d'action et concurrence

**Execution** : AGENT — **Outils** : chrome, shell — **Prerequis** : `/tv`, `/vplayer` Rouge et Bleu, `/anim`, `/admin` connectés ; accès à la console réseau (`read_network_requests`) et au journal serveur — **Issues** : #332

**Objectif** : `INTRUS_WRONG` n'atteint jamais la TV ni les tablettes, aucune action hors liste blanche, `SEQ` obligatoire (§5.3, §7, §8).

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Pendant une manche, relever les trames WebSocket reçues par `/tv` et par un `/vplayer` (UPDATE, START, PAUSE, TIMER, reconnexion HELLO) ; recharger l'onglet en cours de manche | `INTRUS_WRONG` absent de chaque trame et de l'état initial après rechargement ; `INTRUS_CARD_STATES` ne contient `GOOD` / `WRONG` qu'après désignation | | |
| 2 | Même relevé sur `/admin` et `/anim` | `INTRUS_WRONG` présent | | |
| 3 | Depuis un `/vplayer` Bleu (pas la main) envoyer `INTRUS_SELECT` **avec le `SEQ` courant** (un `SEQ` périmé donnerait `STALE_SELECTION`, testé avant, étape 4) ; depuis un client quelconque `INTRUS_CONTINUE` et `INTRUS_SET_TEAMS` (non admin) | `NOT_YOUR_TURN` ; `INTRUS_CONTINUE` n'existe plus (ignorée) ; `INTRUS_SET_TEAMS` ignorée ; un appui sur un buzzer physique / virtuel est ignoré | | |
| 4 | `INTRUS_SELECT` sans `SEQ`, puis avec un `SEQ` périmé | `STALE_SELECTION` dans les deux cas, état inchangé | | |
| 5 | Deux touchers quasi simultanés (tablette + anim) pour la même équipe | Le premier est appliqué, le second reçoit `STALE_SELECTION` (jamais deux verdicts) | | |
| 6 | `LAUNCH_LOCK` : pendant le verrou de lancement, `INTRUS_SELECT` d'un VPlayer, puis de l'anim | VPlayer : accepté ; anim : refusé (`LAUNCH_IN_PROGRESS`) | | |
| 7 | Observer les messages pendant une manche | Aucun `SCORE_CHANGE` ni `TEAM_POINTS_BATCH` n'est émis par les désignations ; ils n'apparaissent qu'au clic « Attribuer les points » | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 8 — Remises à zéro, renommage d'équipe, LED

**Execution** : AGENT — **Outils** : chrome, api — **Prerequis** : `/admin`, buzzers virtuels ; API `GET /api/state` (ou onglet réseau de `/admin`) — **Issues** : #332

**Objectif** : l'état INTRUS ne survit ni à la relance ni à NEW_GAME ; les équipes renommées / supprimées ne laissent pas de trace ; LED et ambiance suivent la main.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | En fin de manche, relancer la même question (Ready) puis « Nouvelle partie » | Tous les champs `INTRUS_*` (14, dont `INTRUS_ROUND_POINTS` et `INTRUS_LAST_RESULT.SEQ` = 0) reviennent à leur valeur vide (jamais absents) ; nouvelle partie propre | | |
| 2 | Pendant une manche, tenter de renommer / supprimer une équipe participante | Refus pendant la question (`TEAMS_UPDATE_REFUSED`) ; après la manche, renommage reporté dans `INTRUS_*` (dont le compteur de manche) | | |
| 3 | Redémarrer le serveur en pleine manche | La manche n'est pas reprise (état non persisté, comme MEMOTION) | | |
| 4 | LED : buzzers virtuels / état LED de l'équipe qui a la main | Buzzers de l'équipe qui a la main en `SOLID` couleur d'équipe, les autres en `DIM`, rafraîchis à chaque désignation qui change la main ; ambiance = équipe courante | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 9 — Lisibilité de la TV statique : 12 propositions de 40 caractères

**Execution** : HUMAIN — **Motif** : jugement visuel (lisibilité, rendu, comparaison à la maquette) — **Issues** : #332

**Objectif** : la TV reste statique (aucun défilement) et lisible avec la grille maximale, à deux définitions.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Créer une question de 12 propositions de 40 caractères (dont 3 avec image, 3 mixtes) ; lancer sur `/tv` en **1920×1080** puis **1280×720** (plein écran du téléviseur) ; face visible | Grille 12 cards sans défilement ni débordement ; texte du pied lisible à distance, texte centré sans image ; image 4/6 + titre en pied avec image ; chrono, thème, équipe et bandeau des équipes visibles | | |
| 2 | Même question en face cachée : mémorisation, dos à coordonnées, retournement | Coordonnées lisibles ; retournement fluide sur place, verdict clairement distinct (bonne : couleur d'équipe, intrus : hachuré) | | |
| 3 | Avec RAZ : série et MAX visibles sur le bandeau et les chips d'équipe | Série « n/X · p pts » lisible ; MAX de chaque équipe sur sa chip ; gagnante mise en avant en fin de manche | | |
| 4 | Comparer au rendu de la maquette `game_intrus__memotion_cards.html` (M1 = B) | Fidèle à la maquette (zones, face de verdict, bandeau haut) | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 10 — Partie réelle à 3 équipes sur tablettes physiques

**Execution** : HUMAIN — **Motif** : acces materiel (tablettes réelles) et jugement d'usage — **Issues** : #332

**Objectif** : une partie complète sur le matériel réel : tablettes, TV, anim, régie, face visible puis face cachée.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Trois équipes, une tablette réelle chacune, TV réelle ; partie en Tant que je gagne, face visible, mort subite, sans RAZ | Seule la tablette de l'équipe qui a la main peut toucher ; verdict immédiat et net sur la TV (compteur sans animation, sans étape « Continuer ») ; l'animateur n'a plus qu'à confirmer le crédit de fin de manche ; confort tactile (cibles ≥ 62 px) | | |
| 2 | Deuxième partie en face cachée avec RAZ, mémorisation 10 s | La mémorisation est jouable (temps suffisant, lisibilité) ; la grille se referme à chaque changement d'équipe ; l'enjeu de mémoire est perçu ; annonce de la gagnante claire ; présélection puis « Attribuer les points » fluides | | |
| 3 | Observer les buzzers physiques, l'éclairage d'ambiance et les bruitages (`gagne`, `perdu`, `temps-ecoule`, `reveal`) | LED de l'équipe qui a la main allumée, les autres atténuées ; sons au bon moment ; un appui sur un buzzer physique ne fait rien | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Criteres de Validation

- [ ] Tous les scénarios nominaux passent (0 à 10)
- [ ] Aucune trace de `INTRUS_WRONG` côté TV et tablettes
- [ ] MEMOTION inchangé (suites `*.nr.test.*` vertes)

## Notes QA

[Espace pour observations]
