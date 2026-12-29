# Procédure de Test — Jeu INTRUS (#332, LOT-2 v14.0.0)

**Version** : v14.0.0.x (QUALIF)
**Date** : 2026-12-29
**Testeur** : QA (scénarios `AUTO` et `AGENT`) ; **l'utilisateur** pour les scénarios `HUMAIN` (jugement visuel, tablettes réelles)
**Contrats** : `contracts/intrus.md` rév. 5 (§3 modèle, §5 déroulé, §6 règles, §8 confidentialité, §9 périphériques), `docs/mockup/DECISIONS.md` (« tv »)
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
| 3 | Tenter : 3 propositions seulement ; 13 propositions ; une proposition vide ; une de 41 caractères ; deux « Paris » / « paris » ; aucun intrus ; aucune bonne réponse | Refus de l'enregistrement, message du serveur (`INTRUS_ITEM_COUNT`, `INTRUS_ITEM_LENGTH`, `INTRUS_ITEM_DUPLICATE`, `INTRUS_WRONG_COUNT`) affiché **sur la ligne fautive** ; question non créée | | |
| 4 | Mode « face cachée » avec mémorisation 2 s, puis 121 s, puis 10 s | 2 et 121 refusés (`INTRUS_MEMORIZE_INVALID`) ; 10 accepté | | |
| 5 | Ajouter une image png, une jpg, une svg à trois propositions ; tenter le fichier de 3 Mo ; retirer l'image d'une proposition puis enregistrer | Images enregistrées sous `/question/<id>/…` et affichées dans l'aperçu ; fichier 3 Mo refusé (`INTRUS_IMAGE_INVALID`) ; l'image retirée a disparu après relecture ; le texte reste obligatoire avec une image | | |
| 6 | Mode SOLO puis Chacun son tour : observer la case RAZ ; mode Tant que je gagne : cocher la RAZ puis observer le champ pénalité ; recocher SOLO | RAZ grisée hors Tant que je gagne et décochée au changement de mode ; pénalité grisée (valeur ignorée) quand la RAZ est cochée | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 2 — Mode SOLO, face visible : verdict immédiat, points, pénalité

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : `chrome` : `/admin` en admin, `/tv`, `/anim` ; un onglet `/vplayer` lié à Rouge — **Issues** : #332

**Objectif** : désignation depuis le VPlayer, verdict aussitôt, score crédité, « Continuer » manuel, fin quand plus de bonne réponse.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Question A en mode SOLO, face visible, sans option ; sélectionner Rouge ; lancer la manche | `/tv` : grille des 8 propositions lisibles dans l'ordre mélangé, mêmes positions sur `/tv`, `/vplayer` et `/anim` ; chrono 2:00 ; équipe Rouge au tour | | |
| 2 | Sur `/vplayer` Rouge, toucher « Paris » (bonne) | Verdict immédiat : card « Paris » en face de verdict sur place (couleur Rouge), score Rouge +2 (animation de points), bruitage `gagne` ; la grille reste à l'écran jusqu'à « Continuer » ; chrono toujours en marche | | |
| 3 | Toucher une autre card pendant le verdict | Refusé (`WRONG_SUBPHASE`), aucun effet | | |
| 4 | `/anim` ou `/admin` : « Continuer » ; Rouge garde la main ; toucher « Sydney » (intrus) | Card « Sydney » en face intrus (hachurée), score −1 (négatif possible), bruitage `perdu` ; la main reste à Rouge (SOLO) | | |
| 5 | Continuer ; toucher « Paris » à nouveau | Refusé (`ITEM_ALREADY_PLAYED`) | | |
| 6 | Désigner les 4 autres bonnes réponses (avec Continuer entre chaque) | À la fin de la dernière, après Continuer : manche terminée (`ALL_GOOD_FOUND`), grille dévoilée (propositions non trouvées en « non trouvée »), bruitage `reveal` ; score final = 5 × 2 − 1 | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 3 — Chacun son tour et mort subite

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : trois `/vplayer` (Rouge, Bleu, Vert), `/admin`, `/tv` — **Issues** : #332

**Objectif** : rotation après chaque désignation, refus hors tour, élimination et saut des équipes éliminées.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Mode Chacun son tour, mort subite cochée, équipes Rouge, Bleu, Vert (dans cet ordre) ; lancer | Rouge a la main ; les tablettes Bleu et Vert ne peuvent pas toucher de card | | |
| 2 | Bleu touche une card | Refusé (`NOT_YOUR_TURN`) | | |
| 3 | Rouge désigne « Paris », Continuer ; Bleu désigne « Sydney » (intrus) ; Continuer | Main : Bleu après Rouge ; Bleu éliminé (nom barré dans le bandeau) ; la main passe à Vert | | |
| 4 | Vert désigne « Berlin », Continuer | La main revient à Rouge en **sautant** Bleu | | |
| 5 | Rouge désigne « Toronto » (intrus) ; Continuer ; Vert désigne « Pékin » (intrus) ; Continuer | Rouge puis Vert éliminées ; plus aucune équipe active : manche terminée (`ALL_ELIMINATED`) | | |
| 6 | Relancer ; en mode SOLO avec mort subite, Rouge désigne un intrus | Fin immédiate dès le premier intrus (`ALL_ELIMINATED`) | | |
| 7 | Tant que je gagne + mort subite : Rouge bonne puis bonne ; puis Rouge intrus (éliminée) ; Bleu a la main | Rouge garde la main sur bonne réponse, la perd et est éliminée sur intrus ; Bleu joue ; Bleu seule active après élimination de Vert : elle continue seule | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 4 — Option RAZ : série, MAX, grille remise en jeu, équipe gagnante

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : trois `/vplayer`, `/admin`, `/anim`, `/tv`, question A en mode Tant que je gagne avec RAZ — **Issues** : #332

