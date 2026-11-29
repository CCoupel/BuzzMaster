# Procédure de Test — Roue de la Fortune : bandeau en perspective (#330) et tablette recentrée (#329)

**Version** : v13.1.1.x (QUALIF)
**Date** : 2026-11-29
**Testeur** : QA (scénarios `AUTO`) ; **l'utilisateur** pour les scénarios `HUMAIN` (rendu visuel, TV et tablette réelles)
**Contrat** : `contracts/wheel-component.md` §10 (prop `perspective`, géométrie 14° par case, k = 0,28, b = 0,51)
**Maquettes** : `docs/mockup/v13.1.1/ui/tv_wheel_strip__perspective.html` (#330), `docs/mockup/v13.1.1/ui/vplayer_roue__board_centered.html` (#329, proposition B) ; contraintes `docs/mockup/DECISIONS.md`
**Tests automatiques** : écrits par `dev-frontend` (`geometry.perspective.330`, `Wheel.perspective.330`, `RoueTv` tablette) — voir `tests/INDEX.md`

## Prérequis

- [ ] QUALIF v13.1.1.x, sauvegarde de `data/` faite
- [ ] Une question Roue de la Fortune avec au moins 12 cases (valeurs, une case BONUS 🎁, une case désactivée/jouée après quelques tours), 2 équipes avec joueurs
- [ ] TV (`/tv`) en plein écran, `/admin` et `/anim` ouverts
- [ ] Tablette réelle (ou téléphone) sur `/vplayer`, utilisée en **paysage** puis en **portrait**
- [ ] Une manche RAFALE alphabétique disponible (scénario 3)

---

## Scénario 1 — TV : bandeau Roue de la Fortune en perspective

**Validation** : HUMAIN — **Issues** : #330

**Objectif** : Le bandeau est vu « de la tranche » d'un cylindre, conforme à la maquette validée ; rien ne défile.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Lancer la Roue de la Fortune ; regarder la TV en attente de lancer | Case centrale (sous le pointeur) à pleine taille, pleine luminosité, cadre d'accent | | |
| 2 | Observer les cases à gauche et à droite | Plus étroites, moins hautes (donc plus bas visuellement) et assombries, de plus en plus loin du centre ; symétrie gauche/droite ; les plus éloignées disparaissent sans coupure brutale | | |
| 3 | Comparer à la maquette `tv_wheel_strip__perspective.html` ouverte à côté | Même rendu (14° par case) | | |
| 4 | Repérer la case BONUS 🎁 et une case désactivée / jouée | 🎁 doré lisible, état désactivé/joué lisible, même assombri en côté | | |
| 5 | Vérifier la page TV | Aucun défilement, aucune barre, rien ne dépasse (`overflow: hidden`) | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 2 — TV : bascule, spin et arrêt fluides

**Validation** : HUMAIN — **Issues** : #330

**Objectif** : Le mouvement n'est pas dégradé par la perspective.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Passer d'une case courante à la suivante (bascule ~600 ms) | Déplacement continu, les cases changent de taille/luminosité progressivement, sans saut | | |
| 2 | Lancer un spin (montée en vitesse, pleine vitesse) | Fluide, pas de saccade visible, pas de cellule qui clignote ni de trou dans le bandeau | | |
| 3 | Arrêter la roue (freinage puis arrêt) | Ralentit progressivement sans rebond ni saut ; la case annoncée par l'admin/l'écran est bien celle sous le pointeur | | |
| 4 | Enchaîner une dizaine de coups | La case courante reste toujours sous le pointeur ; aucune dérive | | |
| 5 | Activer « réduire les animations » du système si possible | Perspective conservée, bascule instantanée | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 3 — RAFALE alphabétique TV : bandeau toujours plat

**Validation** : HUMAIN — **Issues** : #330

**Objectif** : Non-régression : seule la Roue de la Fortune est en perspective.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Lancer une manche RAFALE alphabétique, regarder le bandeau de lettres de la TV | Bandeau **plat** : toutes les cases même taille et même luminosité, comme avant v13.1.1 | | |
| 2 | Lancer / arrêter la roue des lettres | Comportement et rendu identiques à v13.1.0 | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 4 — Rendu compact (admin / animateur) et arc inchangés

**Validation** : HUMAIN — **Issues** : #330

**Objectif** : Seul le bandeau TV et tablette change.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Ouvrir `/admin` (jeu en cours) et `/anim` sur la Roue de la Fortune | Rendu compact identique à v13.1.0, pas de perspective | | |
| 2 | Ouvrir l'essai de la carte de réglage de la roue (éditeur) | Arc et vue d'ensemble inchangés | | |
| 3 | Afficher la TV avec la roue en arc (si ce mode est disponible) | Arc inchangé, pas de perspective | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 5 — Tablette joueur, paysage : disposition B (#329)

**Validation** : HUMAIN — **Issues** : #329 #330

**Objectif** : Conforme à `vplayer_roue__board_centered.html` en paysage.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Tablette en paysage sur une partie Roue de la Fortune en cours | Badges joueur / équipe en haut ; indice **centré** ; plateau au **centre vertical** de l'écran | | |
| 2 | Regarder sous le plateau | Zone de la roue à hauteur fixe (≈ 22 % de l'écran), bandeau **en perspective** | | |
| 3 | Regarder le bas de l'écran | Cagnotte de **mon équipe seule** (puce équipe + montant), pas celle des autres équipes ; plus de ligne « équipe + cagnotte » en haut | | |
| 4 | Vérifier les badges permanents joueur / équipe | Ne recouvrent ni l'indice, ni le plateau, ni la cagnotte | | |
| 5 | Faire avancer la partie (annonce, lettres proposées, changement d'équipe) | Le bloc central garde sa place ; annonce et lettres visibles ; aucun saut de mise en page | | |
| 6 | Vérifier l'écran | Statique : aucun défilement, aucune barre | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 6 — Tablette joueur, portrait (mobile) : disposition B et lisibilité des cases étroites

**Validation** : HUMAIN — **Issues** : #329 #330

**Objectif** : Mêmes critères en portrait ; **point de vigilance QUALIF** : la perspective reste lisible sur cases étroites.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Mobile / tablette en portrait, même partie | Mêmes blocs et même ordre qu'en paysage ; zone de la roue ≈ 120 px de haut | | |
| 2 | Lire les cases latérales du bandeau (valeurs, 🎁) | Les cases voisines du centre sont **lisibles** (valeur ou 🎁 identifiable) ; seules les plus lointaines peuvent être illisibles/masquées | | |
| 3 | Vérifier badges / cagnotte / indice | Aucun recouvrement, cagnotte de mon équipe seule en bas | | |
| 4 | Vérifier l'écran | Aucun défilement | | |
| 5 | Tourner l'appareil paysage ↔ portrait en cours de partie | La disposition s'adapte sans erreur ni écran cassé | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 7 — Tablette : roue tapable pour l'équipe qui a la main, freinage intact

**Validation** : HUMAIN — **Issues** : #329

**Objectif** : Le calque d'arrêt fonctionne et le freinage n'est pas cassé par la nouvelle structure.

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | Équipe qui a la main : la roue tourne, **avant** la pleine vitesse, taper la zone de la roue | Aucun effet (tap accepté seulement à pleine vitesse) | | |
| 2 | Une fois à pleine vitesse, taper n'importe où sur la zone de la roue (bandeau et marges de la zone) | La roue freine et s'arrête ; la case sous le pointeur est celle annoncée | | |
| 3 | Observer le freinage | Progressif, sans repartir de zéro, sans saut ni clignotement de la roue | | |
| 4 | Joueur d'une **autre** équipe : taper la zone pendant le spin | Aucun effet | | |
| 5 | Après l'arrêt, taper encore | Aucun effet ; le calque a disparu | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Scénario 8 — Règles automatiques (rappel QA)

**Validation** : AUTO — **Issues** : #329 #330

**Objectif** : Géométrie, non-régression du ruban plat, structure stable de la tablette (tests de `dev-frontend`).

| Etape | Action | Resultat Attendu | Resultat Obtenu | OK ? |
|-------|--------|-----------------|----------------|------|
| 1 | `npx vitest run` sur `*.330.test.*` et `components/wheel` | Verts : θ par case, cellule cachée à ±90°, centre scale 1 / luminosité 1, symétrie, 100 `rerender` ⇒ case courante sous le pointeur | | |
| 2 | `npx vitest run` sur `components/roue`, `RafaleLetterWheel`, `PlayerDisplay` | Verts : `perspective=false` ⇒ ruban identique, RAFALE plate, arc et compact ignorent `perspective`, `RoueTv.tabletBrake` | | |
| 3 | `npx vitest run` sur le test de la tablette `RoueTv` | Ordre des blocs M1 B, `perspective` transmis TV et tablette, zone de la roue sous le même parent, calque d'arrêt seulement en `SPINNING` + `FULL_SPEED` pour mon équipe | | |

**Verdict** : [ ] PASS  [ ] FAIL

---

## Criteres de Validation

- [ ] Scénarios 1 à 7 PASS par l'utilisateur ; scénario 8 PASS par QA
- [ ] Aucune régression sur la RAFALE alphabétique, le compact, l'arc
- [ ] Aucun défilement sur TV et tablette

## Notes QA

Mesure de performance (contrat §6) : pas d'image au-delà de ~16 ms pendant un spin sur le PC de la TV — à noter ici si observé.