**Objectif** : règle série / MAX (§6.4), crédit de la différence de MAX, grille refermée à chaque changement d'équipe, victoire à X bonnes réponses.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Lancer en face visible ; Rouge : Paris, Berlin (Continuer entre) | Série affichée « Série 2/5 · 4 pts » sur toutes les surfaces ; score Rouge 4 (différence de MAX créditée à chaque bonne réponse) ; tableau série / MAX sur `/anim` et `/admin` | | |
| 2 | Rouge désigne « Sydney » (intrus), Continuer | Pas de pénalité (aucun −1) ; série de Rouge à 0, MAX Rouge = 4 conservé ; la main passe à Bleu ; **toute la grille repasse non jouée** (faces de verdict effacées, textes lisibles) | | |
| 3 | Bleu : Paris, Berlin, Madrid (Continuer) ; puis Bleu intrus | MAX Bleu = 6 ; score Bleu 6 (crédits +2, +2, +2) ; Paris redésignable par Bleu car la grille était rouverte ; main à Vert | | |
| 4 | Vert désigne successivement Paris, Berlin, Madrid, Rome, Lisbonne (les 5 bonnes) | Dès la 5ᵉ désignation, **sans attendre Continuer** : manche terminée (`TEAM_COMPLETED`), Vert gagnante annoncée dans le bandeau (« Vert gagne ! »), score Vert 10 | | |
| 5 | Relancer ; Rouge 2 bonnes puis intrus ; Bleu 2 bonnes puis intrus ; Vert 1 bonne puis intrus ; « Terminer la manche » depuis la régie | `ADMIN` ; gagnantes = Rouge **et** Bleu (égalité de MAX, ex æquo) ; Vert non gagnante | | |
| 6 | Relancer ; mort subite + RAZ ; les trois équipes désignent chacune un intrus d'entrée | `ALL_ELIMINATED` ; MAX nuls : aucune gagnante | | |
| 7 | Relancer avec RAZ en **face cachée** : Rouge ouvre une card puis commet un intrus | Toutes les cards se referment (dos à coordonnées) au changement d'équipe ; la mémorisation n'est **pas** rejouée | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 5 — Face cachée : mémorisation, dos à coordonnées, retournement sur place

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : `/tv`, `/anim`, `/admin`, un `/vplayer` — question A en face cachée (mémorisation 10 s) — **Issues** : #332

**Objectif** : phase de mémorisation, dos à coordonnées, retournement avec verdict sur place, `/anim` et `/admin` toujours informés.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Lancer la manche ; observer `/tv` pendant 10 s | Bandeau « Mémorisez ! », minuterie de mémorisation dans `zone-timer`, toutes les propositions visibles ; aucune card touchable (un clic donne `WRONG_SUBPHASE`) ; pas de chrono de manche encore | | |
| 2 | Fin de la mémorisation | Passage automatique en `GRID` : cards retournées, **coordonnées seulement** (A1…C3) ; chrono de manche démarré à 2:00 (la mémorisation n'a pas consommé de temps de jeu) ; la manche n'est **pas** arrêtée | | |
| 3 | `/anim` et `/admin` pendant `GRID` | Textes visibles, intrus marqués d'un petit ✗ discret ; cards encore retournées sur la TV marquées « dos » | | |
| 4 | `/tv` : lire la source de la page / les trames reçues (`read_network_requests`, console) | Aucune trace de la liste des intrus (`INTRUS_WRONG` absente) ; les textes des propositions peuvent y figurer (assumé, contrat §8) | | |
| 5 | Désigner une card depuis le VPlayer | La card se retourne **sur place** (pas de zoom plein écran), montre proposition et verdict ; message dans le bandeau haut ; aucun overlay `memotion-tv-fullscreen` | | |
| 6 | Fin de manche | Toutes les cards face visible ; non trouvées marquées « non trouvée » | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 6 — Chronomètre global : expiration, pause, `TIME = 0`

**Execution** : AGENT — **Outils** : chrome — **Prerequis** : `/admin`, `/tv`, `/anim` ; questions A avec `TIME` 15, B identique avec `TIME` 0 — **Issues** : #332

**Objectif** : le chrono de manche suit le contrat (§5.6) : continue pendant le verdict, expire sans verdict en attente, pause et sans chrono.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Question A, `TIME` 15, SOLO ; lancer ; désigner une bonne réponse et **ne pas** cliquer sur Continuer | Le chrono continue de décompter pendant le verdict affiché | | |
| 2 | Pause depuis la régie ; tenter une désignation ; reprendre | En pause : désignation refusée (`NOT_STARTED`), chrono figé ; à la reprise il repart | | |
| 3 | Laisser le chrono atteindre 0 | Bruitage `temps-ecoule` puis fin (`TIME_UP`) ; verdict déjà donné conservé ; grille dévoilée ; pas de bruitage `reveal` en plus ; désignation tardive refusée (`NOT_STARTED`) | | |
| 4 | Relancer avec RAZ, chrono expiré avec MAX Rouge 4, Bleu 2 | Gagnante : Rouge (plus grand MAX) | | |
| 5 | Question B (`TIME` 0) | Aucun chrono affiché ; la manche ne finit que par les règles ou la régie ; « Terminer la manche » → `ADMIN` | | |
| 6 | Face cachée : laisser la mémorisation se terminer | La fin de mémorisation ne produit jamais `STOPPED` ni le son `temps-ecoule` | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 7 — Confidentialité de la clé et droits d'action

**Execution** : AGENT — **Outils** : chrome, shell — **Prerequis** : `/tv`, `/vplayer` Rouge et Bleu, `/anim`, `/admin` connectés ; accès à la console réseau (`read_network_requests`) et au journal serveur — **Issues** : #332

**Objectif** : `INTRUS_WRONG` n'atteint jamais la TV ni les tablettes, aucune action hors liste blanche (§7, §8).

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Pendant une manche, relever les trames WebSocket reçues par `/tv` et par un `/vplayer` (UPDATE, START, PAUSE, TIMER, reconnexion HELLO) ; recharger l'onglet en cours de manche | `INTRUS_WRONG` absent de chaque trame et de l'état initial après rechargement ; `INTRUS_CARD_STATES` ne contient `GOOD` / `WRONG` qu'après désignation | | |
| 2 | Même relevé sur `/admin` et `/anim` | `INTRUS_WRONG` présent | | |
| 3 | Depuis un `/vplayer` Bleu (pas la main) envoyer `INTRUS_CONTINUE` et `INTRUS_SET_TEAMS` ; depuis la TV publique envoyer `INTRUS_SELECT` | Aucun effet : actions hors liste blanche ou refusées (`NOT_YOUR_TURN`) ; un appui sur un buzzer physique / virtuel est ignoré | | |
| 4 | `LAUNCH_LOCK` : pendant le verrou de lancement, `INTRUS_SELECT` d'un VPlayer, puis de l'anim | VPlayer : accepté ; anim : refusé | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 8 — Remises à zéro, renommage d'équipe, LED

**Execution** : AGENT — **Outils** : chrome, api — **Prerequis** : `/admin`, buzzers virtuels ; API `GET /api/state` (ou onglet réseau de `/admin`) — **Issues** : #332

**Objectif** : l'état INTRUS ne survit ni à la relance ni à NEW_GAME ; les équipes renommées / supprimées ne laissent pas de trace ; LED et ambiance suivent la main.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | En fin de manche, relancer la même question (Ready) puis lancer une partie « Nouvelle partie » | Tous les champs `INTRUS_*` reviennent à leur valeur vide (jamais absents) ; nouvelle partie propre | | |
| 2 | Pendant une manche, tenter de renommer / supprimer une équipe participante | Refus pendant la question (`TEAMS_UPDATE_REFUSED`) ; après la manche, renommage reporté dans `INTRUS_*` | | |
| 3 | Redémarrer le serveur en pleine manche | La manche n'est pas reprise (état non persisté, comme MEMOTION) | | |
| 4 | LED : buzzers virtuels / état LED de l'équipe qui a la main | Buzzers de l'équipe qui a la main en `SOLID` couleur d'équipe, les autres en `DIM`, rafraîchis à chaque passage de main ; ambiance = équipe courante | | |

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
| 1 | Trois équipes, une tablette réelle chacune, TV réelle ; partie en Tant que je gagne, face visible, mort subite, sans RAZ | Seule la tablette de l'équipe qui a la main peut toucher ; verdict immédiat et net sur la TV ; l'animateur garde le rythme avec « Continuer » ; confort tactile (cibles ≥ 62 px) | | |
| 2 | Deuxième partie en face cachée avec RAZ, mémorisation 10 s | La mémorisation est jouable (temps suffisant, lisibilité) ; la grille se referme à chaque changement d'équipe ; l'enjeu de mémoire est perçu ; annonce de la gagnante claire | | |
| 3 | Observer les buzzers physiques, l'éclairage d'ambiance et les bruitages (`gagne`, `perdu`, `temps-ecoule`, `reveal`) | LED de l'équipe qui a la main allumée, les autres atténuées ; sons au bon moment ; un appui sur un buzzer physique ne fait rien | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Criteres de Validation

- [ ] Tous les scénarios nominaux passent (0 à 10)
- [ ] Aucune trace de `INTRUS_WRONG` côté TV et tablettes
- [ ] MEMOTION inchangé (suites `*.nr.test.*` vertes)

## Notes QA

[Espace pour observations]
