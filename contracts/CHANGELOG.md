# Changelog des Contrats API

---
## [20261229-a] — v14.0.0 — Nouveau type de jeu INTRUS (#332 + génération IA, contrat avant implémentation)

`intrus.md` (nouveau, **révision 9** — §11 génération IA alignée pour le LOT-3 ; révision 8 : corrections du GATE 2, amendement de la revue du LOT-2, mémorisation 0 acceptée, puis suppression de l'étape « Continuer » et crédit par le flux habituel de fin de manche, au test QUALIF 14.0.0.3) ; `award-preselect.md` révision 4 (ligne INTRUS) ; `question-types.md` §7 (ligne du registre).
**Aucun BREAKING** : tous les ajouts sont des champs, valeurs ou variantes nouveaux, et les clients existants ignorent
les champs inconnus.
- **[NEW]** `QuestionType` `INTRUS` : champs de question `INTRUS_ITEMS` (`ID`, `TEXT`, `IMAGE` facultative),
  `INTRUS_WRONG` (secret), `INTRUS_MODE`, `INTRUS_DISPLAY` (`VISIBLE` | `HIDDEN`, mode d'affichage de la grille),
  `INTRUS_MEMORIZE_DURATION` (0 = pas de mémorisation, ou 3 à 120 — rév. 7), `INTRUS_SUDDEN_DEATH`, `INTRUS_RESET`, `INTRUS_WRONG_PENALTY` ; réutilise `QUESTION` (thème), `CATEGORY`, `POINTS` et `TIME` (chronomètre global de manche).
- **[NEW]** `POST /questions` : champs multipart `intrus_items`, `intrus_wrong`, `intrus_mode`, `intrus_display`,
  `intrus_memorize_duration`,
  `intrus_sudden_death`, `intrus_reset`, `intrus_wrong_penalty` et fichiers `intrus_item_image_<index>` (type INTRUS
  seulement), avec les refus `INTRUS_ITEM_COUNT`, `INTRUS_ITEM_ID_INVALID` (`ID` de proposition hors
  `^[A-Za-z0-9_-]{1,32}$` ou en double, rév. 6 — aussi appliqué à la génération IA), `INTRUS_ITEM_LENGTH`, `INTRUS_ITEM_DUPLICATE`, `INTRUS_WRONG_COUNT`,
  `INTRUS_MODE_INVALID`, `INTRUS_DISPLAY_INVALID`, `INTRUS_MEMORIZE_INVALID`, `INTRUS_RESET_MODE` (RAZ hors Tant que je
  gagne) et `INTRUS_IMAGE_INVALID`.
- **[NEW]** Champs `GameState` (jamais `omitempty`, non persistés) : `INTRUS_SUBPHASE` (`""` | `MEMORIZE` | `GRID`), `INTRUS_ORDER`,
  `INTRUS_CARD_STATES`, `INTRUS_CARD_TEAMS`, `INTRUS_CURRENT_TEAM`, `INTRUS_CURRENT_TEAM_COLOR`,
  `INTRUS_PARTICIPATING_TEAMS`, `INTRUS_ELIMINATED_TEAMS`, `INTRUS_LAST_RESULT` (avec `SEQ`), `INTRUS_COUNTS`, `INTRUS_ROUND_POINTS` (compteur de manche par équipe, non crédité),
  `INTRUS_TEAM_SERIES` (série et MAX par équipe, option RAZ en Tant que je gagne), `INTRUS_WINNERS` (gagnante(s) proposée(s), avec ou sans RAZ), `INTRUS_END_REASON` (dont
  `TEAM_COMPLETED` et `TIME_UP`).
- **[NEW]** Actions WebSocket entrantes : `INTRUS_SET_TEAMS` (admin), `INTRUS_SELECT { ID, SEQ }` (TV, VPlayer, anim ;
  verdict, points, passage de main et fin de manche dans la même action) ; refus par l'`ACTION_REFUSED` existant
  (`STALE_SELECTION`, `TEAM_ELIMINATED` — testé avant `NOT_YOUR_TURN` pour un VPlayer d'équipe éliminée —, `NOT_YOUR_TURN`, `ITEM_ALREADY_PLAYED`…).
- **[CHANGED]** `award-preselect.md` rév. 4 : ligne INTRUS — présélection = `INTRUS_WINNERS`, montant par équipe =
  `INTRUS_ROUND_POINTS` ; le crédit reste manuel (« Attribuer les points » → `TEAM_POINTS_BATCH`). Le moteur INTRUS ne
  crédite plus rien en cours de manche (aucun `SCORE_CHANGE` ni `POINTS_AWARDED` de sa part).
- **[NEW]** `POST /api/generate-questions` (LOT-3, #334, `intrus.md` §11 rév. 9) : clé `INTRUS` dans `distribution`,
  variante de schéma `INTRUS_ITEMS [{TEXT, WRONG}]` (seulement si demandée), validation par `ValidateIntrusContent`
  (motifs `INTRUS: <CODE>: …`), `TIME` clampé `[30, 300]` pour INTRUS ; `GENERABLE_TYPES` côté client (défaut 0 %).
- **[BREAKING — interne au milestone, jamais publié]** rév. 8 : retrait de l'action `INTRUS_CONTINUE`, du champ
  `INTRUS_SELECTED` et de la valeur `REVEAL` de `INTRUS_SUBPHASE` ; `SEQ` obligatoire dans `INTRUS_SELECT` ; plus de crédit au score à chaque réponse (compteur de manche à valider en fin de manche). Seuls les
  clients et tests du LOT-2 en cours sont touchés ; aucun client publié.
- **[CHANGED]** `SecretQuestionFields` : ajout de `INTRUS_WRONG` (retiré pour la TV et les tablettes, conservé pour l'admin
  et l'anim). Le retrait des autres champs est inchangé.
- **[CHANGED]** Chronomètre global : son expiration, pour une question INTRUS, fait l'arrêt puis la révélation dans la même
  action (`INTRUS_END_REASON = TIME_UP`, patron `PICTO_FOUND`). Comportement inchangé pour les autres types.
- **[NEW]** (LOT-3) `POST /api/generate-questions` : clé `INTRUS` acceptée dans `distribution` ; variante `INTRUS` du
  schéma de sortie (`INTRUS_ITEMS` = `[{ TEXT, WRONG }]`), présente seulement si INTRUS est demandé (`intrus.md` §11).

---
## [20261129-b] — v13.1.1 — Tablette Roue : zones générales (#329, documentation)

`roue.md` §12, ligne « Tablettes ». **Aucun BREAKING**, documentation seule (aucune donnée ni action nouvelle).
- **[CHANGED — documentation]** L'indice n'est plus « sur sa propre ligne au-dessus du plateau, comme sur la TV » :
  la tablette suit les zones générales des tablettes (maquette `v13.1.1/ui/vplayer_roue__general_layout.html`).
  Catégorie en zone 1, présentation dans une carte en zone 2 (catégorie dans la carte en portrait), plateau, annonce
  et lettres en zone 3, roue et cagnotte de l'équipe du joueur en zone 4. La partie roue et l'arrêt sont inchangés.

---
## [20261129-a] — v13.1.1 — Composant `Wheel` : bandeau en perspective (#330)

`wheel-component.md` §10 (nouveau). **Aucun BREAKING.**
- **[NEW]** Prop facultative `perspective` (défaut `false`) de `Wheel` : bandeau vu de la tranche (14° par case,
  k 0,28, assombrissement 0,51), pour `layout="strip"` et `size="tv"` seulement. Activée par la Roue de la Fortune
  (TV et tablette joueur) ; la RAFALE alphabétique reste plate (décisions P1 / P2 du 2026-11-29).
- **[NEW]** Fonction pure de placement d'une cellule en perspective dans `geometry.js` (testée sans DOM).

---
## [20261125-a] — v13.1.0 — Pool Picto : formats de réponse et lecture de la liste pendant une manche (relecture docs LOT-2)

`picto-pool.md` révision 3, §4 précisé et aligné sur le code (`pool_http.go`, `http_picto.go`). **Aucun BREAKING.**
- **[CHANGED — précision]** Trois formats de réponse documentés :
  - `400` en **texte brut** `CODE: message` (validation ; texte sans code pour une requête mal formée) ;
  - collage : **JSON** `REFUSED[].CODE` dans une réponse `200` ;
  - `409` : **JSON** `{status, code, message}` avec `code = picto_round_in_progress`.
- **[CHANGED — ajout au contrat de décisions déjà codées]** `GET /api/picto/words` est **refusé en `409`** pendant une
  manche de la famille Picto (`STARTED` / `PAUSED`), puisque la liste révèle `USED` (`ec8ab5d1`, #324). La liste reste
  lisible hors manche et à l'arrêt. `GET /api/picto/pool` (comptes seuls) et le Pool Speedy ne sont pas concernés.

---
## [20261124-f] — v13.1.0 — Présélection des gagnants : MEMOTION admin en deux temps, libellé du bouton (#321)

`award-preselect.md` révision 3, texte aligné sur le code (relecture des docs du LOT-1). **Aucun BREAKING.**
- **[CHANGED — correction]** §4 MEMOTION, admin : les chips de « Qui a bien répondu ? » **sélectionnent** (équipe qui
  a la main, « Perdu »). Un **nouveau** bouton « Valider » envoie `MEMOTION_DONE`. Avant, un clic sur un chip
  l'envoyait aussitôt. L'admin et l'anim suivent le même geste en deux temps ; « Perdu » (admin) et « PERSONNE »
  (anim) désignent le même choix « personne ».
- **[CHANGED — correction]** §1 : le bouton de crédit s'appelle « Attribuer les points » (`TeamAwardBar`), et non
  « Donner les points ».

---
## [20261124-e] — v13.1.0 — Présélection des gagnants : écarts de la revue LOT-1 (#321)

`award-preselect.md` révision 2, texte aligné sur le code et sur la règle MEMOTION existante. **Aucun BREAKING.**
- **[CHANGED — correction]** §4 MEMOTION : le sélecteur propose seulement « équipe qui a la main » et « Personne »
  (`motionRules.js`). La phrase « les autres équipes restent sélectionnables » est retirée.
  - SOLO : l'équipe unique a la main ; sans équipe, retour sur « Personne ».
  - Anim : geste en deux temps (choix, puis VALIDER), option `confirmWinner` activée par `AnimPage`.
  - Payload de `MEMOTION_DONE` inchangé.
- **[CHANGED — précision]** §2 QCM : la couleur marquée est posée par `setPickedColor(QCM_CORRECT)`.
- **[CHANGED — précision]** §1 :
  - paramètre facultatif `knownKeys` (clés absentes ignorées) ;
  - au niveau joueur, seuls QCM et SPEEDY produisent des clés de joueur ; ARDOISE ne coche rien.
- **[CHANGED — précision]** §5 : les tests existants de l'attribution groupée sont **adaptés** (fixtures et mise en
  place), sans supprimer ni affaiblir aucune assertion. Ce n'est plus « sans modification ».

---
## [20261124-d] — v13.1.0 — PICTO RAFALE : pool de mots (moteur de pool généralisé), IA, « Pools », type Rafale Picto et passes (#318)

`picto.md` révision 9 (§17, nouveau) et **`picto-pool.md` révision 2** (nouveau). Arbitrages : GATE 1.5 et GATE 2
du 2026-11-24.
**Aucun BREAKING** :
- les questions PICTO v13.0.0 restent une manche un mot, source `WORDS` ;
- les API, fichiers et prompt IA de RAFALE sont inchangés.

Changements :
- **[CHANGED — interne]** Le moteur de pool RAFALE est **généralisé** (`EntryPool`, alias `RafaleQuestion`),
  avec deux instances, `rafale` et `picto`. Sont aussi généralisés :
  - la pioche stratifiée ;
  - la fabrique de handlers HTTP ;
  - la liste des pools de la sauvegarde ;
  - le descripteur de génération IA ;
  - la page et la modale IA paramétrées.
- **[NEW]** Pool Picto : `data/files/picto/reservoir.json` (même forme que RAFALE, le mot dans `QUESTION`, `ANSWER`
  vide) et `data/config/picto_used.json` (marquage « utilisé », remis à zéro par `NEW_GAME`).
- **[NEW]** HTTP : `GET|POST /api/picto/words`, `DELETE /api/picto/words/{id}`,
  `POST /api/picto/words/{id}/reset`, `POST /api/picto/words/reset-all`, `GET /api/picto/pool`,
  `POST /api/picto/generate-words` (paliers 10 / 20 / 50) et `POST /api/picto/words/batch` (collage). Écritures et génération refusées en `409 picto_round_in_progress` pendant une
  manche Picto.
- **[NEW]** Type de question **`RAFALE_PICTO`** (« Rafale Picto », 🖍️). Il est enregistré dans le registre et a ses
  champs propres : `RAFALE_PICTO_SOURCE`, `_WORDS`, `_CATEGORIES`, `_DIFFICULTIES`, `_PASS_COST` (0–100 pts),
  `_PASS_LIMIT` (`0` = illimité, `1` = une passe), `_POOL_END` (`END` \| `LOOP`).
  - Il partage avec `PICTO` la manche dessinée et l'état `GameState` `PICTO_*`, via le prédicat
    `IsPictoFamily` / `isPictoFamily`.
  - `PICTO_MODE` (prévu à la révision précédente) est **abandonné** avant implémentation.
- **[NEW]** Type `PICTO` : `PICTO_SOURCE` (absent = `WORDS` \| `RESERVOIR`), `PICTO_CATEGORIES`,
  `PICTO_DIFFICULTIES`.
- **[NEW]** `GameState` : `PICTO_FOUND_COUNT`, `PICTO_FOUND_WORDS`, `PICTO_PASS_COUNT`, `PICTO_PASSES_LEFT`,
  `PICTO_POOL_AVAILABLE`, `PICTO_ROUND_POINTS`, `PICTO_WORD_CATEGORY`. `PICTO_OUTCOME` gagne `POOL_END`.
- **[NEW]** Action `PICTO_PASS {EPOCH}` (admin, anim ; le dessinateur annonce la passe à voix haute). **Aucun**
  élargissement de la liste blanche `vplayer`.
- **[CHANGED]** `PICTO_FOUND` accepte `EPOCH`, obligatoire en Rafale Picto (`STALE_WORD`). `PICTO_ERROR.CODE` gagne
  `PASS_LIMIT_REACHED`, `NOT_RAFALE`, `STALE_WORD`, `POOL_EMPTY`.
- **[CHANGED]** TV : l'indice du bandeau haut devient `PICTO_WORD_CATEGORY` (catégorie du mot en cours).
- **[CHANGED]** `AI_GENERATION_PROGRESS.TARGET` gagne `PICTO`.
- **[NEW]** Sauvegarde, restauration et réinitialisation : clé `picto`. `BackupPage` a une catégorie « Pools »
  (clé `rafale` inchangée).
- **[CHANGED — affichage]** Le type `RAFALE` s'appelle « Rafale Speedy » à l'écran et son pool « Pool Speedy ». Le
  pool de mots s'appelle « Pool Picto » (`picto.md` §17.13). **Aucun identifiant existant ne change.**
- **[NEW]** `contracts/award-preselect.md` (#321) : présélection des gagnants au crédit, **frontend seul**, sans
  champ ni action. Pour Rafale Speedy en SOLO, le choix de l'équipe existe déjà (#201).
- La révision 1 de `picto-pool.md` (magasin `PictoWord` séparé, marquages `PRESENTED` / `REVEALED` par clé repliée)
  est **retirée** avant toute implémentation.

---
## [20261124-c] — v13.0.0 — Jeton de session : redémarrage sans élagage (revue D1, D2)

`vplayer-session.md` §3 et §7, correction de texte alignée sur le code, sans BREAKING.
- **[CHANGED — précision]** Au redémarrage, les empreintes sont rechargées **sans élagage ni écriture** (`LoadBumpers`
  ne passe pas par `SetBumpers`). L'élagage n'a lieu qu'à la restauration, au remplacement de la liste des joueurs
  (`SetBumpers`), à la purge `NEW_GAME` et aux effacements. Une empreinte orpheline reste sans effet jusque-là.
- Mise en forme : « Jamais dans `Bumper` » sur sa propre ligne au §3.

---
## [20261124-b] — v13.0.0 — Jeton de session : écriture synchrone, store vide sans fichier (correctif CI 4541fc0a)

`vplayer-session.md` §3 et §7, précision alignée sur le code, sans BREAKING.
- **[CHANGED — précision]** Les empreintes sont écrites de façon **synchrone** à chaque mutation (émission,
  suppression, élagage), de façon atomique et avec les droits `0600`. Plus aucune sauvegarde différée.
- **[CHANGED — précision]** Un store vide n'a **pas de fichier** : `vplayer_sessions.json` est supprimé quand la
  dernière empreinte disparaît (par exemple après un `NEW_GAME` qui retire toutes les tablettes). Un fichier absent au
  démarrage avec 0 place sans empreinte reste silencieux ; les règles de `WARN` du §6 sont inchangées.

---
## [20261124] — v13.0.0 — PICTO : révélation sans « Trouvé par », crédit par l'animation commune (revue LOT-2.3)

`picto.md` révision 8 (§6.5, §15). Décision de l'utilisateur du 2026-11-24. Interface seulement : **aucun champ,
aucune action, aucun payload ne change. Aucun BREAKING.**
- **[CHANGED]** TV et tablettes : plus de « Trouvé par … » ni de « +N pts » propres à Picto à la révélation. La TV
  montre le mot seul dans la zone réponse, et les tablettes « Mot révélé » et le mot.
- **[CHANGED]** Le crédit (manuel, `TEAM_POINTS`) se voit par l'animation commune des points (`SCORE_CHANGE.GAINS`,
  #265), avec le montant réellement crédité ; « 0 pt » ne déclenche aucune animation. L'issue « ✅ Trouvé » (sans
  « par … ») reste sur l'admin et l'anim.

---
## [20261123-d] — v13.0.0 — Jeton de session : journaux alignés sur le code (revue LOT-2.2)

`vplayer-session.md` §3, précision sans BREAKING.
- **[CHANGED — précision]** Le journal `VPLAYER_TOKEN_OK`, jamais écrit, est retiré : une reconnexion réussie n'a pas
  de journal propre. Les journaux réels sont `VPLAYER_TOKEN_INVALID` (WARN, ID assaini),
  `VPLAYER_TOKEN_ISSUED reason=enrol|legacy|reclaim` et `VPLAYER_TOKEN_ISSUE_FAILED`. Aucun ne contient le jeton.

---
## [20261123-c] — v13.0.0 — Jeton de session : cas de la fenêtre « premier arrivé » (revue LOT-2.2 M3, audit n2 / n3)

`vplayer-session.md` §6, précision sans BREAKING.
- **[CHANGED — précision]** Trois situations rouvrent la fenêtre « premier arrivé » (cas 1c) pour les places sans
  empreinte : la restauration d'une sauvegarde d'avant v13.0.0 (ou sans `vplayer_sessions.json`), et le fichier
  `vplayer_sessions.json` absent, ou illisible, au démarrage. Le serveur émet alors un journal `WARN` avec le nombre de
  places concernées. Le risque est accepté, comme pour la migration.
- **[CHANGED — précision]** Comportement préexistant documenté : pendant une autorisation de reprise #122 / #134
  (5 minutes), quiconque connaît le nom peut reprendre la place sans ID ; il reçoit un jeton neuf. Seule protection :
  la décision de l'animateur. Durcissement éventuel renvoyé à #259.

---
## [20261123-b] — v13.0.0 — Jeton de session des tablettes (audit `security` LOT-2.1, M1) et durcissements PICTO (m1, m2)

`vplayer-session.md` révision 1 (nouveau) ; `websocket-actions.md` (`PLAYER_CONNECT`, `PLAYER_CONNECTED`, `PLAYER_REJECTED`) ;
`seat-release.md` §5 ; `picto.md` révision 7 (§8.6, §9.1). Décision de l'utilisateur du 2026-11-23
(`_work/tasks/planner-20261123-security-m1.md`).

- **[BREAKING — interne]** `PLAYER_CONNECT` avec un `ID` dont la place a un jeton **exige** `TOKEN`. Sinon, le serveur
  répond `PLAYER_REJECTED { INVALID_SESSION }`, sans liaison ni éviction.
  - Seul client concerné : le front VJoueur embarqué, mis à jour dans le même binaire.
  - Buzzers physiques (`/ws/buzzer`) non concernés.
  - Les places existantes reçoivent leur jeton à leur première reconnexion (migration en premier arrivé,
    `vplayer-session.md` §6).
- **[NEW]** `PLAYER_CONNECT.TOKEN` et `PLAYER_CONNECTED.TOKEN` (jeton de 32 octets aléatoires en base64url) ; motif
  `PLAYER_REJECTED.REASON = INVALID_SESSION` (redirection vers l'inscription).
- **[NEW]** Fichier `data/config/vplayer_sessions.json` (empreintes SHA-256 seulement). Il voyage avec les joueurs
  dans la sauvegarde et la réinitialisation sélectives.
- **[CHANGED]** Reprise de place #122 / libération #134 : la re-clé émet un nouveau jeton.
- **[CHANGED]** `PICTO_CANVAS_SYNC` : refusé à une tablette autre que celle du dessinateur (`NOT_DRAWER`) ; au plus
  2 demandes/s par connexion. Au-delà, la demande est ignorée et `RATE_LIMITED` est émise au plus une fois par seconde,
  puis plus rien, comme pour `PICTO_STROKES`. L'état de débit de `PICTO_STROKES` et de `PICTO_CANVAS_SYNC` est purgé
  à la fermeture de la connexion. Aucun client légitime n'est touché : la TV, l'admin, l'anim et le dessinateur
  restent servis.
- **[CHANGED — précision, sans effet sur le code]** `picto.md` §8.3 / §8.5 : la borne de 60 000 points par époque est
  confirmée, et `CANVAS_FULL` est un comportement contractuel. Le débit de référence d'un dessinateur est d'environ
  128 points/s (16 trames × 8 points) ; les 200 points par trame sont un plafond de taille, pas un débit. Arbitrage de
  la mesure de charge du LOT-2.1.

---
## [20261123] — v13.0.0 — Type de jeu PICTO (#191 à #194)

`picto.md` révision 6 (nouveau). Décisions utilisateur du 2026-11-23 :
- un seul mot par manche, sans passe ;
- mot(s) saisi(s) dans la question, **tirage libre** à chaque lancement ou relance ;
- dessinateur choisi en `READY` ou tiré au hasard parmi les joueurs connectés ; relance de la question comme recours ;
- réservoir, génération IA et catégorie « Pools » reportés en v13.1.0 (#48 / #318).

Ordres : `_work/tasks/planner-20261123-plan-picto*.md`, `planner-20261123-gate2-corrections.md`,
`planner-20261123-scope-reduction.md`.

**Aucun BREAKING** : tout est additif ; aucun champ, aucune action, aucun fichier existant ne change de sens.

- **[NEW]** `QuestionType` `PICTO` (libellé « Picto ») :
  - registre, `AllQuestionTypes()`, `questionTypeMeta.js` ;
  - champ de question `PICTO_WORDS` (1 à 20 mots, `omitempty`), sans doublon replié dans une question ;
  - `TIME` (30 à 300), `POINTS` et `CATEGORY` réutilisés (§4).
- **[NEW]** `POST /questions` : champ de formulaire `picto_words`, refus `PICTO_WORDS_INVALID` / `PICTO_TIME_INVALID`
  (§11). Aucun autre endpoint.
- **[NEW]** `GameState` : 11 champs `PICTO_*`, sans `omitempty`, jamais persistés (§5).
- **[NEW]** WebSocket entrant :
  - `PICTO_SET_TEAM`, `PICTO_SET_DRAWER` et `PICTO_DRAW_DRAWER` (tirage au hasard) — admin, anim ; préparation
    seulement ;
  - `PICTO_FOUND` (admin, anim) ;
  - `PICTO_STROKES` (vplayer dessinateur) ;
  - `PICTO_CANVAS_SYNC` (tv, admin, anim, vplayer).

  C'est le premier élargissement de la liste blanche `vplayer` depuis #246 (§8.6, §9.1).
- **[NEW]** WebSocket sortant :
  - `PICTO_WORD` (dessinateur seul + admin / anim, jamais dans `GameState`) ;
  - `PICTO_STROKES` (relais vers tv / admin / anim) ;
  - `PICTO_CANVAS` ;
  - `PICTO_ERROR` (§9.2).
- **[CHANGED]** Filtres de sérialisation TV et tablette : `QUESTION.PICTO_WORDS` est retiré, comme `ROUE_PHRASE`
  (§10). Aucun effet sur les autres types.
- **[NEW]** Hub : `TrySendToTypes`, un envoi non bloquant qui **abandonne la trame** au lieu de déconnecter un client
  dont le tampon est plein. Il sert **uniquement** au relais `PICTO_STROKES` ; `BroadcastToTypes` est inchangé
  (§8.5).
- **Reporté en v13.1.0** (non implémenté, §12) : `PICTO_SOURCE` (absent = `WORDS`), réservoir `/api/picto/*`,
  marquages persistants `picto_marks.json`, génération IA, catégorie « Pools » de la sauvegarde.

---
## [20261122-b] — v12.2.0 — ROUE : BONUS posé sur une case à points (#316) et BONUS éphémère (#317)

`roue.md` révision 9.1, **§17** (nouveau, prime sur §15.2 et §16 pour le nombre de cases et le BONUS ; §10.1
inchangé) ; `wheel-component.md` **§9** (nouveau). Décisions utilisateur du 2026-11-22 (issues #316 / #317, ordres
`_work/tasks/planner-20261122-1405.md` et `-1440.md`).

- **[BREAKING]** `GameState.ROUE_WHEEL.SEGMENTS[].KIND` : valeur `bonus` **retirée** — un BONUS est désormais une marque
  sur une case à points. *Interne* : aucun client externe (front embarqué dans le binaire, buzzers non destinataires
  de `ROUE_WHEEL`) ; aucune donnée enregistrée réécrite.
- **[BREAKING]** Arrêt sur un BONUS : tour normal sur la valeur de la case (consonne, ou voyelle après l'arrêt), **plus
  de nouveau tour ni de relance** ; événement `BONUS` à la place de `LAND_VALUE`, avec `VALUE` = valeur de la case
  (§17.4). Remplace le comportement v12.1.0 (#308) — voulu.
- **[NEW]** `ROUE_WHEEL.SEGMENTS[].BONUS` (bool, sans `omitempty`) ; `GameState.ROUE_BONUS_MODE` (`EPHEMERAL` |
  `PERMANENT`, `""` hors manche) (§17.5, §17.6).
- **[NEW]** `game-config.json` `wheel.bonus_mode` (absent = `EPHEMERAL`) ; question `ROUE_BONUS_MODE` (présent =
  personnalisé, absent = global) ; champ de formulaire `roue_bonus_mode`, refus `400 ROUE_BONUS_MODE_INVALID` (§17.5).
- **[CHANGED]** Nombre de cases `N = V + B + P` : les BONUS ne comptent plus dans la roue ni dans la limite de 64 cases
  (§17.3).
- **[CHANGED]** Placement des BONUS : **tirés au hasard à chaque `START`**, répartis entre les intervalles qui séparent
  les BANQUEROUTE / PERDU pour homogénéiser la roue, **jamais voisins d'une case spéciale** (§17.2). **BANQUEROUTE,
  PERDU et valeurs inchangés** (§10.1, aucune roue d'exemple modifiée).
- **[CHANGED]** Nombre maximal de BONUS d'une roue = min(4, place libre entre les cases spéciales, règle « autant de
  cases à points normales que de cases spéciales ») ; au-delà, refus `ROUE_BONUS_COUNT_INVALID` (BONUS envoyé ou
  hérité) à l'enregistrement et désormais aussi dans `wheel-preview` ; au `START`, réduction, jamais de refus (§17.3).
  Une roue sans BONUS valable en v12.1 le reste.
- **[CHANGED]** `ROUE_WHEEL.SEGMENTS` peut changer pendant la manche : `BONUS` passe à `false` à la première lettre ou
  voyelle choisie après l'arrêt sur la case, en mode éphémère (§17.5).
- **[NEW]** `wheel-component.md` : prop de segment `mark: '' | 'bonus'` (case dorée + ruban sans texte, **logo 🎁 seul,
  ni montant ni « BONUS »** — valeur sur le bandeau ; `aria-label` « 800, BONUS » : seul l'affichage est limité à 🎁), retour à la couleur et au montant habituels par un fondu au retrait, sans recréer
  la roue (§9).

---
## [20261122] — v12.1.0 LOT-2 — ROUE : refus d'une composition à l'enregistrement (#309, revue M1 / M2)

`roue.md` révision 8.2, §16.5. Précision du contrat, alignée sur le comportement voulu ; **aucun champ ni payload ne
change, aucun BREAKING**.

- **[CHANGED]** `POST /questions` (`type=ROUE`) : la composition effective est validée **BONUS hérité du global
  compris** ; une composition qui dépasse 64 cases est refusée à l'enregistrement (`400`, rien n'est écrit), même si
  le BONUS n'est pas envoyé (M1). La réduction des BONUS et le repli sur la roue globale ne valent qu'au `START`.
- **[CHANGED]** Code de refus : dépassement de 64 cases dû au **seul** BONUS (envoyé ou hérité) → `400
  ROUE_BONUS_COUNT_INVALID` (comportement LOT-1 conservé) ; toute autre composition invalide → `400
  ROUE_WHEEL_INVALID` (M2 : le texte du §16.5 est aligné sur son tableau).

---
## [20261121-d] — v12.1.0 LOT-1 — ROUE : placement de la phrase sur le plateau (#310)

`roue.md` §3.1 (règle « Placement »). Correctif livré `051e5d9a`. **Aucun champ ni payload ne change, aucun BREAKING.**

- **[CHANGED]** Affichage seulement : la phrase est centrée verticalement dans les 4 lignes (décalage ⌊(4 − n) / 2⌋)
  et chaque ligne horizontalement, par une règle client unique (`boardLayout.js`) partagée par l'aperçu de l'éditeur
  et la TV / tablette. Les phrases de 1 ou 2 lignes, y compris celles des questions v12.0, s'affichent désormais à
  partir de la 2ᵉ ligne sur la TV et la tablette (auparavant dès la 1ʳᵉ).

---
## [20261121-c] — v12.1.0 LOT-2 — ROUE : composition de la roue par question (#309)

`roue.md` révision 8.1, **§16** (nouveau). Décisions utilisateur : retour QUALIF 12.1.0.1 n° 1 et choix sur le plan
LOT-2 (surcharge champ par champ). **Aucun BREAKING** : une question sans surcharge garde la roue globale ; une question
LOT-1 avec `ROUE_BONUS_COUNT` garde sa roue.

- **[NEW]** `game-config.json` `wheel.bonus_count` (0–4, absent = 0) : nombre de BONUS de la roue globale ; carte
  « Roue » en deux groupes, Points / Cases spéciales (§16.1).
- **[NEW]** Question `ROUE` : `ROUE_WHEEL_MAX_POINTS`, `ROUE_WHEEL_STEP`, `ROUE_WHEEL_BANKRUPT_COUNT`,
  `ROUE_WHEEL_LOSE_TURN_COUNT` — **présent = personnalisé, absent = global**, chacun seul ; champs de formulaire
  `POST /questions` (vide = global) et refus `400 ROUE_WHEEL_INVALID` sur la composition effective (§16.2, §16.5).
- **[CHANGED]** `ROUE_BONUS_COUNT` suit la même règle : absent = BONUS global (0 par défaut, comportement inchangé),
  présent = personnalisé, `0` compris (entier nullable).
- **[CHANGED]** Construction de la roue au `START` : composition effective champ par champ, durées toujours globales,
  repli sur la roue globale si la composition effective est devenue invalide (§16.3).

---
## [20261121-b] — v12.1.0 — ROUE : renvois §4 / §5 alignés sur §15.1.2 (#147)

`roue.md` rév. 7.3, §4 (`ROUE_BOARD`) et §5 (tableau des étapes, `ROUE_STEP`) : `*` (case éclairée) aussi en
`VOWEL_LIT`, `VOWEL_LIT` / `VOWEL_REVEALING` = étape 1 — renvoi vers §15.1.2, conforme à `roueStepOf`.
**Aucun changement de comportement ni de protocole, aucun BREAKING** (revue code-reviewer).

---
## [20261121] — v12.1.0 — ROUE : achat de voyelles (#147) et case BONUS (#308)

`roue.md` révision 7.2, **§15** (nouveau) ; renvois en tête, §3.1, §4, §8.3. Décisions utilisateur du 2026-11-21
(`.claude/workflow/cadrage-v12.1.0-decisions.md`, révision GATE 2 comprise). **Aucun BREAKING** : champs, valeurs et
actions ajoutés seulement. Changement de comportement par défaut **voulu** : l'achat de voyelles est activé pour les
questions existantes (moment « avant de tourner »).

- **[NEW]** Action `ROUE_BUY_VOWEL { LETTER }` (admin, animateur), selon le **moment** réglé sur la question :
  avant de tourner (`TURN` → `VOWEL_LIT` → `ROUE_FLIP` → `VOWEL_REVEALING` → `TURN`) et/ou après l'arrêt, à la place
  de la consonne (`LETTER` → `LIT` → `REVEALING` → `ANSWER`, puis voyelle suivante depuis `ANSWER`) ; 1 ou plusieurs
  voyelles selon le réglage de chaque moment ; voyelle absente → `TURN_END` ; débit de la cagnotte de manche, gain
  crédité au retournement (§15.1).
- **[NEW]** Sous-phases `VOWEL_LIT`, `VOWEL_REVEALING` (`ROUE_STEP` = 1) ; événements `VOWEL_HIT`, `VOWEL_MISS`, `BONUS` ;
  codes `ROUE_ERROR` `NOT_A_VOWEL`, `VOWELS_DISABLED`, `VOWEL_NOT_NOW`, `VOWEL_LIMIT_REACHED`, `INSUFFICIENT_BANK`, `LETTER_ALREADY_PROPOSED`,
  `NO_VOWEL_LEFT`.
- **[NEW]** `GameState` : `ROUE_BUY_VOWELS`, `ROUE_VOWEL_TIMING`, `ROUE_VOWELS_BEFORE`, `ROUE_VOWELS_AFTER`,
  `ROUE_VOWEL_PRICE`, `ROUE_VOWEL_GAIN`, `ROUE_VOWELS_LEFT`, `ROUE_TURN_VOWEL`, `ROUE_STOP_VOWEL`.
- **[NEW]** Question `ROUE` : `ROUE_BUY_VOWELS` (absent = activé), `ROUE_VOWEL_TIMING` (`BEFORE` | `AFTER` | `BOTH`,
  absent = `BEFORE`), `ROUE_VOWELS_BEFORE` / `ROUE_VOWELS_AFTER` (`ONE` | `MANY`, absent = `MANY`), `ROUE_VOWEL_PRICE` (absent = 250), `ROUE_VOWEL_GAIN` (`NONE` | `REFUND` | `PER_OCCURRENCE`, absent =
  `NONE`), `ROUE_BONUS_COUNT` (0–4, absent = 0) ; champs de formulaire `POST /questions` et refus `400` associés (§15.3).
- **[CHANGED]** `ROUE_FLIP` accepté aussi en `VOWEL_LIT` ; `ROUE_ANSWER` accepté aussi en `TURN` quand
  `ROUE_TURN_VOWEL` ; `ROUE_SPIN` accepté sans consonne restante quand un achat après l'arrêt est possible ;
  `ROUE_LETTERS` contient aussi les voyelles ; `*` de `ROUE_BOARD` aussi en `VOWEL_LIT`. Rétrocompatible (les clients
  sont servis par le même binaire).
- **[NEW]** Case de roue `KIND: "bonus"` : aucun gain, l'équipe garde la main et rejoue un tour ; nombre par question ;
  `bonus_count = 0` → roue identique à v12.0 (§15.2).
- **[CHANGED]** `POST /api/roue/wheel-preview` — champ facultatif `bonus_count`. Additif.

---
## [20261117-c] — v12.0.0 — ROUE : montée en 1 tour, essai « Tester » des réglages (#144, LOT-1)

`roue.md` §4, §5, §5.1, §6, §10, §10.2 (nouveau), §11.3 ; `wheel-component.md` §5, §8. Décisions utilisateur de la
QUALIF 12.0.0.8 (ordre `_work/tasks/planner-20261117-111500.md`). **Aucun BREAKING.**

- **[CHANGED]** `ROUE_WHEEL.SPIN_UP_MS` — `2 × SPIN_PERIOD_MS` au lieu de `4 ×` : pleine vitesse atteinte en **1 tour**
  (5 s par défaut au lieu de 10 s) ; arrêt automatique 15 s après le lancer par défaut (§4, §5.1, §6). Les autres
  règles de `[20261117-b]` sont inchangées : arrêt seulement à pleine vitesse pour tous, durée maximale comptée
  après la montée, appui ignoré. `spin_period_ms` : même défaut (2500), mêmes bornes.
- **[CHANGED]** `POST /api/roue/wheel-preview` — accepte trois durées facultatives (`spin_period_ms`, `spin_max_ms`,
  `stop_duration_ms`) et renvoie toujours `TIMING` (`SPIN_PERIOD_MS`, `SPIN_UP_MS`, `SPIN_MAX_MS`,
  `STOP_DURATION_MS`), durées effectives pour ces réglages (§11.3). Additif.
- **[NEW]** Essai de la roue — bouton « Tester » de la carte de réglage : anime les deux aperçus existants avec les
  valeurs non enregistrées, tirage côté client, aucune action serveur ni effet sur le jeu (§10.2).
- **[CHANGED]** `wheel-component.md` §5, §8 — `accelTurns = 1` ; l'adaptateur n'est pas recréé entre `SPINNING` et
  `STOPPING` ; l'essai réutilise l'adaptateur.
- Précision (§6) : le placement direct sur la case ne vaut que pour un écran qui se connecte pendant le freinage ;
  une tablette déjà affichée freine comme la TV.

---
## [20261117-b] — v12.0.0 — ROUE : montée en 2 tours, arrêt seulement à pleine vitesse (#144, LOT-1)

`roue.md` §4, §5, §5.1, §6, §8, §10, §12, §13 ; `wheel-component.md` §5, §8. Décisions utilisateur du 2026-11-17
(ordre `_work/tasks/planner-20261117-102000.md`). **Remplace** la montée de 1 500 ms de l'entrée `[20261117]`
ci-dessous. Aucun changement de protocole BuzzClick. Les deux **[BREAKING]** ne concernent que le mode `ROUE`, jamais
livré en production (v12.0.0 en cours) : aucun déploiement existant n'est touché.

- **[CHANGED]** `GameState.ROUE_WHEEL` — deux champs ajoutés : `SPIN_UP_MS` (durée de la montée, `4 × SPIN_PERIOD_MS`,
  calculée par le serveur) et `FULL_SPEED` (bool : pleine vitesse atteinte, `true` seulement en `SPINNING` après la
  montée ; `UPDATE` à la fin de la montée) (§4). Additif.
- **[BREAKING]** Action `BUTTON` en type `ROUE` — un appui de l'équipe qui a la main **pendant la montée** est
  désormais ignoré (il arrêtait la roue) ; l'arrêt par les joueurs n'est accepté qu'à pleine vitesse (§5.1).
- **[BREAKING]** Action `ROUE_STOP` — pendant la montée : refusée, `ROUE_ERROR` `NOT_FULL_SPEED`, **pour l'admin
  comme pour l'animateur** (elle était acceptée dès `SPINNING`). Décision utilisateur du 2026-11-17, qui remplace la
  première rédaction (`689140e6` : admin accepté à tout moment) (§5.1).
- **[NEW]** Code d'erreur `ROUE_ERROR` : `NOT_FULL_SPEED` (§8.3).
- **[CHANGED]** Minuteries de `SPINNING` — minuterie de montée (`SPIN_UP_MS`), puis durée maximale (`SPIN_MAX_MS`)
  armée seulement à la fin de la montée : l'arrêt automatique passe de `SPIN_MAX_MS` à `SPIN_UP_MS + SPIN_MAX_MS`
  après le lancer (10 s → 20 s par défaut) (§5.1). Réglages `spin_period_ms` et `spin_max_ms` : mêmes bornes, sens
  précisé (§10).
- **[CHANGED]** Animation de la roue (TV et tablette) — pleine vitesse atteinte en 2 tours à accélération constante ;
  roue non tapable pendant la montée ; client connecté en cours de rotation : vitesse de croisière directe ;
  freinage **toujours** depuis la croisière : aucun freinage depuis la montée (§6).
- **[CHANGED]** `wheel-component.md` §5 — `spin` : `accelTurns` (montée par distance) remplace `accelMs` ; nouvelle
  option `cruise` ; `land` part toujours de la vitesse de croisière (plus de vitesse de départ variable ni de
  « poursuite de la montée ») ; critères d'acceptation revus. §8 : l'adaptateur tire la montée de `ROUE_WHEEL.SPIN_UP_MS`.
- Correction de forme : `roue.md` §5, le paragraphe « `ROUE_STEP` est fonction de… » coupait le tableau des étapes
  depuis `8d91498a` ; replacé sous le tableau.

---
## [20261117] — v12.0.0 — ROUE : roue et indice sur la tablette, accélération au lancement (#144, LOT-1)

`roue.md` §6, §9, §12. Décisions utilisateur du 2026-11-17 après la QUALIF 12.0.0.2 (maquette
`vplayer_roue__wheel_tap_stop`). **Aucun BREAKING** : aucun champ, aucune action, aucun message ajouté ou modifié ;
aucun changement côté serveur ni de protocole BuzzClick.

- **[CHANGED]** Tablette joueur en type `ROUE` — la roue (`ROUE_WHEEL`, même forme que sur la TV) est affichée en
  permanence à la place du bouton d'arrêt ; l'équipe qui a la main touche la roue pour l'arrêter (action `BUTTON`
  existante) ; la catégorie et `ROUE_PRESENTATION` sont affichées sur leur propre ligne, jamais tronquées (§12).
- **[CHANGED]** Sérialisation TV et tablette — `QUESTION.ROUE_PRESENTATION` et `QUESTION.CATEGORY` déclarés champs
  publics à conserver (§9). Comportement déjà en place, désormais garanti par le contrat.
- **[CHANGED]** Animation de la roue (TV et tablette) — au lancement la roue accélère depuis l'arrêt jusqu'à la
  vitesse de croisière (un tour en `SPIN_PERIOD_MS`) en 1 500 ms, constante d'affichage ; le freinage part de la
  vitesse courante, y compris pendant la montée (§6). Purement visuel. **Remplacé le jour même** par l'entrée
  `[20261117-b]` (montée en 2 tours, arrêt seulement à pleine vitesse).
- **[CHANGED]** `ROUE_SET_TEAMS` — ne contrôle plus le nombre d'équipes, seulement leur existence et l'absence de
  doublon ; liste vide = effacement ; le comptage n'est appliqué qu'à `PREPARE` → `READY` et `FORCE_READY` (§8.1,
  §13, commit `1d2f7f03`). Assouplissement.

---
## [20261116] — v12.0.0 — mode de jeu ROUE « Roue de la Fortune » (#144, #145, LOT-1)

Nouveau contrat `roue.md` ; `wheel-component.md` §5 révisé, §7 mis à jour, §8 ajouté ; ligne `ROUE` de
`question-types.md` §7. Décisions utilisateur du 2026-11-16 (`_work/reports/plan-ambiguities-20261116-112244.md`,
Q1–Q4 ; ordre `_work/tasks/planner-20261116-112200.md`). **Aucun BREAKING** : types, actions et champs existants
inchangés ; aucun changement de protocole BuzzClick ; un `game-config.json` sans section `wheel` reste valide.

- **[NEW]** Type de question `ROUE` : champs `ROUE_PHRASE`, `ROUE_PRESENTATION`, `ROUE_MODE`
  (`SOLO | CHACUN_SON_TOUR | TANT_QUE_JE_GAGNE`, enum existant), `ROUE_GAINS_RULE` (`WINNER_ONLY | ALL_TEAMS`),
  `ROUE_WHEEL_LAYOUT` (`strip | arc`), `ROUE_SHOW_LETTERS` (`roue.md` §3).
- **[CHANGED]** `POST /questions` — champs de formulaire `roue_phrase`, `roue_presentation`, `ROUE_MODE`,
  `roue_gains_rule`, `roue_wheel_layout`, `roue_show_letters` pour `type=ROUE` ; refus `400` `ROUE_*` (§11.1). Additif.
- **[NEW]** `POST /api/roue/preview` — validation et mise en lignes d'une phrase, sans écriture (§11.2).
- **[NEW]** Champs `GameState` `ROUE_*` (sous-phase, étape 1 à 7, équipes, équipe suivante, cagnottes de manche,
  gain du tour, plateau avec cases éclairées, lettres, roue, dernier événement, gagnant, crédits), diffusés aux
  clients web, jamais persistés, jamais aux buzzers (§4).
- **[NEW]** Actions client → serveur : `ROUE_SET_TEAMS`, `ROUE_SPIN`, `ROUE_STOP`, `ROUE_LETTER`, `ROUE_FLIP`,
  `ROUE_ANSWER`, `ROUE_NEXT`, `ROUE_PASS`, `ROUE_REVEAL` ; admin : toutes ; animateur : `ROUE_SPIN`, `ROUE_STOP`,
  `ROUE_LETTER`, `ROUE_FLIP`, `ROUE_ANSWER`, `ROUE_NEXT` (§8.2) ; serveur → émetteur : `ROUE_ERROR` (§8).
- **[CHANGED]** Action `BUTTON` — en type `ROUE`, n'est acceptée que de l'équipe qui a la main pendant `SPINNING`
  (arrêt de la roue avant la durée maximale), sans statut `PAUSE` ; comportement inchangé pour les autres types (§5.1).
- **[CHANGED]** Sérialisation TV et tablette — `QUESTION.ROUE_PHRASE` retiré (§9). Additif (champ nouveau).
- **[CHANGED]** `GET/POST /game-config.json` — section `wheel` : 4 paramètres (points maximum, pas, nombre de
  BANQUEROUTE, nombre de TOUR PERDU ; pas inférieur au maximum, corrigé au diviseur le plus proche s'il ne le
  divise pas ; 64 cases au plus) et durées (tour, rotation maximale, freinage, retournement) ; champ en
  lecture `wheel_default` ; paramètres hors limites refusés `400` (§10). La roue est générée par le serveur (§10.1).
  Additif.
- **[NEW]** `POST /api/roue/wheel-preview` — roue générée pour des paramètres non enregistrés (§11.3).
- **[CHANGED]** Composant `Wheel` — `motion` implémenté sous une forme nouvelle (`spin` / `land`), sans horloge
  serveur ; la forme réservée en v11.4.0 (`from, to, turns, durationMs, startedAt`), jamais implémentée ni
  utilisée, est abandonnée ; `motion = null` inchangé (`wheel-component.md` §5, §8).

Précision après les tests du moteur (commit `38627055`) — `roue.md` §4, §5.1. **Aucun BREAKING** (mode nouveau) :

- **[CHANGED]** `ROUE_LAST_EVENT` — règle « un événement par action » : `SEQ` augmente d'exactement 1 par action ;
  l'entrée en `TURN_END` causée par `LETTER_MISS`, `LETTER_REPEAT`, `BANKRUPT` ou `LOSE_TURN` n'émet que l'événement
  de cause, sans événement `TURN_END` ; `TURN_END` n'est émis que par `ROUE_NEXT` reçu en `ANSWER` (ou en `TURN` sans
  consonne restante) ; `ROUE_NEXT` reçu en `TURN_END` n'émet rien.

Précisions après la revue du LOT-1.2 (dev-backend `ce4552b4`) — `roue.md` §9, §10, §11.1, §11.3. **Aucun BREAKING**
(mode nouveau) :

- **[NEW]** `POST /questions`, `type=ROUE` — refus `400` `ROUE_PRESENTATION_CONTAINS_PHRASE` quand la présentation
  contient la phrase à deviner (comparaison repliée) ; un champ `question` qui la contient est remplacé par la
  présentation ou par « Roue de la Fortune ».
- **[CHANGED]** Section `wheel` et `POST /api/roue/wheel-preview` — `max_points` limité à 1 000 000 ; au-delà, refus `400`.

---
## [20261112] — v11.8.0 — éditeur d'effets, import et export (#210, #305)

`light-effects.md` **révision 5, §11** ; table de `http-endpoints.md`. Décisions utilisateur du 2026-11-12
(`_work/reports/plan-ambiguities-20261112-100000.md`). **Aucun BREAKING** : le format de fichier (`version: 2`), le
séquenceur et les routes de v11.7.0 sont inchangés.

- **[NEW]** `GET /api/lighting/effects/{id}/download` — téléchargement du fichier d'un effet, natifs compris (§11.6).
- **[NEW]** `POST /api/lighting/effects/import` — import de fichiers avec validation par le schéma existant, statut par
  fichier (`imported`, `replaced`, `renamed`, `conflict`, `native`, `invalid`, `too_big`, `limit`) (§11.7).
- **[NEW]** `DELETE /api/lighting/effects/{id}` — suppression d'un effet utilisateur ou d'une surcharge ; natif refusé (§11.5).
- **[NEW]** `GET /api/lighting/effects/{id}/source` — texte et document JSON d'un effet pour l'éditeur (§11.2).
- **[NEW]** `POST /api/lighting/effects/draft` — validation, conversion grille ↔ texte et aperçus multi-tailles d'un
  brouillon, sans écriture (§11.3).
- **[NEW]** `PUT /api/lighting/effects/{id}` — création et enregistrement d'un effet utilisateur (§11.4).
- **[NEW]** Document d'effet : forme JSON d'échange d'un effet, aller-retour garanti avec le fichier (§11.1).
- **[CHANGED]** `GET /api/lighting/effects/{id}/preview` — champ additif `vars` par trame (rétrocompatible).
- **[NEW]** Identifiants réservés, refusés à l'enregistrement et à l'import : `reload`, `try`, `draft`, `import`. Un
  fichier déposé à la main avec un de ces `id` reste chargé comme en v11.7.0.

Précisions après la revue du LOT-1 (`_work/reports/code-reviewer-lot1-20261112-113000.md`, m1 et m2) — `light-effects.md`
§4.8, §11.4, §11.7, §11.9. **Aucun BREAKING** (routes nouvelles en v11.8.0) :

- **[NEW]** Un texte enregistré (`PUT`) ou importé qui contient un **alias YAML** (`*nom`) est refusé avec la ligne de
  l'alias ; aucun alias n'est développé. Comportement déjà livré (`internal/effects/store.go`), désormais au contrat.
- **[NEW]** Identifiants réservés étendus aux **noms de périphérique Windows** (`con`, `prn`, `aux`, `nul`, `com1`-`com9`,
  `lpt1`-`lpt9`) : refus à l'enregistrement et à l'import, avec message. Le chargement d'un fichier déposé à la main
  est inchangé.

Compléments du GATE 2 (2026-11-12, `plan-ambiguities-20261112-103000.md`, `-104000.md`) — **aucun BREAKING** :

- **[NEW]** `grid` dans les réponses de `…/{id}/source` et de `…/draft` : document sans cible voisine, chaque voisin
  (`gA-1`, `gA+1`) étant converti en variable de même rendu ; `editable: false` quand la conversion exacte est
  impossible (§11.2). Le format de fichier garde les voisins.
- **[NEW]** `POST /api/lighting/effects/draft/try` — essai d'un brouillon non enregistré sur une zone (§11.10).
- **[CHANGED]** Ordre canonique des actions écrites par la grille : fond, groupes, `gN`, puis variables dans l'ordre de
  déclaration (§11.1) ; lignes des variables affichées en haut de la grille (§11.8).
- **[CHANGED]** Usage de `POST /api/lighting/effects/{id}/try` par le catalogue : la zone est choisie par
  l'utilisateur et envoyée dans `zone` (route inchangée, §7.4).

Révisions 6 et 7 — évolutions du **format de fichier** (`light-effects.md` **§12**, décisions du 2026-11-12,
`plan-ambiguities-20261112-111000.md` et `-113000.md`). `version` reste `2`.

- **[BREAKING]** `gN` ne désigne plus le dernier groupe : c'est un nom de variable ordinaire. Un fichier qui emploie
  `gN` (cible ou départ) sans déclarer de variable `gN` est **refusé** avec le message « … pour le dernier groupe,
  écrivez g* » (§12.4). Touche uniquement un fichier **utilisateur** écrit pour la v11.7.0 ; **aucun effet natif**.
  Correction : remplacer `gN` par `g*`.
- **[NEW]** `g*` : le dernier groupe de la zone (cible ; vaut `N` dans une expression).
- **[NEW]** Départ et pas d'une variable en **expressions** : entiers, `N`, `g*`, `g<k>`, autre variable (départ
  seulement), `+ - * /` (division entière tronquée), parenthèses ; `gA: D; P` (avance) ou `gA: D` (suit) ; rebouclage
  des valeurs nulles et négatives ; boucle de dépendances refusée (§12.2). Les écritures v11.7.0 (`g1; +1`) gardent
  leur sens.
- **[CHANGED]** Limites relevées : **24 variables** par effet (8), **40 actions** par pas (16) ; pas constant non borné.
- **[CHANGED]** Document d'effet (§11.1) : `start` et `step` d'une variable sont des expressions en texte, `step: null`
  = « suit ». `grid` (§11.2) : un voisin est converti en variable qui suit (`gB: gA-1`), toujours exact ; une cible
  `g*` n'est plus convertie.
- **[NEW]** Éditeur (§11.8) : grille à nombre de groupes réglable (6 par défaut, 1 à 12), dernière ligne = `g*`.
- **Attention (sens inverse)** : un fichier qui utilise ces nouveautés est refusé par un serveur v11.7.0.

---
## [20261112] — v11.7.0 — précisions de l'aperçu d'effet après la revue LOT-3 (#299)

Source : `_work/reports/code-review-lot3-20261112-040000.md` (table des choix validés). Le code livré fait foi ; le contrat
est aligné. **Aucun changement de comportement, aucun BREAKING.**

- **[CHANGED]** `GET /api/lighting/effects/{id}/preview` (`light-effects.md` §7.3) — trois précisions : un groupe jamais
  écrit par l'effet apparaît avec la scène ordinaire simulée, blanc `[255,255,255]` à l'intensité `200` ; l'aperçu est
  calculé même quand `groups` est inférieur à `groupes_min` (l'interface lit `applicable` et annonce une simulation) ;
  `"frames": []` (jamais `null`) quand aucun pas n'est visible pour le nombre de groupes demandé, les autres champs
  restant renseignés.

---
## [20261111] — v11.7.0 — compléments de l'API pour le catalogue (#299, LOT-3)

Relevés par `dev-frontend` (`_work/handoff/dev-frontend-20261111-182000.md`) pour couvrir la maquette
`ambiance_page__effects_catalogue_zones`. Champs additifs, **aucun BREAKING** (l'aperçu n'est pas encore livré).

- **[NEW]** `GET /api/lighting/effects/{id}/preview` (`light-effects.md` §7.3) — par trame : `tick` (numéro du tick) et
  `step` (`"pre"` | `"pas:<n>"` | `"dernier"`, n à partir de 0 ; jamais `"post"`). **Une trame par tick**, même identique
  à la précédente (remplace « seulement si elle diffère »), plus une trame quand une couleur nommée change entre deux
  ticks. Au niveau de la réponse : `moment`, `tick_ms`, `chrono_s` (20 pour `chrono`, 0 sinon).
- **[CHANGED]** Durée de l'aperçu fixée au contrat et renvoyée dans `duration_ms` : 20 000 ms pour `chrono` et `calm`,
  **5 000 ms pour `score`** ; l'interface lit cette valeur. `fade_ms` retiré des états de groupe (pas de fondu).
- **[NEW]** `GET /api/lighting/effects` (§7.1) — `steps` : nombre de pas de la boucle de l'effet.
- **[CHANGED]** `POST /api/lighting/effects/{id}/try` (§7.4) — `seconds` par défaut : 5 pour un effet qui ne déclare que
  le moment `score`, 10 sinon.

---
## [20261111] — v11.7.0 — révision 4 : trois zones symétriques (ambiance, animateur, public), test à la vitesse réglée

Retour utilisateur sur la maquette du catalogue. **Rien n'est en PROD** ; les marques **[BREAKING]** valent par rapport
au code de la branche (Batch R : `34ced5bf`, `c25b1b13`, `2ce84d3b`, `d2104208`, `beb68938`).

- **[NEW]** Zones : `lighting.groups[].role` gagne `public` ; chaque zone a ses groupes `g1`…`gN` et son `g0` ; 12 groupes
  par zone. Zone public : non pilotée sans effet (ni scène, ni blanc fixe, rien au démarrage), insensible à ON / OFF /
  Flash, éteinte par l'interrupteur général et à l'arrêt, POST appliqué et tenu, état lu puis réécrit autour d'un essai.
  `light-effects.md` §2.1, §2.5.
- **[BREAKING]** Zone animateur : **un effet pour la zone**, rendu sur ses N groupes — plus un effet par groupe.
  Applicabilité (§4.7) : même règle pour les trois zones ; la règle « n'écrit que `g0` » est supprimée.
- **[BREAKING]** Réglages (§6, réécrit) : `lighting.effects.<zone>.<moment>` et `lighting.speeds.<zone>.<moment>`
  (`config.json`) ; `light.effects.<zone>.<moment>` et `light.speeds.<zone>.<moment>` (manche, API, état de jeu). Les clés
  `host_effects`, `host_speeds` et les formes à plat `effects.<moment>` / `speeds.<moment>` sont supprimées (la forme à
  plat d'une configuration antérieure est lue comme la zone `ambiance`).
- **[BREAKING]** Adressage d'état (§2.2) : `ZoneState.Area` + `Group` remplace les numéros négatifs `HostGroup(k)` ;
  groupes Hue `buzzmaster-host[-<n>]`, `buzzmaster-public[-<n>]` (remplacent `buzzmaster-general-host<k>`).
  `hue-bridge.md` §11.
- **[BREAKING]** `GET /api/lighting/effects` (§7.1) : `groups` et `applicable` deviennent des tables par zone ;
  `host_applicable` et `reason` supprimés ; `unresolved[].zone` ajouté.
- **[NEW]** `GET /api/lighting/effects` : `tick_ms` par effet (indication « plafonné » de la vitesse).
- **[CHANGED]** `POST /api/lighting/effects/{id}/try` (§7.4) : corps `{zone, speed, seconds}` ; sert au bouton « Tester »
  de l'onglet Effets (zone et vitesse du réglage) et à l'essai du catalogue (×1, zone ambiance) ; refus `mode` pour la
  seule zone ambiance. Passe du LOT-3 au LOT-2.
- **[CHANGED]** Forme de `group` : ajout de `"public<k>"` (`GET /api/lighting/lights`, `POST /api/lighting/groups/test`).
- **[CHANGED]** Précisions issues du Batch R, sans changement de comportement : numéro réel pour une cible directe, rangs
  parmi les groupes non vides pour les variables (§4.3) ; sans `pre`, le pas 0 est au tick 0 (§4.5) ; POST sans effet
  visible en zones ambiance et animateur (§4.5) ; changement de vitesse au tick suivant (§6) ; `degrade` livré avec le
  LOT-2 (§9).

---
## [20261111] — v11.7.0 — révision 3 : effets écrits pas à pas, groupes sans nom (#223, #225 — 2e refus du GATE LOT-1)

Modèle figé par l'utilisateur (`_work/reports/effects-chronogram-r2-20261111-223000.md`). **Rien n'est en PROD** ; les
marques **[BREAKING]** valent par rapport au code de la branche (LOT-1 Batch C, LOT-2 Batch 2.1 à 2.3).

- **[BREAKING]** Format d'effet (`light-effects.md` §4, réécrit) : **format unique pas à pas**, `version: 2`, mots-clés
  français — `nom`, `groupes_min`, `duree_tick_ms`, `boucle`, `variables`, `pre`, `pas`, `dernier`, `post`. Les motifs
  calculés (`uniform`, `shift`, `gauge`, `random`, `gradient`), `target`, `min_groups`, `looks`, `pattern`, `stages`,
  `duration_ms`, `fade_ms` sont **supprimés** ; un fichier `version: 1` est refusé.
- **[NEW]** Variables de groupe : progression `gA: g1; +1`, liste `gC: [g1, g4, g3, g7]`, voisins `gA+1` / `gA-1`, `gN`,
  rebouclage sur le nombre réel de groupes non vides. Règle d'avance : PRE et le premier pas 0 au départ, puis un cran
  par pas de la boucle joué ; PRE, `dernier` (LAST) et POST ne font pas avancer (§4.5, chronogramme de référence).
- **[NEW]** Sémantique des pas : un pas = un tick ; `g0` = toute la zone ; actions dans l'ordre écrit ; groupe non cité =
  état conservé ; groupe absent = action ignorée ; pas ne visant aucune cible existante = sauté ; LAST à chaque tour ;
  POST appliqué à la fin du moment sans retarder la scène suivante. Couleurs `#RRGGBB` ou `theme`, `equipe`, `urgence`,
  `scene`, résolues à chaque rendu.
- **[BREAKING]** Applicabilité (§4.7) : salle = `groupes_min` ; groupe animateur = effet qui n'écrit que `g0`.
  `GET /api/lighting/effects` : champ `target` supprimé, `min_groups` = `groupes_min`.
- **[BREAKING]** `lighting.groups[]` : `name` et `near_teams` **supprimés** (groupes désignés par leur rang) ; ignorés à la
  lecture d'un `config.json` antérieur, refusés à l'écriture. `light-effects.md` §2.1, `hue-bridge.md` §11.
- **[BREAKING]** Pulsation (§5.5) : effet natif pas à pas, **rendu non identique à v11.6.0** (phase basse blanche au-dessus
  de 10 s ; à 5 s, rouge à 50 % et battement régulier). Le test d'identité de `7a7a33aa` est remplacé.
- **[CHANGED]** Effets natifs (§9) : `pulsation`, `chenillard`, `chenillard-traine` (à partir de 5 groupes),
  `couleur-equipe`, `degrade`. **Retirés du milestone** : `remplissage` (#300), `vague` et `vague-lente` (#301),
  `scintillement` (#302).
- **[NEW]** *(ajout à la validation)* Vitesse réglable à l'usage : `lighting.speeds.<moment>` et
  `lighting.host_speeds.<id>.<moment>` (`config.json`) ; `light.speeds.<moment>` et `light.host_speeds.<id>.<moment>`
  (réglages de manche, `GET /api/ambiance/settings`, `AMBIANCE_EFFECTIVE`) ; valeurs `0.5 | 0.75 | 1 | 1.5 | 2`, défaut `1` ;
  tick réel = `duree_tick_ms` ÷ vitesse, plancher 250 ms ; le fichier d'effet n'est pas modifié. `light-effects.md` §6,
  `ambiance-settings.md` §10.
- Sans changement : dossier d'effets, natifs embarqués, surcharge par `id`, rechargement à chaud, erreurs fichier / ligne
  (§3) ; lecteur, moments, précédence (§5.1 à §5.4) ; réglages par moment, salle et par groupe animateur (§6) ; groupes
  animateur multiples et essai de groupe en séquence (§2.4, §2.5) ; aperçu calculé par le serveur et essai d'effet (§7).

---
## [20261111] — v11.7.0 — `hue-bridge.md` §11 aligné sur les groupes animateur multiples (#225, #223)

- **[CHANGED]** Correction rédactionnelle, sans changement de comportement : le §11 de `hue-bridge.md` gardait trois
  formulations d'avant le GATE LOT-1 (« un seul » groupe animateur, `lighting.GroupHost (-1)` / `buzzmaster-general-host`,
  `"host"`, et `lighting.host_effects {chrono, calm, score}` en forme plate). Elles sont alignées sur `light-effects.md`
  §2.1, §2.5, §6 et sur le code (3d3e5426) : plusieurs groupes animateur, `HostGroup(k) = -k`,
  `buzzmaster-general-host<k>`, `"host<k>"`, `lighting.host_effects { "<id>": { chrono, calm, score } }`.

---
## [20261111] — v11.7.0 — corrections du GATE LOT-1 refusé (#225, impacts #223)

Retour utilisateur sur la QUALIF 11.7.0.2. **Aucun de ces points n'a été livré en PROD** ; les marques **[BREAKING]**
ci-dessous valent **par rapport au code déjà livré sur la branche** (LOT-1, LOT-2 Batch 2.1 / 2.2), à reprendre.

- **[BREAKING]** Groupes animateur **multiples** : la limite « un seul » est levée (4 au plus, 12 groupes de salle au
  plus). Rang propre A1, A2… ; `ZoneState.Group = -k` (`lighting.HostGroup(k)`, remplace la constante unique
  `GroupHost`) ; groupes Hue `buzzmaster-general-host<k>` (remplace `buzzmaster-general-host`). `light-effects.md` §2.1,
  §2.2, §2.5 ; `hue-bridge.md` §11.
- **[BREAKING]** Forme de `group` (`GET /api/lighting/lights`, `POST /api/lighting/groups/test`) : `"host"` devient
  `"host<k>"` (`"host1"`, `"host2"`…). `light-effects.md` §2.4.
- **[BREAKING]** `lighting.host_effects` / `light.host_effects` : de `{chrono, calm, score}` à une **table par groupe
  animateur** `{"<id>": {chrono, calm, score}}` ; `Sources` de même forme ; `id` de groupe inconnu écarté sans erreur ;
  ancienne forme plate ignorée à la lecture. `light-effects.md` §6, `ambiance-settings.md` §10.
- **[NEW]** `lighting.groups[].id` — identifiant stable, attribué par le serveur s'il est absent. `light-effects.md` §2.1.
- **[BREAKING]** `POST /api/lighting/groups/test` — **séquence visible** en 6 pas d'une seconde (éteint, blanc 50 %, blanc
  100 %, rouge, vert, bleu) puis retour à l'état vivant ; réponse **immédiate** `{"ok":true,"duration_ms":6000}` ;
  portée par `Scene()` et l'écrivain (aucune écriture directe au pilote) ; un nouvel essai remplace le précédent ; `429`
  et `500` ne sont plus renvoyés (`400`, `409`, `503` conservés). `light-effects.md` §2.4.
- **[NEW]** `POST /api/lighting/groups/test/stop` — arrête l'essai en cours. `light-effects.md` §2.4.
- **[CHANGED]** Lecteur d'effets : une trame indépendante **par** groupe animateur non vide. `light-effects.md` §5.3.
- Sans changement : `near_teams` (origine de la vague, groupes de salle seulement) ; l'essai d'un effet du catalogue
  (§7.4) ne joue jamais sur un groupe animateur.
- Interface : bouton « Créer un groupe par ampoule » supprimé (maquette `ambiance_page__light_groups_multi_host`).

---
## [20261111] — v11.7.0 — sémantique du motif `gradient` (#223, LOT-2 Batch 2.1)

Deux interprétations remontées par `test-writer` sur l'implémentation 1bc18a87 ; règle fixée en `light-effects.md` §4.3.1.

- **[CHANGED]** `travel: none` — dégradé **fixe du premier au dernier arrêt** (groupe 1 = premier arrêt, dernier groupe =
  dernier arrêt) ; `repeat` n'a aucun effet et le dégradé ne reboucle **jamais** sur le premier arrêt. Le rendu actuel
  (rebouclage) est **non conforme**.
- **[CHANGED]** `travel: outward` (et `forward` / `backward` avec `repeat: false`) — **propagation dans le temps** depuis
  un groupe de départ : front à la distance d au pas d, chaque groupe atteint parcourt les arrêts un par pas puis reste
  sur le dernier (`repeat: false`) ou reboucle (`repeat: true`). L'atténuation selon la distance à l'origine de
  l'implémentation actuelle est **non conforme** à l'intention de la vague (#301).
- **[CHANGED]** `travel: forward` / `backward` avec `repeat: true` — anneau fermé qui tourne d'un groupe par pas.
- **[NEW]** paramètre optionnel `rest: look` du motif `gradient` (apparence des groupes non encore atteints ; absent ⇒
  aucun état émis, le groupe garde la scène de salle). Validation : `rest` / `origin` réservés à la propagation.
- **[CHANGED]** §9 — natifs `vague` (crête blanche puis couleur de l'équipe, `rest` explicite), `vague-lente` (anneau),
  `degrade` (premier → dernier arrêt) précisés.

---
## [20261111] — v11.7.0 — applicabilité d'un effet `target: all` (#223, LOT-2)

- **[CHANGED]** `light-effects.md` §4.6 — levée d'une ambiguïté (remontée par `test-writer`) : un effet `target: all` est
  **toujours applicable**, même sans aucun groupe (N = 0) ; il écrit un seul état sur la zone générale entière
  (`Group 0`). `min_groups` ne concerne que `target: groups` (absent ou 1 avec `target: all`, sinon erreur de validation) ;
  `target: all` n'accepte que le motif `uniform`. Non-régression v11.6.0 : `pulsation` jouée sans groupe.
- **[CHANGED]** Groupe animateur (§2.5, §9) : un effet `target: all` lui est toujours applicable ; `target: groups` si
  `min_groups` ≤ 1. `couleur-equipe` devient `target: all` (jouable en salle sans groupe).
- **[CHANGED]** `GET /api/lighting/effects` (§7.1) — champs additifs `target` et `host_applicable` ; `min_groups` = 0 pour
  un effet `target: all`.

---
## [20261111] — v11.7.0 — nommage des clés d'effet figé avant le LOT-2 (#223)

- **[CHANGED]** Précision, sans changement de comportement : `light-effects.md` §2.5 écrivait `light.host_effects` et
  `hue-bridge.md` §11 `lighting.host_effects`. Les **deux sont exacts**, chacun dans son fichier : `config.json` porte
  `lighting.effects.<moment>` et `lighting.host_effects.<moment>` (valeur globale) ; le modèle de réglages (`rounds.json`
  → `Round.AMBIANCE`, `ROUNDS_UPDATE`, `GET /api/ambiance/settings`, `AMBIANCE_EFFECTIVE`) porte `light.effects.<moment>`
  et `light.host_effects.<moment>`. Même règle que `lighting.default_mode` ↔ `light.mode` (v11.6.0). Table normative
  ajoutée à `light-effects.md` §6 ; §2.5, §7.5, `hue-bridge.md` §11 et `http-endpoints.md` alignés (ligne
  `POST /config.json {"lighting":{"host_effects"}}` ajoutée).

---
## [20261111] — v11.7.0 — amendements après la revue LOT-1 (#225)

Source : `_work/reports/code-review-lot1-20261111-150000.md`, « Arbitrage des écarts » 1 à 4. Le code livré fait foi ; le
contrat est aligné.

- **[CHANGED]** `GET /api/lighting/lights` et `POST /api/lighting/groups/test` — forme de `group` figée : `0` (hors
  groupe) | `n ≥ 1` (groupe de salle) | `"host"` (groupe animateur). `light-effects.md` §2.4, `hue-bridge.md` §11.
- **[CHANGED]** Groupes vides (`light-effects.md` §2.1) — levée d'une contradiction : un groupe vide **garde son
  numéro** et est **ignoré du séquenceur** ; N = nombre de groupes de salle **non vides** ; le séquenceur rend sur la
  suite des groupes non vides et écrit avec les numéros réels. **À respecter au LOT-2** (tâches 9 et 12).
- **[CHANGED]** `POST /api/lighting/groups/test` — erreurs = formes de `/api/lighting/test` (`400`, `409`, `429`, `500`,
  `503`) ; « `502` » retiré. Même règle annoncée pour `POST /api/lighting/effects/{id}/try` (LOT-3).
- **[CHANGED]** Groupe Hue `buzzmaster-general` — exclut les ampoules du groupe animateur ; `buzzmaster-ambiance` les
  inclut toujours. `light-effects.md` §2.3, `hue-bridge.md` §11.
- Aucun **BREAKING** (API non encore publiée en PROD).

---
## [20261111] — v11.7.0 — Ambiance lumière : groupes d'ambiance et effets déclaratifs (#225, #223, #299, #300, #301, #302, #211)

- **[NEW]** `contracts/light-effects.md` — groupes d'ambiance (`lighting.groups[]`), fichiers d'effets YAML
  (`data/files/effects/`, natifs embarqués, surcharge par `id`, rechargement à chaud, fichier invalide écarté et signalé),
  schéma d'un effet (apparences, motifs `uniform` / `shift` / `gauge` / `random` / `gradient`, étapes), séquenceur
  (`internal/effects` + lecteur dans `internal/ambiance`), précédence, budget d'écriture, 7 effets natifs.
- **[NEW]** `lighting.groups[] {name, lights[], near_teams[]}` (`config.json`) ; `POST /api/lighting/groups/test`. LOT-1.
- **[NEW]** `lighting.effects {chrono, calm, score}` (`config.json`) ; `Settings.LightEffects` / `Partial.LightEffects`,
  JSON `light.effects.<moment>` (global ← manche) ; `GameState.AMBIANCE_EFFECTIVE.SETTINGS.light.effects` toujours
  sérialisé ; `Round.AMBIANCE.light.effects` accepté par `ROUNDS_UPDATE` (refus `INVALID_AMBIANCE` si `id` inconnu ou
  moment non déclaré). `ambiance-settings.md` §10. LOT-2 (`chrono`), LOT-4 (`calm`), LOT-5 (`score`).
- **[NEW]** `GET /api/lighting/effects`, `POST /api/lighting/effects/reload` (LOT-2) ;
  `GET /api/lighting/effects/{id}/preview`, `POST /api/lighting/effects/{id}/try`, `POST /api/lighting/effects/try/stop`
  (LOT-3). `http-endpoints.md` §Lighting — groupes et effets.
- **[NEW]** *(amendement du GATE 2)* Groupe animateur : `lighting.groups[].role` (`salle` | `animateur`, un seul
  animateur), constante `lighting.GroupHost = -1`, blanc fixe par défaut, hors effets de salle, hors `ON` / `OFF` / Flash
  (LOT-1) ; `lighting.host_effects {chrono, calm, score}` / `light.host_effects.<moment>` global ← manche (LOT-2) ; effet
  natif `couleur-equipe` ; `POST /api/lighting/groups/test {"group":"host"}`. `light-effects.md` §2.5.
- **[CHANGED]** `lighting.ZoneState` — champ additif `Group int` (0 = toute la zone, comportement actuel).
  `lighting.md` §13.
- **[CHANGED]** `hue.LightSpec` — champ additif `Group` ; groupes Hue `buzzmaster-general-<n>` ; une seule écriture
  `buzzmaster-general` conservée quand toutes les ampoules générales ont le même état. `hue-bridge.md` §11.
- **[CHANGED]** `GET /api/lighting/lights` — champ additif `group` par ampoule.
- **[CHANGED]** Pulsation chronomètre (`lighting.md` §8.2) — devient l'effet natif `pulsation`, rendu identique exigé ;
  n'est plus le seul rendu du chronomètre (`light.effects.chrono`).
- **[CHANGED]** `go.mod` — `go.yaml.in/yaml/v4` passe de dépendance indirecte à directe (déjà dans la liste de
  `TestCA7_NoNewThirdPartyDependency`, aucun nouveau module).
- **[CHANGED]** Sauvegarde / restauration — `data/files/effects/` (hors `natifs/`) inclus dans la catégorie `ambiance`.
- Aucun **BREAKING** : `config.json` sans `lighting.groups` ni `lighting.effects`, `rounds.json` sans `light.effects`
  ⇒ comportement v11.6.0 exact ; protocole buzzer inchangé.

---
## [20261109] — v11.6.0 révision 3 — fichiers de son par manche (#290, LOT-4 Batch 2, GATE LOT-4 refusé)

- **[CHANGED]** `ambiance-settings.md` §2 — **D7′** : annule « les fichiers des sons sont hors surcharge » ; les 15 bruitages et le
  décompte sont surchargeables **par fichier** et par manche (`Settings.SoundFiles` / `Partial.SoundFiles`, JSON `sound.files`,
  `Sources.sound.files` ∈ `global | round`, jamais `direct`). Nouveau **§9** (stockage `data/files/sounds/rounds/<ID>/<cue>.wav`,
  API, lecture/repli, nettoyage, composant).
- **[NEW]** `GET /api/rounds/{id}/sounds`, `POST /api/rounds/{id}/sounds/{cue}`, `DELETE …/{cue}`, `POST …/{cue}/test`
  (`http-endpoints.md` §Rounds sounds) — effet immédiat, validation/conversion identiques au catalogue, `rounds.json` sous le verrou
  des questions.
- **[NEW]** `audio.RelBank.PCMAt(rel)` (interface **optionnelle**, type-assertée sur la `Bank` — revue LOT-4b m2 : `Bank` inchangée,
  comportement identique), `audio.Engine.PlayCueAt(c, rel)` avec repli sur `<cue>.wav` (`sound.md` §15).
- **Limite connue** (revue LOT-4b m3) : sous Windows, remplacer un fichier de manche pendant sa lecture peut échouer transitoirement
  (`os.Rename`, « Accès refusé ») — relancer l'envoi. `sound.md` §15.
- **[CHANGED]** `Round.AMBIANCE.sound.files` (`models.md` §Manches) ; `ROUNDS_UPDATE` **ignore et conserve** `sound.files`
  (`websocket-actions.md`) ; manche supprimée ⇒ dossier supprimé ; `AMBIANCE_EFFECTIVE` expose `sound.files` (`game-state.md`).
- Aucun **BREAKING** : `rounds.json` sans `sound.files` = comportement LOT-4 livré ; `PlayCue` inchangé.

---
## [20261109] — v11.6.0 — Ambiance : portée étendue (#283, #232, #235, #231, #290 — Phase 0, tous lots)

- **[NEW]** `contracts/ambiance-settings.md` — modèle mutualisé des réglages de comportement son + lumière (`Settings` /
  `Partial` / `Resolve`), précédence **global ← manche ← geste direct** champ par champ (D1′), périmètre D7 (fichiers de
  sons, matériel, `sound.enabled` jamais surchargeables), accesseur unique `a.ambianceSettings()` + test-garde, composant
  React unique `AmbianceSettingsPanel` (modes global / override). LOT-4.
- **[NEW]** `GET /api/ambiance/settings` `{global, effective, sources, round_id, round_override}`. LOT-4.
- **[NEW]** `GameState.AMBIANCE_EFFECTIVE {SETTINGS, SOURCES, ROUND_ID}` (toujours sérialisé, tous clients web) ;
  `GameState.QUESTION_SOUND_OWNER` (`"" | HOST | CARD:<id> | ENTRACTE`). `game-state.md`.
- **[NEW]** `Round.AMBIANCE` (`Partial`, `{}` = hérité) dans `rounds.json` / `GameState.ROUNDS[]` ; `ROUNDS_UPDATE`
  `ROUNDS[].AMBIANCE` (absent = conserver), refus `INVALID_AMBIANCE`, `ROUNDS_UPDATE_RESULT.ROUNDS[].AMBIANCE`.
  `models.md` §Manches, `websocket-actions.md`. LOT-4.
- **[NEW]** `lighting.default_mode` (`config.json`, absent ⇒ `AUTO`, D8) — mode d'éclairage persisté et résolu par manche ;
  `POST /api/lighting/mode` reste un geste direct. `lighting.md` §12, `http-endpoints.md`. LOT-4.
- **[NEW]** 8 cues par type (`qcm-indice`, `memory-carte`, `memory-paire`, `memotion-selection`, `memotion-fin-carte`,
  `rafale-bonne`, `rafale-mauvaise`, `rafale-fin-lot`), `audio.Cue.Type()`, `audio.AllCues()`, règle « une cue par site » ;
  `GET /api/sounds.cues[].type`. `sound.md` §2.1 amendement. LOT-3.
- **[CHANGED]** *(LOT-3, code livré 042fe976)* `rafale-fin-lot` : émise par le nouveau callback `Engine.OnRafaleLotEnd` (réservoir
  épuisé / maximum atteint, classique + carte) et non par `OnRafaleAnswer next == nil` (inexistant en fin de manche) ; le chrono
  de lot est le chrono global ⇒ `temps-ecoule` inchangé. Les autres questions D4 du handoff (`rafale-mauvaise` via `OnRafaleInvalid`,
  `memory-carte` puis `perdu`) sont laissées à la review LOT-3. `sound.md` §2.1.
- **[CHANGED]** *(revue LOT-3, m1)* ordre à la dernière bonne réponse RAFALE : `rafale-bonne` **puis** `rafale-fin-lot` (corrige l'ordre
  « fin-lot puis bonne » acté dans f0aef23b). `sound.md` §2.1.
- **[NEW]** `MotionCard.SOUND / SOUND_TIMER_DELAYED / SOUND_LOOP` (champs communs de carte, préservés par `ID` côté
  serveur) ; multipart `motion_card_<id>_sound[_cleared|_timer_delayed|_loop]` ; son d'hôte MEMOTION au START, son de carte
  au retournement (remplace l'hôte, sans reprise — D9), son d'ENTRACTE (boucle) à `ENTRACTE_SET`. `sound.md` §14,
  `question-types.md` §3.1/§11.5, `http-endpoints.md`, `websocket-actions.md`. LOT-2.
- **[CHANGED]** `GET /api/sound/status` — champs additifs `enabled`, `output ∈ {ok, unavailable, disabled, restart_required}`,
  `reason`, `restart_required`, `muted_source` ; journal de démarrage `AUDIO` normalisé. `http-endpoints.md`. LOT-1 (#283).
- **[NEW]** `audio.SetLogger(Logger)` — `type Logger func(level LogLevel, format string, args ...any)`, `type LogLevel int`
  (`LogInfo`, `LogWarn`, `LogError`) : logger injecté dans `internal/audio`, remplace les `log.Printf` ; **signature actée après revue LOT-1**
  (le plan disait `func(string, ...any)` sans niveau). `http-endpoints.md` §status (#283).
- **[CHANGED]** Uploads sonores (`/api/sounds/{cue}`, `/api/sounds/decompte`, `POST /questions sound`, cartes) — un WAV PCM
  non canonique est **converti** à l'upload (Go pur, FIR fenêtré, repliement < −40 dB) au lieu d'être refusé ; `.mp3`
  toujours refusé ; réponses `converted`, `source_format` ; plafond d'entrée brute 4 × canonique. `sound.md` §3 amendement,
  `http-endpoints.md`. LOT-1 (#232).
- **[CHANGED]** `POST /questions` — `sound`/`sound_loop` acceptés pour MEMORY, ENTRACTE, hôte MEMOTION (champ commun,
  §10.4bis — décision d'éditeur) ; `sound_timer_delayed` ignoré pour ENTRACTE et hôte MEMOTION ; réponse `card_warnings[]`.
  LOT-2.
- **[CHANGED]** *(revue LOT-2, m4 — écarts livrés actés)* : réglages de carte `motion_card_<id>_sound_timer_delayed` /
  `_sound_loop` **tri-valués** (`"true"` / `"false"` explicite / absent = conservé) ; `phaseRules.showSoundRow(phase, question,
  selectedCardId = null)` (3ᵉ paramètre optionnel, rétrocompatible) ; MEMORY écrit `SOUND_TIMER_DELAYED` **sans condition**
  `USE_TIMER` (aucun changement moteur) ; `RESTORE` coupe le média courant (hôte / carte / entracte). `sound.md` §14.2/§14.4,
  `http-endpoints.md` §POST /questions. Libellés livrés : « Son de la manche » (hôte MEMOTION), « Son de l'entracte »,
  « Lecture de la carte » (éditeur de carte, maquette §03 disait « Lecture ») — consignés dans `docs/mockup/DECISIONS.md`.
- **[CHANGED]** `POST /config.json {"sound":{muted|cues_disabled|countdown_*}}`, `POST /api/lighting/mode` = gestes
  **directs** (couche directe + global seulement hors surcharge de manche) ; réponse `scope: global|round`. `sound.md` §11.2
  amendement / §15. LOT-4.
- Aucun **BREAKING** : toute clé nouvelle a une valeur zéro égale au comportement v11.5.0 ; `config.json`, `rounds.json`,
  `question.json` existants se chargent et se jouent à l'identique.

---
## [20261106] — Catégories : diffusion temps réel `CATEGORIES_CHANGED` (#285, v11.4.0, LOT-4 — révision 2)

- **[NEW]** WS `CATEGORIES_CHANGED` (Server→Client, `admin`/`tv`/`vplayer`/`anim`) — après toute écriture de catégorie
  (`POST`, `PUT`, icône, `DELETE`) : `{ CATEGORIES: <liste résolue = GET /api/categories>, CHANGE: {TYPE, KEY}, TS }`.
  Décision utilisateur : la TV et le VJoueur reflètent renommage, couleur, icône, création, suppression **sans
  rechargement**. Pas de rejeu au `HELLO`. `websocket-actions.md`, `websocket-endpoints.md`, `ws-payload-serialization.md`.
- **[CHANGED]** `OnCategoriesChanged` (rappel interne `HTTPServer` → `App`) prend `CategoryChange{Type, Key}` ; ordre :
  `CATEGORIES_CHANGED` → `QUESTIONS` → `NotifyState()`. `http-endpoints.md` §Catégories (PUT, icône, DELETE N., Frontend).
- **[CHANGED]** Frontend : `useCategories` applique la liste du message (plus de refetch sur `QUESTIONS`, évènement
  `window` `buzz:questions-update` retiré) ; `?v=<TS>` d'icône piloté par le message.
- **[CHANGED]** `DELETE /api/categories/{key}` — `409 category in use` aussi quand `history.events > 0` sans question ni
  réservoir (revue LOT-4 MAJEUR : la suppression réécrit l'historique ⇒ confirmation obligatoire). Dialogue frontend inchangé.
- **[CHANGED]** Clé de catégorie : regex alignée sur le code `^[\p{L}\p{N}_]{1,50}$` (Unicode, `CINÉMA` accepté — le
  contrat disait `[A-Z0-9_]`) ; **nouveau refus `400 reserved name`** des noms réservés Windows (`CON`, `PRN`, `AUX`,
  `NUL`, `COM1-9`, `LPT1-9`) à `POST /api/categories`.

---
## [20261105] — Catégories : renommage, couleur, icône, suppression + fusion historique (#285, v11.4.0, LOT-4)

- **[CHANGED]** `GET /api/categories` — `name`/`color` **résolus** (surcharge sidecar `<KEY>.json {name?, color?}`,
  intégrées comprises) ; `color` des personnalisées = valeur stockée ou `""` (le repli `#6b7280` quitte la réponse,
  reste un repli frontend) ; nouveaux `questionCount`, `rafaleCount`. Rétrocompatible pour tout client qui traitait
  déjà `""`.
- **[CHANGED]** `POST /api/categories` — champ `color` optionnel ; icône **≤ 2 Mio** + `http.DetectContentType`
  (`413`/`400` nouveaux — avant : 10 Mio sans contrôle de contenu).
- **[NEW]** `PUT /api/categories/{key}` `{name?, color?}` — intégrées et personnalisées, clé immuable, aucune
  réécriture des questions/historique ; notifie l'ambiance.
- **[NEW]** `POST /api/categories/{key}/icon` — personnalisées seulement (`400` sur une intégrée, pas de `DELETE`).
- **[CHANGED]** Toute écriture de catégorie (`POST`, `PUT`, `POST …/icon`, `DELETE`) ⇒ `409 game in progress` hors
  {`STOPPED`, `NEW_GAME`, `REVEALED`} (décision utilisateur). Mode `delete` : les cartes MEMOTION de la catégorie sont
  supprimées de leur question hôte (hôte conservée) ; mode `reassign` : cartes ⇒ `""`.
- **[NEW]** `DELETE /api/categories/{key}` `{mode: reassign|delete}` — `400` intégrée, `404`, `409 game in progress`,
  `409 category in use` (+ compteurs pour le dialogue) ; fusion de l'historique dans « Sans catégorie »
  (`QUESTION_CATEGORY` ⇒ `""`, `CATEGORY_BREAKDOWN` fusionné), sauvegarde `history.json.bak-<ts>` (5 conservées),
  écriture atomique ; réaffectation ou suppression des questions, cartes et réservoir ; `RAFALE_CATEGORIES` nettoyés.
- **[CHANGED]** `lighting.md` §8 — la couleur de catégorie (réglable, personnalisées comprises) pilote l'ambiance ;
  `""` ⇒ blanc ; `OnCategoriesChanged` ⇒ `NotifyState()`.
- **[CHANGED]** `GET /history` / `GET /palmares` — note de fusion ; bucket `UNKNOWN` affiché « Sans catégorie ».
- Non BREAKING : aucun fichier existant modifié sans action ; aucun champ `GameState`, aucune action WebSocket.
  Clé de chemin validée `^[A-Z0-9_]{1,50}$`, nom disque jamais dérivé du `Filename`.

---
## [20261105] — Son de décompte + lecture en boucle (#287, #288, v11.4.0, LOT-3)

- **[NEW]** `sound.md` §12 — son de décompte : troisième chemin audio (`cmd/server/countdown_sound.go`, second
  `audio.MediaPlayer` sur le contexte `oto` partagé), fichier `data/files/sounds/decompte.wav` (défaut synthétisé 2 s,
  limites du média de question), config `sound.countdown_disabled` / `sound.countdown_once` (zéro = actif, en boucle),
  rappels moteur `OnAnswerTimerStarted(AnswerTimerStart)` (global + carte MEMOTION — **jamais** par question RAFALE :
  sonorisation par manche) et `OnMotionCardTimeUp`, exclusion « jamais si média » (tout `SOUND`), au buzz tout continue,
  PAUSE/CONTINUE = pause/reprise, arrêt sur expiration, STOP, REVEAL, `Ready`, NEW_GAME, `muted`.
- **[NEW]** `sound.md` §13 — `Question.SOUND_LOOP` (`omitempty`), multipart `sound_loop`, **combinable** avec
  `SOUND_TIMER_DELAYED` (chrono à la fin du 1ᵉʳ passage, `onNaturalEnd` émis une fois par `PlayLoop`) ;
  `MediaPlayer.PlayLoop` (amendement §10.2) ; §10.6
  amendé (boucle désormais dans le périmètre) ; au buzz la boucle continue (`OnBuzzerPress` reste non câblé).
- **[CHANGED]** `GET /api/sounds` — tableau `long` ajouté (`decompte`, `kind:"countdown"`, `enabled`, `loop`) ;
  `cues` byte-identique. `POST /api/sounds/restore-defaults` restaure 7 + 1 fichiers.
- **[NEW]** `POST /api/sounds/decompte`, `…/decompte/restore`, `…/decompte/test` — branche dédiée, `soundCueFromString`
  inchangé ; validation `ValidateQuestionSound` (30 s / 6 Mio).
- **[CHANGED]** `POST /config.json` — section `sound` accepte `countdown_disabled`, `countdown_once` (fusion champ par
  champ, effet de bord : arrêt du décompte à la désactivation).
- **[CHANGED]** `models.md` §SOUND — `SOUND_LOOP`.
- Non BREAKING : aucun champ `GameState`, aucune action WebSocket nouvelle ; `config.json` et `question.json` existants
  inchangés (valeurs zéro = comportement v11.4.0 LOT-2) ; `game-state.md`, `ws-payload-serialization.md` inchangés.
  Coût assumé : les faux `audio.MediaPlayer` des tests gagnent `PlayLoop`.

---
## [20261105] — RAFALE alphabétique + composant Wheel (#282, v11.4.0, LOT-2)

- **[NEW]** `rafale.md` §15 — option de manche `RAFALE_ALPHABETICAL` (bool, `omitempty`) et `RAFALE_WHEEL_LAYOUT`
  (`strip` défaut | `arc`, `omitempty`), multipart `rafale_alphabetical` / `rafale_wheel_layout` ; normalisation
  `rafaleAlphaKey` (accents, casse, articles initiaux) ; tirage par passes A→Z cyclique (une réponse par lettre par
  passe) ; `GameState.RAFALE_CURRENT_LETTER` (string) et `RAFALE_LETTERS` ([]string, jamais nil), diffusés à tous
  les clients web ; tests de fuite amendés (une lettre, jamais `ANSWER`/`NEXT`).
- **[CHANGED]** `GET /api/rafale/pool` — champ `LETTERS` ajouté (rétrocompatible).
- **[CHANGED]** `RAFALE_ANSWER.NEXT` — champ `LETTER` ajouté (`rafale.md` §15.10, ajout 2026-11-05 sur écart Batch 2) :
  lettre normalisée de la question pré-tirée, `""` hors option, jamais `omitempty` ; admin + anim seulement, jamais
  TV/VPlayer (même canal que `NEXT`). Rétrocompatible.
- **[NEW]** `wheel-component.md` — composant frontend `Wheel` (segments, `current`, `layout strip|arc`, normalisation
  modulo n, critère « lisible après 100 mouvements », `motion` réservé v12.0).
- **[CHANGED]** `ws-payload-serialization.md` — lignes `GAME.RAFALE_CURRENT_LETTER` / `GAME.RAFALE_LETTERS`.
- Non BREAKING : option désactivée ⇒ comportement v11.2.3 inchangé ; champs `GameState` additifs ; aucun client
  existant ne lit les nouveaux champs ; carte MEMOTION RAFALE inchangée.

---

## [20261105] — Son coupé persisté + popover « Ambiance » (#286 recadrée, #284, v11.4.0, LOT-1)

- **[CHANGED]** `GET /api/sound/status` — champ `muted` ajouté en réponse (rétrocompatible).
- **[CHANGED]** `POST /config.json` — section `sound` accepte `muted` (fusion champ par champ, valeur zéro = son
  actif) ; section `lighting` : `enabled` devient un interrupteur utilisateur explicite (page Ambiance › Lumière),
  sémantique précisée (`sound.md` §11.4).
- **[NEW]** `sound.md` §11 — troisième garde dans `notifySound` (avant `Enabled`), T1 du média de question traité
  comme `DISABLED` (différé libéré), gate T0 **non** concernée, `/test` exempté, arrêt du média et du décompte au
  passage à `true` ; popover d'en-tête « Ambiance » (éclairage + son), classe `.navbar-popover` (#284).
- Non BREAKING : aucun client existant ne lit `muted` ; aucun champ `GameState`, aucune action WebSocket, aucun
  nouvel endpoint.
- Contrats du milestone : LOT-1 (cette entrée), LOT-2, LOT-3, LOT-4 — voir les entrées ci-dessus.

---

## [20261015] — `NETWORK` réservé à l'admin (#275, v11.2.3, LOT-2)

- **[CHANGED — non BREAKING]** `game-state.md` §`NETWORK` : le champ `NETWORK` (`ONLY_LOCALHOST`, `IPS`, `IGNORED_INTERFACES`, `CHECKED_AT`) est **retiré du nœud `GAME`** pour les clients TV, anim et VJoueur (`AdminOnlyGameFields`), au `HELLO` comme à chaque diffusion ; l'admin le reçoit inchangé. Motif : noms d'adaptateurs et IP des interfaces ignorées (WSL, Docker, VPN) diffusés à tous les clients web alors que seul l'admin les affiche (revue #267, [MINEUR 3]).
- **[CHANGED — précision]** le miroir hérité `NETWORK_ONLY_LOCALHOST` reste diffusé à tous les clients web (booléen sans information d'interface) ; le client non-admin s'y replie (`mapNetwork`) sans rien afficher.
- **[CHANGED]** `ws-payload-serialization.md` : lignes `GAME.NETWORK` (admin seul) et `GAME.NETWORK_ONLY_LOCALHOST` (tous les clients web) ajoutées au tableau par type de client, et paragraphe `AdminOnlyGameFields` complété (relecture docs LOT-2, 2026-10-15).
- Non BREAKING : aucun client non-admin ne lit `NETWORK` (règle d'écran admin seulement, #267) ; `GameState` Go inchangé (jamais `omitempty`) ; buzzers déjà exclus (liste blanche).

---

## [20261015] — `POST /questions` : aucun dossier vide après un refus (#278, v11.2.3, LOT-2)

- **[CHANGED — garantie ajoutée]** `http-endpoints.md` §`POST /questions` « Atomicité du refus » : tout refus postérieur à l'allocation de l'identifiant (`400` validation des cartes, `400`/`413` `sound`, `500`) ne laisse **aucune trace sur disque** — dossier d'une question **nouvelle** supprimé et identifiant automatique **libéré** ; dossier et `question.json` d'une question **existante** jamais supprimés.
- Non BREAKING : aucune requête acceptée ne devient refusée, aucun code ni corps de réponse ne change ; seul l'effet de bord disque disparaît.

---

## [20261015] — Cartes QCM MEMOTION sans indices (#279, v11.2.2, LOT-6)

- **[CHANGED — non BREAKING]** `question-types.md` §7.1 : une carte MEMOTION de type `QCM` **n'a pas d'indices** (décision utilisateur 2026-10-15 : pas d'indice sans effet sur les points ; option « prise en compte au crédit » écartée). À l'enregistrement (`POST /questions`), `QCM_HINTS_ENABLED`, `QCM_HINT_THRESHOLD_1/2` et `QCM_PENALTY_1/2` sont **ignorés et retirés** d'une carte QCM, quelle que soit leur valeur — aucune erreur, aucun code de refus (option « ignorer silencieusement »).
- **[CHANGED]** moteur : plus aucun `QCM_HINT` ni `MEMOTION_ACTIVE.STATE.QCM_INVALIDATED` pendant une carte, y compris pour une carte stockée avant #279 avec indices (lue et jouée sans erreur). `game-state.md` § `MEMOTION_ACTIVE` : `STATE` d'une carte QCM = `{}`. §5.3 : `qcmInvalidated` d'un hôte carte toujours vide, accesseur conservé.
- **[CHANGED]** §3.1/§3.2 : les champs d'indices restent `OwnedFields` QCM (hôte question) mais sont **sans objet en carte** et ne verrouillent plus le type d'une carte.
- **[CHANGED]** éditeur : bloc d'indices retiré du sous-éditeur QCM d'une carte ; carte héritée chargée sans indices avec une ligne d'information. Hôte question QCM (indices, `HINTS_AT_BUZZ`, commutateur #254) strictement inchangé.
- Aucune BREAKING : aucune requête acceptée aujourd'hui ne devient refusée ; lecture, jeu et ré-enregistrement des cartes existantes garantis. Aucune question du jeu de données courant ne porte de carte QCM.

---

## [20261015] — `POINTS_RULE` : parité d'affichage limitée aux surfaces à montant (#190, v11.2.2, LOT-5)

- **[CHANGED — précision de périmètre]** `question-types.md` §6.2 « Parité d'affichage » : le montant selon `POINTS_RULE` est affiché sur les seules surfaces **qui affichent déjà un montant** — aide « → N pts » de l'éditeur, zoom de carte anim (`AnimMotionCard`), bandeau de contexte `/anim`, bouton de crédit anim (`AnimConductPanel`), panneau admin `GamePage`. Les grilles anim (`AnimMotionGrid`) et TV (`PlayerDisplay`) restent en ★ seules, sans montant (décision utilisateur 2026-10-15, `docs/mockup/DECISIONS.md` § `admin_question_editor`). Corrige la formulation « la grille (anim/TV) » du [20261013], qui laissait entendre un montant sur les grilles.
- Aucune BREAKING : aucun champ, aucun message, aucune règle de calcul ne change ; précision de l'étendue d'un affichage client.

---

## [20261014] — `NETWORK.CHECKED_AT` : horodatage du dernier changement d'état (#267, v11.2.2, clarification revue de code)

- **[CHANGED — clarification]** `game-state.md` §`NETWORK` : `CHECKED_AT` = instant du **dernier changement d'état réseau** (perte, retour ou changement d'`IPS`), inchangé lors des passages du watchdog sans changement ; au premier passage = instant de la première détection. Cohérent avec « diffusion seulement sur changement » : aucun `UPDATE` ne porte un `CHECKED_AT` plus récent sans transition. Décision teamleader sur recommandation `_work/reports/code-reviewer-20261014-194259.md`.
- **[NEW]** `logging.md` §3.2 nonies : `NETWORK_LISTING_FAILED` (WARN, champ `err`) — échec du listage des interfaces : état précédent conservé, aucune diffusion ni `NETWORK_LOST`, une ligne par passage en échec ; premier passage sans état = réseau présent (dev-backend `5cf77b14`, revue LOT-3).
- Aucune BREAKING : même champ, même type (millisecondes epoch) ; l'écran admin affiche « depuis N s » plutôt que « vérifié il y a N s ».

---

## [20261013] — `POINTS_RULE` : applicabilité par type et validation à l'enregistrement (#190, v11.2.2, LOT-5)

- **[CHANGED]** `question-types.md` §6.2 : modes acceptés **par type effectif** — binaire (`SPEEDY`, `QCM`) : `STARS`, `FIXED` ; progression (`MEMORY`, `RAFALE`) : `STARS_PRORATA`, `STARS`, `FIXED`, `PER_UNIT` (décision utilisateur 2026-10-13). Trois refus HTTP 400 au `POST /questions` : `POINTS_RULE_INVALID_MODE`, `POINTS_RULE_MODE_NOT_APPLICABLE`, `POINTS_RULE_VALUE_REQUIRED` (`VALUE` entier 1–999 pour `FIXED`/`PER_UNIT`).
- **[CHANGED — précision]** §6.2/§6.3 : le défaut choisi dans l'éditeur **n'écrit pas** `POINTS_RULE` (résolution par registre, #187 cycle 5) ; une règle explicite survit à un changement de type et est remise au défaut par l'éditeur si elle devient inapplicable.
- **[CHANGED — précision]** parité d'affichage : grille anim/TV et gain prévisionnel suivent la règle de la carte (plus seulement les ★) via une fonction JS miroir de `motionCardPointsForOutcome`.
- Aucune BREAKING : validation à l'enregistrement seulement ; cartes existantes lues et jouées inchangées ; aucun mode ni champ nouveau.

---

## [20261013] — `GameState.NETWORK` : état réseau du serveur, alerte admin plein écran (#267, v11.2.2, LOT-2)

- **[NEW]** (ajout, ADDED) `game-state.md` §`NETWORK` : `{ONLY_LOCALHOST, IPS[], IGNORED_INTERFACES[{NAME, IP}], CHECKED_AT}`, toujours sérialisé, non persisté, diffusé à tous les clients web, renvoyé au `HELLO`. Critère « sans réseau » = aucune IPv4 utilisable hors boucle locale, APIPA **et interfaces virtuelles connues** (liste best-effort documentée — décision utilisateur 2026-10-13). Watchdog 30 s inchangé ; diffusion seulement sur changement.
- **[CHANGED — précision]** `NETWORK_ONLY_LOCALHOST` (v5.6.2, #96) devient un **miroir hérité** de `NETWORK.ONLY_LOCALHOST`. Constat : le client web ne l'a **jamais recopié** dans son état (`useWebSocket.js`) — le bandeau #96 ne s'est jamais affiché ; corrigé par #267 (overlay admin + bandeau replié).
- **[NEW]** `logging.md` §3.2 nonies : `NETWORK_LOST` (WARN), `NETWORK_RESTORED`, `NETWORK_IPS_CHANGED` (INFO) ; remplacent la ligne INFO `Network state updated`.
- Les heartbeats UDP et `resolveServerIP` gardent `server.GetServerIPs()` tel quel : le critère d'alerte est plus strict que la diffusion, jamais l'inverse.
- Aucune BREAKING : champ additif, ancien booléen conservé.

---

## [20261013] — `FLIP_MEMORY_CARD.FLIP_ID` : retournement MEMORY/MEMOTION idempotent avec accusé (#248, v11.2.1, lot 5b)

- **[NEW]** (ajout, ADDED) `websocket-actions.md` §FLIP_MEMORY_CARD : champ optionnel `FLIP_ID` (1–64 `[A-Za-z0-9_-]`), honoré pour un `vplayer` résolu. Déduplication **par bumper**, **avant** la vérification du tour, sous le même verrou que le retournement : un renvoi ne retourne jamais la carte une seconde fois, même si elle est revenue face cachée. Mémoire de 16 `FLIP_ID` par bumper, purgée au changement de question, sur `NEW_GAME` et à la suppression du bumper ; non persistée.
- **[NEW]** (ajout, ADDED) action `FLIP_MEMORY_CARD_ACK` (serveur → connexion émettrice) : `{FLIP_ID, CARD_ID, MOTION_CARD_ID, STATUS: APPLIED|IGNORED, REASON: ""|NOT_TURN|NOT_FLIPPABLE|NOT_PLAYABLE|CARD_SCOPE, DUPLICATE}`, toujours suivie d'un `UPDATE` ciblé. Un doublon ou un geste ignoré ne produit aucune diffusion générale.
- **[NEW]** `logging.md` §3.2 octies : `FLIP_DUPLICATE`, `FLIP_IGNORED`, `FLIP_ID_INVALID`.
- Règle client : `FLIP_ID` seulement si l'équipe du joueur a la main ; un tap hors tour reste silencieux (décision du 2026-08-24 conservée).
- Aucune BREAKING : sans `FLIP_ID`, le comportement est strictement inchangé (anciens clients, `tv`, `anim`).

---

## [20261012] — `SCORE_CHANGE.GAINS` : gains par équipe de la dernière modification de score (#265, v11.2.1)

- **[NEW]** (ajout, ADDED) `game-state.md` §`SCORE_CHANGE.GAINS` : `GAINS: {TEAM, POINTS}[]`, toujours sérialisé (`[]` par défaut, jamais `null`). Variation nette par équipe, une entrée par équipe dans l'ordre de première apparition, écrite dans la même section critique que les scores et `SEQ`. Renseigné aussi avec `DISPLAY = false`. Remis à `[]` au démarrage et sur `NEW_GAME`.
- **[CHANGED — précision]** `game-state.md` §`SCORE_CHANGE` : `BUMPER_POINTS_BATCH` incrémente `SEQ` (déjà le cas dans le code) ; il est maintenant listé explicitement.
- Règles d'écran : TV en lots de 6 dans l'ordre de `GAINS` ; VJoueur calé sur le lot de son équipe ; premier `SEQ` d'une connexion pris comme référence sans animation ; crédits automatiques inchangés (comparaison des scores, équipes triées par nom).
- Aucune BREAKING : champ additif, ignoré par les anciens clients.

---

## [20261013] — `ROUNDS_UPDATE` : refus de sûreté, ordre des effets, normalisation de `ORDER` (#245, v11.2, revue de code M1/M2)

- **[CHANGED]** `websocket-actions.md` §ROUNDS_UPDATE :
  - quatre refus additifs : `INCONSISTENT_STORE`, `ROUNDS_FILE_UNREADABLE` (copie `.corrupt`), `QUESTION_IN_PROGRESS` et `WRITE_FAILED` (restauration ; rien de supprimé ; mémoire inchangée) ;
  - `QUESTION_IN_PROGRESS` **amende** la règle « aucune protection supplémentaire pour la question courante » ;
  - **ordre réel des effets** : réservation des IDs, `rounds.json`, `question.json`, entractes, suppressions en dernier ;
  - identité d'une question = nom du dossier ;
  - `NEXT_ID` jamais réutilisé ;
  - verrou partagé avec `REORDER_QUESTIONS`, `DELETE` et l'édition.
- **[CHANGED]** `models.md` §Manches :
  - normalisation de `ORDER` : entier ou chaîne entièrement entière ; sinon repli sur l'ID numérique ; ID non numérique sans `ORDER` → après les autres ;
  - départage par ID numérique puis par texte ;
  - identité = nom du dossier.
- **[NEW]** `logging.md` §3.2 septies : `QUESTION_STORE_ANOMALY`, `ROUNDS_FILE_CORRUPT`, `ROUNDS_UPDATE_ROLLBACK`.
- Aucune BREAKING (`ROUNDS_UPDATE` pas encore livré).

---

## [20261012] — « Suivant » propose les entractes ; l'anim peut terminer une entracte (#245, v11.2, décision utilisateur)

> « Une entracte est un type de jeu comme un autre. »

- **[CHANGED — comportement]** `websocket-actions.md` §NEXT_QUESTION, `game-state.md` §« Score, palmarès, à suivre » : la règle #214 « ENTRACTE exclue du à suivre » est **abrogée**. `NEXT_QUESTION` et `nextUnplayedQuestion` (parité JS/Go) proposent toute ENTRACTE (manuelle, programmée, de manche). `CURRENT_POSITION`/`TOTAL_QUESTIONS` inchangés.
- **[CHANGED — allow-list]** `ENTRACTE_SET` ouvert à l'**anim** pour `ACTIVE:false` seulement (terminer une entracte, programmée ou manuelle). `ACTIVE:true` de l'anim est refusé (WARN). §ENTRACTE_SET : exclusion #119 amendée.
- **[CHANGED]** §LAUNCH_LOCK : `ENTRACTE_SET{ACTIVE:false}` toujours permis ; `ACTIVE:true` reste suspendu.
- **[NEW]** `logging.md` : `ENTRACTE_SET_ANIM_ACTIVATE_REFUSED`, `ENTRACTE_ENDED`.
- `models.md` §Manches aligné.
- **Pas de rupture de protocole.** Changement **visible** : l'opérateur se voit proposer les entractes dans « à suivre ».

---

## [20261012] — Manches : entractes automatiques et suppression avec choix (#245, v11.2, décisions utilisateur)

- **[CHANGED]** `websocket-actions.md` §ROUNDS_UPDATE :
  - `ROUNDS[].ENTRACTES` (nouvelle manche, absent = `true`) : le serveur crée deux **ENTRACTE standard**, « Début de la manche … » en tête et « Fin de la manche … » à la fin, sans marqueur ni règle particulière ;
  - `DELETED_ROUNDS[{ID, QUESTIONS: KEEP|DELETE}]` : choix de la fenêtre de suppression. `KEEP` → fin de « Sans manche » ; `DELETE` → questions supprimées (comme `DELETE`). Les entractes suivent le sort des autres questions ;
  - nouveaux refus `INVALID_DECISION`, `MISSING_ROUND_DECISION`, `QUESTION_ID_EXHAUSTED` ;
  - résultat : `CREATED_ENTRACTES`, `DELETED_QUESTIONS` ;
  - remplace « une manche absente de `ROUNDS` est supprimée » et « une question n'est jamais supprimée ».
- **[CHANGED]** `game-state.md` §`ROUND_CONTEXT` — `FIRST_OF_ROUND` = première entrée **non-ENTRACTE** de la manche.
- **[CHANGED]** `models.md` §Manches, `logging.md` §3.2 septies.
- « À suivre » inchangé : les ENTRACTE restent sautées (#214).
- Aucune BREAKING (champs additifs ; `ROUNDS_UPDATE` pas encore livré).

---

## [20261012] — Tablettes : médias de réponse et note animateur retirés (#258, v11.2, revue M1)

- **[CHANGED]** `vplayer-payload-filter.md` §7 :
  - `QUESTION.MEDIA_ANSWER` retiré hors `REVEALED` ;
  - cartes MEMOTION et `MEMOTION_ACTIVE.STATE` : `ANSWER_TEXT`, `ANSWER_IMAGE` (plus `ANSWER`, `QCM_CORRECT`) retirés tant que la carte n'est pas révélée (`REVEALED`/`DONE`) ;
  - `QUESTION.EXPLANATION` (note animateur) toujours retiré pour les tablettes ;
  - nouveau **§7.5, liste exhaustive** des champs retirés, neutralisés et conservés, référence du test de non-régression ;
  - #259 cité pour les sources non filtrées.
- Aucune BREAKING : la tablette n'affiche ces champs qu'au REVEAL, et jamais la note animateur.

---

## [20261012] — Manches : « Sans manche » en premier (#245, v11.2, décisions utilisateur)

- **[CHANGED]** `models.md` §Manches — ordre de jeu : groupe **« Sans manche » en premier**, puis les manches. Les questions créées hors manche ou générées par l'IA vont à la fin de « Sans manche » (`ORDER` = max du groupe + 1) ; repli par navigateur confirmé.
- **[CHANGED]** `http-endpoints.md` — génération IA : fin du groupe « Sans manche », en tête de liste.
- **[CHANGED]** `game-state.md` §`ROUND_CONTEXT` — `POSITION`/`TOTAL` sans les ENTRACTE.
- Toujours aucune migration : sans manche, l'ordre reste identique à v11.1. Entractes de début et de fin de manche : en cours d'arbitrage (rapport planner), pas encore au contrat.

---

## [20261012] — Manches : regroupement et ordre des questions (#245, v11.2, cadrage)

> Défauts de cadrage, à confirmer par l'utilisateur, en même temps que les maquettes (rapport planner) : « Sans manche » en dernier ; repli des manches mémorisé par navigateur ; questions générées par l'IA dans « Sans manche ».

- **[NEW]** `models.md` §Manches :
  - `Round {ID, NAME}` stocké dans `data/files/questions/rounds.json` (il voyage avec la sauvegarde des questions) ;
  - champ de question `ROUND_ID` ;
  - règle d'ordre unique : manches, puis « Sans manche », puis `ORDER` ;
  - **aucune migration** : sans manche, l'ordre est identique à v11.1.
- **[NEW]** `game-state.md` — `GameState.ROUNDS` et `GameState.ROUND_CONTEXT` (place de la question courante : manche, rang, premier de manche ; calculé par le serveur pour la TV et l'anim). Toujours sérialisés, tous clients web.
- **[NEW]** `websocket-actions.md` §ROUNDS_UPDATE / ROUNDS_UPDATE_RESULT (admin seulement) : structure complète en une action, refus global, une question n'est jamais supprimée ; allow-list ; permise pendant `LAUNCH_LOCK`.
- **[CHANGED]** `websocket-actions.md` §NEXT_QUESTION — `ROUND_ID`, `ROUND_NAME`, `NEW_ROUND` (additifs). §REORDER_QUESTIONS — conservée pour la compatibilité.
- **[CHANGED]** `models.md` Question — `ORDER` = position dans la manche.
- **[CHANGED]** `http-endpoints.md` — `round_id` à la création, `ROUND_ID` conservé à la modification ; sauvegarde et IA.
- **[NEW]** `logging.md` §3.2 septies.
- Aucune BREAKING.

---

## [20261012] — Tablettes : plus de réponses des autres équipes ni de bonne réponse avant l'heure (#258, v11.2)

- **[CHANGED]** `vplayer-payload-filter.md` §7 (nouveau) :
  - pendant `PREPARE`/`READY`/`COUNTDOWN`/`STARTED`/`PAUSED`, les champs de réponse et de temps des bumpers et équipes **des autres équipes** sont neutralisés pour chaque tablette, alors que ses coéquipiers et elle-même restent intacts ;
  - `QUESTION.QCM_CORRECT`/`ANSWER` sont retirés des charges tablette jusqu'à `REVEALED` ;
  - tous les chemins sont concernés, état initial `HELLO` compris (qui applique aussi désormais les retraits du §6) ;
  - une seule fonction de filtrage, par forme.
- §6 : le risque « réponses des autres équipes » est marqué fermé.
- Aucune BREAKING : mêmes clés (valeurs neutres) ; aucun affichage tablette ne change.

---

## [20261012] — `ANSWERED_COLOR` : réponse QCM donnée à la question courante (#255, v11.2)

> Décision utilisateur : champ serveur additif ; `ANSWER_COLOR` garde son sens (couleur assignée / dernière pressée).

- **[NEW]** `models.md` §Bumper — `ANSWERED_COLOR` :
  - écrit au buzz QCM enregistré ;
  - remis à `""` partout où `TIME` est remis à 0 (dont `Ready()`) ; invariant `ANSWERED_COLOR ≠ ""` ⇒ `TIME > 0` ;
  - toujours sérialisé.
- **[CHANGED]** `models.md` — `ANSWER_COLOR` précisé : ne signifie pas « a répondu ».
- **[CHANGED]** `websocket-actions.md` §TEAM_POINTS_BATCH — « équipe / joueur d'une réponse » lit `ANSWERED_COLOR` (repli `TIME > 0 && ANSWER_COLOR` si la clé manque).
- **[CHANGED]** `ws-payload-serialization.md` — ligne `ANSWERED_COLOR` : admin, TV, anim, VJoueur ; buzzer toléré. `vplayer-payload-filter.md` : pas de retrait, risque préexistant documenté.
- Compatibilité :
  - clients antérieurs : clé ignorée ;
  - sauvegardes : clé absente = `""`, sans migration ;
  - firmware : non concerné.

  Aucune BREAKING.

---

## [20261012] — Pas de double crédit entre niveaux équipe et joueur (#254, v11.2, revue de code)

- **[CHANGED]** `websocket-actions.md` §BUMPER_POINTS_BATCH — un joueur dont l'équipe a déjà reçu un crédit **d'équipe** pour la question est ignoré (`SKIPPED`, motif **`TEAM_ALREADY_AWARDED`**), symétrique de la règle existante (un crédit joueur rend son équipe « déjà créditée » pour le lot équipe).
- **[CHANGED]** `websocket-actions.md` §AWARDED_TEAMS — champ additif `TEAMS[].TEAM_LEVEL` (crédit d'équipe reçu), toujours présent ; l'admin grise au niveau joueur les joueurs d'une équipe créditée au niveau équipe.
- Aucune BREAKING (motif et champ additifs ; clic unitaire inchangé, toujours libre).

---

## [20261012] — Verrou de lancement : actions suspendues complétées (#253, v11.2, revue de code)

- **[CHANGED]** `websocket-actions.md` §LAUNCH_LOCK « Actions suspendues » :
  - **ajout** de `POINTS`, `RAZ`, `SHOW_QR_CODE`, `HIDE_QR_CODE`, `RESET` : refusées avec `ACTION_REFUSED{LAUNCH_IN_PROGRESS}` pendant le verrou ;
  - `SET_VIRTUAL_PLAYER_LIMIT` et `REBOOT` (sans effet) classés **toujours permises** ;
  - règle de classement exhaustif des actions entrantes.
- Aucune BREAKING : changement limité à la durée d'ouverture de la popup.

---

## [20261011] — Bonne réponse QCM : base du barème et commutateur « Tenir compte des indices » (#254, v11.2, décision utilisateur)

- **[CHANGED]** `websocket-actions.md` §TEAM_POINTS_BATCH « Montant » et « QCM : clic sur une réponse » :
  - base = champ « Points » à l'entrée en `REVEALED`, retrouvée au clic sur la bonne réponse et à la nouvelle question ;
  - « modifié à la main » = après le REVEAL ;
  - **commutateur « Tenir compte des indices »** (QCM avec indices, au moins un révélé, montant positif ; activé par défaut, remis à chaque question). Activé : valeur × coefficient d'indices au buzz, au moins 1 point. Désactivé : montant uniforme. Pénalité toujours uniforme ;
  - libellé de la ligne 1 lié au commutateur.
- **[CHANGED]** §BUMPER_POINTS_BATCH — montants par joueur calculés côté client avec le même commutateur.
- Protocole **inchangé** : montants calculés côté client et envoyés par entrée, sans paramètre serveur. Aucune BREAKING.

---

## [20261011] — Pénalité QCM et indices (#254, v11.2, décision utilisateur option A)

- **[CHANGED]** `websocket-actions.md` §TEAM_POINTS_BATCH « Montant » et « QCM : clic sur une réponse », `question-types.md` (`QCM_WRONG_PENALTY`) — précision : les indices n'ont aucun effet sur la pénalité d'une mauvaise réponse (réponse éliminée comprise) ; la régie peut décocher une équipe ou modifier le champ « Points » avant le clic. Comportement déjà contracté (montant négatif uniforme), désormais explicite.
- Aucune BREAKING.

---

## [20261011] — Pénalité QCM : défaut 0 = aucune pénalité (#254, v11.2, correction utilisateur)

- **[CHANGED]** `models.md`, `game-state.md`, `http-endpoints.md` — `QCM_WRONG_PENALTY` : bornes **−100 à 0**, **0 = aucune pénalité, valeur par défaut** ; absent ou invalide → 0 (remplace −1). Migration : aucune réécriture des fichiers.
- **[CHANGED]** `websocket-actions.md` §TEAM_POINTS_BATCH « QCM : clic sur une réponse » — mauvaise réponse sans pénalité : sélection faite, champ « Points » à 0, bouton « Appliquer les pénalités (N) » désactivé avec la raison « Aucune pénalité définie pour cette question » ; une saisie manuelle le réactive.
- Aucune BREAKING.

---

## [20261011] — Identifiant de connexion `HELLO_ACK.CLIENT_ID` (#253, v11.2, précision du contrat)

- **[NEW]** `websocket-actions.md` §HELLO — `HELLO_ACK { CLIENT_ID }` (Server → Client), envoyé à chaque `HELLO` d'un client **admin ou anim** seulement, avant l'`UPDATE` initial ; `CLIENT_ID` = identifiant opaque de la connexion WebSocket (ID du hub), nouveau à chaque reconnexion.
- **[CHANGED]** `websocket-actions.md` §LAUNCH_LOCK, `game-state.md` §`LAUNCH_LOCK` — `OWNER` = ce même `CLIENT_ID` ; propriétaire si `OWNER === CLIENT_ID`.
- Aucune BREAKING : action nouvelle ignorée par les clients antérieurs ; jamais envoyée aux TV, VJoueurs ni buzzers.

---

## [20261011] — Champ « Pénalité mauvaise réponse » des questions QCM (#254, v11.2)

> Décision utilisateur : ajouter le champ maintenant ; le clic sur une mauvaise réponse QCM met cette pénalité dans le champ « Points ».

- **[NEW]** `models.md` §Question — `QCM_WRONG_PENALTY` (entier de −100 à −1, question QCM seulement) ; absent, nul ou hors bornes → −1. **Migration : aucune** (les fichiers existants ne sont pas réécrits ; le champ apparaît à la prochaine sauvegarde depuis l'éditeur).
- **[NEW]** `http-endpoints.md` — champ de formulaire `qcm_wrong_penalty` (ignoré s'il est invalide ou si le type n'est pas QCM).
- **[CHANGED]** `game-state.md` §QCM, `question-types.md` (hors `OwnedFields`), `websocket-actions.md` §TEAM_POINTS_BATCH « QCM : clic sur une réponse » (lit le champ, −1 par défaut).
- Aucune BREAKING : champ facultatif, ignoré par les clients antérieurs.

---

## [20261011] — Attribution groupée au niveau équipe ou joueur, bloc compact (#254, v11.2, retours QUALIF 11.2.0.5)

> Décisions utilisateur : SPEEDY, QCM, ARDOISE suivent le réglage « Points : équipe / joueur » de la question (défauts QCM = équipe, SPEEDY = joueur, ARDOISE = équipe) ; MEMORY, MEMOTION, RAFALE toujours au niveau équipe ; le montant est le champ « Points » de la page ; mauvaise réponse QCM = pénalité de la question en négatif, bouton « Appliquer les pénalités (N) » ; « Attribuer les points (N) » sinon.

- **[NEW]** `websocket-actions.md` §BUMPER_POINTS_BATCH, §BUMPER_POINTS_BATCH_RESULT — lot par joueurs (admin, `REVEALED`), symétrique de `TEAM_POINTS_BATCH` ; allow-list (admin seulement).
- **[CHANGED]** `websocket-actions.md` §AWARDED_TEAMS — liste additive `PLAYERS` (joueurs crédités individuellement, mêmes règles que `TEAMS`).
- **[CHANGED]** `websocket-actions.md` §TEAM_POINTS_BATCH — sections « Niveau d'attribution », « Montant : champ Points de la page » (le montant B du bloc disparaît), « QCM : clic sur une réponse » (pénalité : **aucun champ de pénalité QCM n'existe → −1 par défaut, signalé**), libellés « Attribuer les points (N) » / « Appliquer les pénalités (N) », icônes Tout sélectionner / Tout désélectionner ; l'admin n'envoie jamais `SET_CREDIT_POINTS` ≤ 0.
- **[CHANGED]** `models.md` `PointsTarget` — défaut serveur au chargement : `TEAM` pour tous les types sauf SPEEDY. **Comportement modifié** : une ancienne question ARDOISE **sans** `POINTS_TARGET` crédite désormais l'équipe (au lieu du joueur) ; MEMORY, MEMOTION, RAFALE créditent toujours l'équipe. Aucun changement de format.
- **[CHANGED]** `websocket-actions.md` §LAUNCH_LOCK — `BUMPER_POINTS_BATCH` dans les actions suspendues.
- **[NEW]** `logging.md` §3.2 quater — `BUMPER_POINTS_BATCH`, `BUMPER_POINTS_BATCH_REFUSED`.
- Aucune BREAKING de protocole (actions et champs additifs).

---

## [20261011] — « Lancer la partie » : verrou serveur pendant la popup (#253, v11.2, retours QUALIF 11.2.0.5)

> Décisions utilisateur : « Lancer la partie » passe dans le menu « Préparation » ; tant que la popup est ouverte, les actions de jeu sont refusées **par le serveur** pour tous les clients ; la popup couvre toute la page.

- **[NEW]** `websocket-actions.md` §LAUNCH_LOCK — `OPEN`/`CLOSE` par l'admin, renouvellement toutes les 15 s, levée sur fermeture, NEW_GAME appliqué, déconnexion du propriétaire ou **expiration 45 s** ; refus d'ouverture `LOCKED_BY_OTHER` / `ENTRACTE_ACTIVE` ; liste fermée des actions suspendues et des actions toujours permises (les actions des joueurs restent permises).
- **[NEW]** `websocket-actions.md` — `LAUNCH_LOCK_REFUSED`, `ACTION_REFUSED` (ciblés).
- **[CHANGED]** `websocket-actions.md` §NEW_GAME_REFUSED — motif `LAUNCH_IN_PROGRESS` (NEW_GAME d'une autre connexion que le propriétaire du verrou).
- **[NEW]** `game-state.md` §`LAUNCH_LOCK` — toujours sérialisé, diffusé à l'admin et à l'anim.
- **[NEW]** `logging.md` §3.2 sexies.
- Aucune BREAKING : sans popup ouverte, rien ne change.

---

## [20261011] — Points libres et correction cachée (#252, v11.2)

> Décisions utilisateur : montant libre de −999 à 999 pour les équipes et les joueurs ; interrupteur « Afficher sur la TV » (activé par défaut) ; désactivé = rien d'animé, sur aucun canal ; classement à jour sans animation.

- **[CHANGED]** `websocket-actions.md` §TEAM_POINTS, §BUMPER_POINTS — champ facultatif `DISPLAY` (absent = `true` = comportement actuel) ; règle « Affichage public » listant tous les canaux coupés ; `POINTS = 0` ignoré **seulement si l'émetteur est l'admin** (précision CDP : le crédit à 0 de l'anim, geste « 0 pt » de #170, reste enregistré et verrouillant).
- **[CHANGED]** `websocket-actions.md` §TEAM_POINTS_BATCH — `DISPLAY` branché (réservé depuis #244/#251).
- **[NEW]** `game-state.md` §`SCORE_CHANGE` — marqueur de la dernière modification de score (`SEQ`, `DISPLAY`, `TEAMS`, `PLAYERS`), toujours sérialisé, pour que TV, VJoueur et anim ne jouent aucune animation sur une correction cachée.
- **[NEW]** `logging.md` §3.2 quinquies — `SCORE_CORRECTION_HIDDEN` (WARN).
- **[CHANGED]** `websocket-actions.md` §AWARDED_TEAMS (règle « déjà créditée ») et §TEAM_POINTS « Affichage public » — *(décision utilisateur)* les crédits `DISPLAY: false` sont **ignorés** par le calcul « déjà créditée » : une correction cachée ne grise pas l'équipe et n'empêche ni un crédit normal ni `TEAM_POINTS_BATCH` pour la même question. Classement mis à jour sans animation et interrupteur réactivé à chaque ouverture de la page : défauts confirmés.
- **[CHANGED]** `websocket-actions.md` §TEAM_POINTS « Affichage public », §BUMPER_POINTS — *(revue #252, décision CDP)* `DISPLAY: false` **honoré seulement pour un émetteur admin** ; de l'anim ou d'un appelant interne, il est ignoré (attribution visible, comptée « déjà créditée ») et journalisé `WARN SCORE_CORRECTION_HIDDEN_REFUSED` (`logging.md`). `game-state.md` §`SCORE_CHANGE` : dernière modification **manuelle** uniquement, les crédits automatiques (`UpdateScore`) ne l'incrémentent pas.
- Aucune BREAKING.

---

## [20261011] — Attribution groupée des points après le REVEAL (#244/#251, v11.2)

> Décisions utilisateur : cases à cocher par équipe ; en QCM, clic sur une réponse = sélection des équipes qui l'ont donnée + montant (bonne réponse : points de la question ; mauvaise : désélection puis sélection + pénalité −1) ; bouton « Donner les points (N) » visible après le REVEAL ; équipe déjà créditée grisée ; admin seulement.

- **[NEW]** `websocket-actions.md` §TEAM_POINTS_BATCH — action admin, phase `REVEALED`, montants par équipe, refus global sur erreur de validation (`NOT_REVEALED`, `QUESTION_MISMATCH`, `INVALID_ENTRIES`, `INVALID_POINTS`, `UNKNOWN_TEAM`), équipes déjà créditées **ignorées** (`ALREADY_AWARDED`), application d'un bloc, effets publics groupés ; champ `DISPLAY` réservé à #252 (absent = affichage).
- **[NEW]** `websocket-actions.md` §TEAM_POINTS_BATCH_RESULT — réponse ciblée.
- **[CHANGED]** `websocket-actions.md` §AWARDED_TEAMS — désormais envoyé **aussi à l'admin** (additif) ; nouveaux déclencheurs (lot, renommage/suppression d'équipe, HELLO admin).
- **[NEW]** `logging.md` §3.2 quater — `TEAM_POINTS_BATCH` (INFO), `TEAM_POINTS_BATCH_REFUSED` (WARN).
- Aucune BREAKING : `TEAM_POINTS` inchangé, la régie reste libre de recréditer une équipe à l'unité.

---

## [20261011] — « Lancer la partie » : options de purge de NEW_GAME (#243, v11.2)

> Retour terrain : « Nouvelle partie » purgeait les joueurs sans le dire. Décisions utilisateur : popup à quatre options — scores (cochée par défaut), questions « remettre à jouer » (cochée par défaut, D1), joueurs des tablettes, équipes ; « purger les équipes » = équipes supprimées, joueurs sans équipe ; **supprimer les joueurs sans effacer les scores est interdit** (D2).

- **[NEW]** `websocket-actions.md` §NEW_GAME — section créée : options facultatives `PURGE_SCORES`, `PURGE_PLAYERS`, `PURGE_TEAMS`, `RESET_QUESTIONS` ; **absentes = comportement v11.1** (scores + joueurs + questions, équipes conservées) ; effets par option, persistance, ordre d'application. Aucune BREAKING.
- **[NEW]** `websocket-actions.md` §NEW_GAME_REFUSED — refus ciblé de la combinaison `PURGE_PLAYERS` sans `PURGE_SCORES` (motif `PLAYERS_REQUIRE_SCORES`), rien n'est appliqué.
- **[CHANGED]** `websocket-actions.md` §NEW_GAME — **garantie défensive** : tous les minuteurs (y compris le chrono différé à la fin du son, #219) et le son de question sont arrêtés au NEW_GAME. *(Formulation corrigée après les tests du test-writer : le retour à `STOPPED` décrit initialement n'est pas reproductible ; l'arrêt du son de question et du chrono différé, absent en v11.1, est en revanche établi par lecture du code.)*
- **[NEW]** `logging.md` §3.2 ter — `NEW_GAME_PURGE`, `NEW_GAME_REFUSED` (WARN).
- **[CHANGED]** `websocket-actions.md` §NEW_GAME / §NEW_GAME_REFUSED — *(revue #243)* NEW_GAME pendant une **entracte** → refus ciblé `ENTRACTE_ACTIVE` (avant : ignoré sans réponse, popup figée) ; sans `RESET_QUESTIONS`, statut de la question interrompue : `AVAILABLE` si jamais lancée, `STOPPED` si lancée ; `LED_SET` et ambiance notifiées à chaque NEW_GAME appliqué ; à `PURGE_PLAYERS`, connexions des joueurs purgés déliées (invariant #246).

---

## [20261011] — Identité d'équipe = clé ; équipes verrouillées pendant une question (#249, v11.2)

> Bug reproduit pendant l'analyse de #246 : renommer une équipe laissait `NAME` ≠ clé ; l'admin et la TV ne trouvaient plus ses réponses ARDOISE. Décision utilisateur : renommage **interdit pendant une question en cours**. **Décisions utilisateur confirmées** : (1) la question est « en cours » de sa sélection (PREPARE) jusqu'à la révélation ; en `REVEALED`, le renommage est permis et le serveur reporte les états ; (2) la suppression d'équipe suit la même règle (la liste des équipes existantes ne change pas entre la sélection et le REVEAL ; l'ajout reste permis).

- **[CHANGED]** `models.md` §Team — `NAME` toujours égal à la clé ; normalisation serveur à l'enregistrement et au chargement de `teams.json` (réparation automatique des fichiers existants) ; clients : identité = clé.
- **[NEW]** `game-state.md` §`TEAMS_LOCKED` — booléen toujours sérialisé, vrai de la sélection d'une question jusqu'à `REVEALED`. **Liste fermée** des états indexés par équipe reportés au renommage (8 maps à clé d'équipe, 2 maps à valeur d'équipe, 3 listes, 3 équipes courantes, historique des points).
- **[CHANGED]** ⚠️ `websocket-actions.md` §UPDATE (client → serveur) — pendant `TEAMS_LOCKED`, un message qui renomme ou supprime une équipe est **refusé en entier** ; hors verrou, renommage appliqué avec report des états indexés par équipe et de l'historique.
- **[CHANGED]** `websocket-actions.md` §UPDATE / `game-state.md` §`TEAMS_LOCKED` — *(précision 2026-10-11)* suppression d'équipe hors verrou : historique des points **conservé**, événement `TEAM_DELETED` ajouté ; `AWARDED_TEAMS` ignore les crédits antérieurs au dernier `TEAM_DELETED` de l'équipe (pas d'héritage du verrou par une équipe recréée sous le même nom).
- **[NEW]** `websocket-actions.md` §TEAMS_UPDATE_REFUSED — réponse ciblée `{REASON: "TEAMS_LOCKED_DURING_QUESTION", TEAMS}`.
- **[NEW]** `logging.md` §3.2 bis — `TEAM_NAME_NORMALIZED`, `TEAMS_CHANGE_REFUSED`, `TEAM_RENAMED`.

---

## [20261010] — Fiabilisation ARDOISE, identité des joueurs virtuels, journalisation persistante (#246, v11.2 — lot A)

> Retour terrain semaine bleue 2026 : le texte ARDOISE d'une équipe disparaissait de l'admin et de
> la TV alors qu'il restait sur la tablette ; des tablettes changeaient spontanément de nom.
> Plan : `_work/reports/planner-20261010-115600.md` (rév. 10) et `_work/reports/planner-20261010-131500.md`.
> **Aucun changement BREAKING au sens du protocole.** Deux **changements de comportement** sont
> signalés ci-dessous (⚠️). Ils sont livrés avec les interfaces de la même version.

- **[CHANGED]** ⚠️ `websocket-actions.md` §PLAYER_CONNECT — **liaison connexion ↔ bumper** : le client VJoueur envoie `PLAYER_CONNECT {NAME, ID}` à **chaque** ouverture de WebSocket ; les actions joueur (`ARDOISE_INPUT`, `ARDOISE_FINAL`, `VPLAYER_QCM_ANSWER`, `BUTTON`, `FLIP_MEMORY_CARD`) d'une connexion `vplayer` non liée, ou portant un autre `ID`, sont **refusées**. Un onglet de tablette resté sur un ancien bundle doit être rechargé.
- **[CHANGED]** `websocket-actions.md` §PLAYER_CONNECT cas 1 — le `NAME` envoyé **ne renomme plus** le bumper ; `PLAYER_CONNECTED.NAME` porte le nom serveur.
- **[CHANGED]** `websocket-actions.md` §PLAYER_CONNECT — **unicité des noms** de VJoueurs (sans casse) ; plus de liaison **par nom** côté client.
- **[NEW]** `websocket-actions.md` §PLAYER_EVICTED — motif `DUPLICATE_SESSION` (une seule connexion liée par bumper, la plus récente gagne ; l'évincé n'efface pas la session).
- **[CHANGED]** `websocket-actions.md` §PLAYER_EVICTED — règle client : les clés `vplayer_*` du `localStorage` ne sont effacées que si `vplayer_id` stocké = l'ID de l'onglet ; onglet périmé = cesse toute émission.
- **[CHANGED]** `websocket-actions.md` §ARDOISE_INPUT — champs facultatifs `SEQ` et `REASON` (diagnostic ; `SEQ` périmé sur la même connexion → ignoré) ; diffusion documentée telle qu'implémentée (coalescée, admin + anim).
- **[NEW]** `websocket-actions.md` §ARDOISE_FINAL — texte final + hash FNV-1a (UTF-8), envoyé à la sortie de `STARTED`, renvoyé toutes les 1 s jusqu'à l'accusé ; vecteurs de test fournis.
- **[NEW]** `websocket-actions.md` §ARDOISE_FINAL_ACK — accusé ciblé (sans texte).
- **[CHANGED]** ⚠️ `websocket-actions.md` §REVEAL — champ facultatif `FORCE` ; **garde ARDOISE** : REVEAL refusé tant qu'une équipe attendue n'a pas son texte final reçu, **tablette hors ligne comprise** ; forçage par `FORCE: true`.
- **[NEW]** `websocket-actions.md` §REVEAL_REFUSED — réponse ciblée `{REASON: "ARDOISE_PENDING", PENDING: [{TEAM, OFFLINE}]}`.
- **[NEW]** `websocket-actions.md` §CLIENT_TRACE — événements de diagnostic clients (tous types), limités à 10/s et 1 Ko ; allow-list mise à jour (`ARDOISE_FINAL` : vplayer ; `CLIENT_TRACE` : tous).
- **[CHANGED]** `websocket-actions.md` §CLIENT_TRACE et §« Actions refusées pendant l'entracte » — *(arbitrage du 2026-10-10)* `CLIENT_TRACE` est accepté dans **toutes les phases, entracte comprise** : ajouté à la liste d'autorisation de l'entracte. Le contrat initial était muet sur ce point.
- **[CHANGED]** `logging.md` §3.4 et `websocket-actions.md` §CLIENT_TRACE — *(après revue, commit 3abe5f0d)* plafond **global** de 50 traces/s toutes connexions confondues, en plus des 10/s par connexion (`CLIENT_TRACE_THROTTLED scope=global`, au plus un par minute) ; une trace = **une seule ligne** de journal (textes assainis ou mis entre guillemets, pas d'injection de ligne).
- **[CHANGED]** `websocket-actions.md` §ARDOISE_INPUT `SEQ` et `logging.md` `ARDOISE_SEQ_STALE` — *(après revue, commits 3abe5f0d / 9aa8a1d3)* le serveur oublie le dernier `SEQ` d'une connexion à chaque (re)liaison et à sa fermeture ; le client remet son compteur à 0 uniquement sur la transition non lié → lié.
- **[CHANGED]** `websocket-actions.md` §PLAYER_CONNECT (unicité) et `logging.md` `VPLAYER_DUPLICATE_NAME` — *(après revue, commit 3abe5f0d)* via `UPDATE`/`FULL`, une nouvelle entrée de VJoueur absente du moteur dont le nom est déjà pris est retirée de la liste appliquée (le renommage d'un VJoueur existant restait déjà ignoré).
- **[CHANGED]** `websocket-actions.md` §« Longueur maximale du texte ARDOISE », §ARDOISE_INPUT, §ARDOISE_FINAL et `logging.md` — *(décision CDP après revue du Batch 2)* `TEXT` ≤ **2 000 caractères** (points de code Unicode). Le clavier de la tablette bloque la saisie au-delà (aucun plafond n'existait). Côté serveur, `ARDOISE_INPUT` trop long est **ignoré sans troncature** (`ARDOISE_INPUT_TOO_LONG`), et `ARDOISE_FINAL` trop long est refusé sans accusé (`ARDOISE_FINAL_TOO_LONG`).
- **[CHANGED]** `websocket-actions.md` §ARDOISE_FINAL — **règle de renvoi** : le final n'est renvoyé que tant que la phase est `STOPPED`/`PAUSED` pour la même question, **au plus 30 envois par liaison de connexion**. Le compteur repart à 0 à chaque reconnexion et à chaque nouveau gel du clavier.
- **[ADDED]** `websocket-actions.md` §CLIENT_TRACE et `logging.md` §4 — *(relecture code-reviewer, I2)* `KIND` **`ARDOISE_FINAL_GIVEUP`** (`DETAIL.QUESTION_ID`, `DETAIL.SENDS`), émis par la tablette après 30 envois de `ARDOISE_FINAL` sans accusé, déjà présent dans le code (`VPlayerPage.jsx`). Champs `DETAIL` de `STALE_TAB` (`OWN_ID`, `STORED_ID`) et de `DUPLICATE_SESSION` (`OWN_ID`) documentés.
- **[CHANGED]** `websocket-actions.md` §CLIENT_TRACE — *(correction)* `FREEZE` et `RESUME` **sont émis** par tous les clients (page joueur, admin, anim, TV) depuis `b01d76be` (`useWebSocket.js`, écouteurs `freeze`/`resume`), **sans `DETAIL`** ; la mention « non émis » de l'entrée précédente était erronée et est retirée.
- **[CHANGED]** `game-state.md` / `models.md` §ArdoiseAnswer — champs **`RECEIVED`** (bool) et **`RECEIVED_HASH`** (string), toujours sérialisés ; `STARTED_AT` ajouté au contrat `game-state.md` (déjà émis depuis #117) ; `RECEIVED` remis à `false` au `CONTINUE` ; invariant « aucune modification sans saisie ».
- **[NEW]** `logging.md` — section `logging` de `config.json` (fichier tournant, niveau minimal `WARN`), passage en `DEBUG` de la ligne par frappe, catalogue des événements de diagnostic et table de lecture en QUALIF.

---

## [20260925] — Forçage de la vue TV « Jeu » au lancement d'une manche (#240, v11.1)

- **[CHANGED]** `contracts/game-state.md` — sémantique de `REMOTE` : remis à `GAME` par le serveur à la sélection de question (PREPARE), au START, au CONTINUE après PAUSE et au départ de carte MEMOTION/RAFALE. Rétro-compatible, aucun nouveau champ.

---

## [20260923] — Média sonore : un média indisponible empêche le lancement (#219/#236/#237, v11.1)

> Besoin remonté pendant la validation manuelle du Scénario 11, sur un lot déjà livré et en QUALIF
> (v11.1.0.4) : « si le média n'est pas disponible, la question n'a plus de raison d'être ».
> Deux arbitrages complémentaires au GATE 2 : **revalidation complète du format** et
> **échappatoire par `Ctrl`+clic**. Plan : `_work/reports/plan-20260923-094500.md` (rév. 6).
>
> ⚠️ **Ce changement touche un principe déjà revu et approuvé** (R10/CA12, couvert par trois tests
> dédiés). Il ne le supprime pas : il en **restreint la portée**.

- **[NEW]** `contracts/sound.md` §10.8.1 — **frontière T0/T1**, normative. **T0 (avant le
  lancement) : BLOQUANT** — la question ne passe pas en `READY`. **T1 (après le lancement) : JAMAIS
  BLOQUANT** — §10.7 inchangée. Les deux règles portent sur des **instants différents** : un
  bruitage manqué est une perte cosmétique, un son de question manquant vide la question de son
  contenu.
- **[CHANGED]** `contracts/sound.md` §10.7 — règle de non-blocage **restreinte à T1**, sans être
  affaiblie. Une implémentation qui ferait disparaître la dégradation T1 au prétexte d'avoir ajouté
  la gate T0 est un **refus de revue**.
- **[NEW]** `contracts/sound.md` §10.8.2 — **définition unique** de « média disponible » : trois
  conditions, portées par **une seule fonction** réutilisée par la gate T0 **et** par la dégradation
  T1. ⚠️ **Arbitrage GATE 2** : la troisième condition est une **revalidation COMPLÈTE du format**,
  pas un simple `os.Stat` — un WAV tronqué ou corrompu hors éditeur doit être détecté **avant** le
  lancement, pas découvert à la lecture. Réutilise `ValidateQuestionSound`/`extractCanonicalPCM`,
  jamais un second parseur.
- **[NEW — sans quoi la revalidation est intenable]** `contracts/sound.md` §10.8.3 — **cache de
  validation obligatoire et de forme imposée** : clé = chemin, empreinte = `mtime` **et** taille via
  un `os.Stat` bon marché ; empreinte identique ⇒ verdict réutilisé sans relire le contenu ;
  empreinte différente ou absente ⇒ revalidation complète. ⚠️ **Les verdicts NÉGATIFS se mettent en
  cache aussi** (sans quoi un fichier corrompu serait re-parsé à chaque PONG — le cas où le coût est
  le plus élevé) ; un fichier disparu supprime son entrée, pour qu'un fichier restauré soit
  revalidé ; **aucune éviction** n'est nécessaire, le cache est borné par le nombre de questions.
- **[NEW — piège d'implémentation]** `contracts/sound.md` §10.8.3 — **la validation ne doit jamais
  s'exécuter sous le verrou du moteur.** La disponibilité est calculée par la **couche applicative**,
  avant l'appel moteur, puis poussée dans le `GameState`. Un rappel injecté faisant de l'E/S disque
  depuis `reevaluatePrepareReadyUnsafe` tiendrait `e.mu` pendant une lecture de fichier.
- **[NEW]** `contracts/sound.md` §10.8.4 — **aucun nouveau chemin de refus**. La gate est une
  branche de `participantsConform`, qui absorbe **déjà** des conditions étrangères aux participants
  (catégories/difficultés RAFALE). `Engine.Start()` refusant déjà toute phase ≠ `READY` (#172 B4),
  **le contrôle serveur est acquis sans code neuf**. `participantsConform` doit **rester pur**.
- **[NEW]** `contracts/game-state.md` — `GAME.QUESTION_SOUND_UNAVAILABLE`
  (`""` | `DISABLED` | `OUTPUT` | `FILE`) et `GAME.SOUND_GATE_BYPASSED`, **sans `omitempty`**,
  éphémères. Le libellé est produit par `prepareWaitReason.js` ; **aucun canal d'erreur WebSocket
  n'est créé**.
- **[CHANGED — correction contre le code, dev-backend]** `contracts/sound.md` §10.8.5 disait
  « diffusé à l'admin seul » — **corrigé** : `contracts/game-state.md`/`ws-payload-serialization.md`
  diffusent en réalité **Admin/TV/VPlayer/Anim** (❌ Buzzer seulement). `/anim` doit afficher le
  motif (CA26), or il est routé vers **exactement** le même sérialiseur que TV/VPlayer
  (`SerializeForWebClient`) — aucune distinction possible à ce niveau sans toucher
  `internal/protocol/messages.go`/la sérialisation, que ce lot **ne modifie pas** (§4). Même matrice
  que `QUESTION_SOUND_STATE`/`ANSWER_TIMER_WAITING` (entrée `[20260922]`).
- **[NEW — arbitrage GATE 2, corrigé le 2026-09-23]** `contracts/sound.md` §10.8.6 — l'échappatoire
  est le **`Ctrl`+clic DÉJÀ EXISTANT sur la question** (phase `PREPARE`, `Engine.ForceReady()`),
  **pas** un geste nouveau sur le bouton LANCER : le contournement se joue à la frontière
  `PREPARE → READY`, là où vit la gate. Conséquence : **aucune action nouvelle, aucune charge utile
  nouvelle, aucun changement frontend** — et `FORCE_READY` étant déjà réservé à `ClientTypeAdmin`,
  la restriction « régie seulement » est acquise sans rien écrire.
  ⚠️ **Vérification faite contre le code** : `ForceReady()` **ne contourne PAS** `participantsConform`
  aujourd'hui — il vérifie explicitement la conformité et refuse (arbitrage #172 B5 : *« it must not
  also skip participant-selection conformity, or the original bug would return through this
  debug/admin door »*). Le contournement est donc **limité à la branche son** par un drapeau
  (`GAME.SOUND_GATE_BYPASSED`) que seule cette branche lit ; le refus sur les participants et sur
  RAFALE reste **intact**. Le supprimer pour « simplifier » rouvrirait le bug que #172 B5 a fermé.
- **[NEW — avertissement]** `contracts/sound.md` §10.8.8 — deux propriétés **préexistantes**
  changent de gravité en devenant des conditions de lancement : l'indisponibilité de sortie est
  **définitive pour la vie du processus** (contexte `oto` en `sync.Once` mémorisant son erreur —
  §4/#230), et **rallumer le son exige un redémarrage** (§6.3). Avant, ces situations coûtaient une
  question **silencieuse** ; désormais elles la rendent **injouable**. C'est la raison d'être de
  l'échappatoire, et `ADMIN_GUIDE.md` doit porter l'avertissement.

- **[NEW — ajout GATE 2 du 2026-09-23]** `contracts/sound.md` §10.9 — **puce d'alerte globale**,
  complémentaire du blocage par question (les deux coexistent) : visible dès que le quiz contient
  ≥ 1 question sonore **et** que l'audio est globalement indisponible. **Deux critères seulement**
  (`sound.enabled` + sortie non neutre) — le critère « fichier » de §10.8.2 **ne s'applique pas** :
  l'y inclure demanderait un contrôle disque par question pour alimenter un signal global, alors
  que ce cas est déjà couvert par la gate.
- **[NEW]** `contracts/sound.md` §10.9.2 — **état dérivé, aucun calcul serveur** : la diffusion
  `QUESTIONS` porte déjà toutes les questions à l'admin, et `useSoundStatus()` interroge déjà
  `GET /api/sound/status`. **Aucun endpoint, aucun agrégat, aucune interrogation supplémentaire.**
  La puce disparaît d'elle-même — aucun cycle de vie à gérer. *(Périmètre : `QUESTIONS` étant
  admin-seul, la puce n'existe pas sur `/anim`.)*
- **[NEW — piège d'implémentation]** `contracts/sound.md` §10.9.3 — **la pastille de menu
  « Ambiance » n'est pas détournée.** Lui ajouter une troisième forme « alerte » contredirait la
  décision #234 (« deux formes seulement […] inactif = un choix normal de l'utilisateur, pas une
  panne ») et ferait dire deux choses à la même icône. La puce est un composant **distinct** ;
  `soundStateGlyph` **reste à deux formes**.

**Aucun BREAKING de protocole** — les champs sont additifs, à valeur zéro correcte. **Mais
changement de comportement observable assumé** : une question à son dont le média est indisponible
ne démarre plus, là où elle démarrait silencieusement. C'est l'objet même de l'arbitrage.

**Conséquence sur la recette** : le Scénario 11 de `tests/procedures/question-sound-219.md` est
**scindé en 11a (T0, bloqué) et 11b (T1, dégradé)** — jamais remplacé, sous peine de perdre la
couverture de R10 en croyant l'avoir remplacée. **Les trois tests `TestQuestionSoundAdapter_CA12_*`
restent verts et inchangés** : ils appellent l'adaptateur en dessous de la transition de phase, donc
une gate placée en amont ne les touche pas — ils passent du statut de « règle » à celui de
« filet ».

---

## [20260922d] — Média sonore : mono accepté (retour QUALIF, #219, v11.1)

> Retour utilisateur en validation QUALIF v11.1, après livraison DEV : les fichiers WAV **mono**
> doivent être acceptés pour le son de question — jusqu'ici refusés comme les cues (§3, stéréo
> strict). Fix ciblé, dev-backend, scope limité à ce point.

- **[CHANGED]** `contracts/sound.md` §10.4 — le format canonique du média de question tolère
  désormais **mono ou stéréo** en entrée, contre stéréo strict auparavant. Un mono est
  **suréchantillonné en stéréo à l'upload** (chaque échantillon dupliqué sur les deux voies —
  opération arithmétique pure, jamais un rééchantillonnage de fréquence ni un décodage de codec) ;
  le fichier **stocké sur disque** est donc toujours stéréo canonique.
- **[UNCHANGED, explicitement vérifié]** `contracts/sound.md` §3 (cues, #229/#230) — **stéréo strict
  inchangé**. `extractCanonicalPCM` (`internal/audio/bank.go`), partagée par `FileBank.PCM`
  (lecture des cues) et `ValidateUpload` (upload des cues), n'est **pas touchée** ; le validateur du
  média de question utilise un parseur dédié (`extractQuestionSoundPCM`,
  `internal/audio/validate_media.go`), délibérément dupliqué plutôt que paramétré pour garantir
  cette absence d'effet de bord.
- **[CHANGED]** `contracts/models.md` §SOUND, `contracts/http-endpoints.md` §Questions — wording
  « stéréo » remplacé par « mono ou stéréo, stocké stéréo ».
- **[NEW]** `internal/audio.BuildCanonicalWAV` — construit l'en-tête WAV neuf écrit sur disque par
  `internal/server/http.go` à partir du PCM validé (toujours stéréo), remplace l'écriture des octets
  bruts uploadés (qui pouvaient être mono, donc non rejouables tels quels par `media_oto.go`).

**Toujours aucun BREAKING** : un upload déjà stéréo produit un résultat inchangé (même limites, même
comportement) ; seul un mono, auparavant refusé, est maintenant accepté.

---

## [20260922c] — Média sonore : périmètre réduit à SPEEDY/QCM/ARDOISE (#219, v11.1)

> Second tour de GATE 2 du même jour. **D4 est tranché : MEMORY et MEMOTION sortent du lot** — ni
> l'option A ni l'option B ne sont implémentées maintenant, le sujet fera l'objet d'une issue
> séparée. Plan révisé : `_work/reports/plan-20260922-103848.md` (rév. 3).
>
> Tout le reste est **conservé sans changement** : le verdict technique (rév. 1 §0), le plafond de
> 30 s / 6 Mio et l'avertissement contextuel (entrée `[20260922b]`), et le chronomètre de réponse
> configurable — désormais pour les trois types retenus seulement.

- **[CHANGED — périmètre]** `contracts/sound.md` §10 — **SPEEDY, QCM, ARDOISE** uniquement. MEMORY,
  MEMOTION, ENTRACTE et RAFALE sont hors périmètre : ces types portent leurs médias sur leurs
  **cartes** (ou n'en portent pas), ce qui demande une décision de conception propre.
- **[CHANGED]** `contracts/sound.md` §10.7 — `SoundTimerDelayed` n'est plus spécifié sur
  `MotionCard`, et la table de couplage ne garde que le chronomètre **global**.
- **[NEW — garde de non-régression]** `contracts/sound.md` §10.7 — **la garde de type existante
  d'`actualStart()` est préservée à l'identique.** MEMOTION et ENTRACTE n'ont jamais démarré le
  chronomètre global ; le différé s'insère **autour** de l'appel existant et ne remplace pas cette
  garde. Un chronomètre global démarrant sur MEMOTION serait une **régression**, pas un effet de
  bord acceptable (CA16 du plan). Le relevé de code MEMOTION est conservé en note, hors périmètre :
  le jour où ce type recevra un son, son différé ne demandera **aucune modification du moteur**.
- **[NEW — point le plus exposé à une « correction » en revue]** `contracts/sound.md` §10.4bis —
  **le champ est commun à tous les types ; la restriction est une décision d'ÉDITEUR, jamais une
  garde serveur.** `Question.SOUND` et `Question.SOUND_TIMER_DELAYED` vivent sur `Question`, hors
  `TypedContent` : persistés, diffusés et lus quel que soit le type — exactement le régime de
  `MEDIA`. Une garde serveur n'apporterait **aucune sécurité** (`GET /questions` est public et sans
  authentification), rendrait l'élargissement futur **plus coûteux qu'il ne doit l'être** (sans
  garde, ce sera un changement purement frontend), et romprait la symétrie avec `MEDIA` qu'une
  relecture prendrait ensuite pour une incohérence à corriger.
- **[REMOVED du périmètre]** `contracts/question-types.md` — le champ `SoundSlots` dans
  `TypeDescriptor` **n'est plus à écrire**. `MediaSlots`, son invariant testé et sa carve-out
  `RAFALE` restent intacts, et ne sont pas touchés du tout par ce lot. Le motif qui interdisait
  d'étendre `MediaSlots` (convention de nommage mécanique `ToUpper(slot)+"_IMAGE"`) est conservé
  dans le plan §12 pour le chantier ultérieur.

**Toujours aucun BREAKING.** Les deux champs restent `omitempty` à valeur zéro correcte ; §2, §4 et
§5 de `sound.md` restent inchangés au bit près ; les 85 `question.json` existants restent valides
octet pour octet.

**Plus aucune décision bloquante** : le plan rév. 3 est prêt pour dispatch DEV (4 batches,
16 tâches, 5 phases).

---

## [20260922b] — Média sonore : arbitrages GATE 2 (#219, v11.1)

> Révision de l'entrée `[20260922]` ci-dessous après le GATE 2 du même jour. Le **verdict
> technique** qui la fonde (le chemin des cues est inapte à un média long, un second chemin
> asynchrone est créé) est **inchangé** — seuls les paramètres et le périmètre bougent, plus un
> besoin nouveau. Plan révisé : `_work/reports/plan-20260922-102600.md`.

- **[CHANGED]** `contracts/sound.md` §10.4 — plafond de durée ramené de 45 s à **30 s**
  (arbitrage utilisateur), et `MaxQuestionSoundBytes` recalculé en conséquence : **6 Mio**
  (30 s canoniques = 5,05 Mio, soit +18,9 % de marge pour l'en-tête RIFF et d'éventuels chunks
  `LIST`/`INFO`).
- **[CHANGED]** `contracts/sound.md` §10.4 — **`WarnQuestionSoundDuration` supprimée.** Un seuil
  fixe à 30 s n'avait plus de sens une fois 30 s devenu le plafond dur, et tout seuil de
  remplacement n'aurait dit que « vous approchez du plafond », ce que le plafond dit déjà.
  Remplacée par un avertissement **contextuel** — la durée du son comparée à `Question.TIME`, deux
  valeurs présentes dans la même requête multipart — émis seulement en mode simultané. Toujours
  **non bloquant**, comme le seuil qu'il remplace.
- **[NEW]** `contracts/sound.md` §10.7 — **chronomètre de réponse différé**, besoin nouveau du
  GATE 2 : `SoundTimerDelayed bool` sur `Question` et sur `MotionCard`, **valeur zéro = comportement
  actuel** (aucune migration, même discipline que `CuesDisabled` §6.3). « La fin du son » recouvre
  **deux** évènements — fin naturelle **et** arrêt manuel — la libération est **idempotente** et
  **irréversible** pour la question en cours ; une libération survenue pendant une pause de jeu ne
  prend effet qu'à la reprise.
- **[NEW — règle de sûreté, la plus importante du lot]** `contracts/sound.md` §10.7 — **si la
  lecture ne démarre pas réellement, le chronomètre démarre immédiatement.** Lecteur neutre,
  fichier absent ou non conforme, `sound.enabled = false` : le mode différé **dégrade vers le mode
  simultané**, jamais vers une question figée. Plus un **chien de garde** à
  `MaxQuestionSoundDuration + 2 s`, pour que la dégradation ne dépende pas d'un seul chemin de
  détection. Sans cette règle, une enceinte débranchée fige une question en direct, sans message et
  sans recours.
- **[NEW]** `contracts/sound.md` §10.7 — points de couplage **distincts** par famille de
  chronomètre, relevés dans le code : le chronomètre **global** (SPEEDY/QCM/ARDOISE/MEMORY) démarre
  dans `Engine.actualStart()` et se diffère en **ne créant pas le ticker** (`CurrentTime` est déjà
  au temps plein — le chronomètre s'affiche figé sans état d'affichage à inventer, et
  `Pause`/`Continue` n'arrêtant pas le ticker, c'est la **seule** forme correcte) ; le chronomètre
  **par carte** (MEMOTION) est démarré par `(*App).handleMotionFlip`, pas par le moteur — son
  différé **ne demande aucune modification du moteur**.
- **[NEW]** `contracts/game-state.md` *(à écrire, Batch 1)* — `GAME.ANSWER_TIMER_WAITING`, diffusé
  par le serveur : l'interface ne déduit jamais l'attente côté navigateur. `/anim`, `/admin` **et
  la TV** doivent dire pourquoi le chronomètre ne bouge pas — un chiffre figé 30 s passe pour une
  panne.
- **[CHANGED — périmètre]** Types retenus : **SPEEDY, QCM, ARDOISE, MEMORY, MEMOTION**. ENTRACTE
  **exclu** (il était dans la liste de la révision 1), RAFALE exclu (confirmé).
- **[NEW]** `contracts/question-types.md` §7/§8 *(à écrire, Batch 2)* — champ **`SoundSlots []string`**
  dans `TypeDescriptor`, **distinct de `MediaSlots`**. ⚠️ Motif normatif : la convention de nommage
  de `MediaSlots` est **mécanique et fermée** (`strings.ToUpper(slot)+"_IMAGE"`,
  `internal/server/http.go`) — un emplacement `sound` y produirait la clé absurde `SOUND_IMAGE`.
  `MediaSlots`, son invariant testé `TestQuestionTypeRegistry_NestableTypesDeclareMediaSlots` et sa
  carve-out `RAFALE` restent **intacts**.

**Toujours aucun BREAKING.** Les deux nouveaux champs sont `omitempty` à valeur zéro correcte ;
§2, §4 et §5 de `sound.md` restent inchangés au bit près ; les `question.json` existants restent
valides tels quels.

**Décision encore ouverte, bloquant le seul lot MEMORY/MEMOTION** : la granularité du son sur ces
deux types (D4 du plan révisé §1). Recommandation `planner` : son de **manche** pour MEMORY, son
**par carte** pour MEMOTION. L'alternative — un son par carte MEMORY — n'est pas un média mais un
**mode de jeu** : elle imposerait de changer la forme de `MemoryCard` (discriminant binaire
texte/image), de trancher une règle de jeu nouvelle contre la voix unique du §10.2, de faire
remonter au moteur un identifiant de carte qu'il jette aujourd'hui (`extractPairID`), et
autoriserait 127 Mo pour une seule question (12 paires × 2 cartes × 30 s).

---

## [20260922] — Média sonore attaché à une question : second chemin de lecture (#219, v11.1)

> Section de contrat écrite en Phase Plan, **avant** tout découpage de tâches, parce qu'elle
> encode un **relevé de code** et non un arbitrage : le point technique critique posé par #219
> (« `Play()` est bloquant, un extrait long va-t-il geler le moteur de jeu ? ») a été levé contre
> `internal/audio/*.go` et contre le module `oto/v3 v3.5.1` lui-même. Verdict et preuves :
> `_work/reports/plan-20260922-093142.md` §0.
>
> **La crainte formulée dans #219 est infondée, mais le blocage est réel ailleurs.** `PlayCue` ne
> bloque jamais (§5.1) : le jeu est structurellement à l'abri, quelle que soit la durée du son.
> En revanche le chemin des cues est inapte à un média long pour **quatre** raisons indépendantes
> (plafond dur de 10 s dans le pilote, sérialisation FIFO stricte, catalogue de cues clos à un
> fichier par cue, validation calibrée à 5 s) — et il n'offre **aucun** contrôle de lecture, donc
> aucun des gestes d'animateur demandés.

- **[NEW]** `contracts/sound.md` §10 — média sonore long attaché à une question : interface
  `MediaPlayer` (`Play`/`Pause`/`Resume`/`Stop`/`State`, **aucune méthode bloquante**, voix unique,
  lecture en flux depuis le disque via `io.ReadSeeker`), états `IDLE`/`PLAYING`/`PAUSED`, et
  dégradation silencieuse identique au §5.5 avec son accesseur `IsNeutralMedia` symétrique de
  `IsNeutral` (#230).
- **[NEW]** `contracts/sound.md` §10.3 — **le contexte `oto` devient un singleton de package**
  (`sync.Once`), partagé par `newOtoOutput` et par le backend du `MediaPlayer`. Imposé par la
  contrainte fondatrice du §1 (« un seul contexte audio par processus ») : le contexte est
  aujourd'hui créé *dans* `newOtoOutput` et détenu en privé, un second chemin ne peut donc pas en
  obtenir un. ⚠️ **Refactor d'un code #228 déjà revu et testé — ré-organisation, pas réouverture** :
  aucune signature modifiée, séquence de construction inchangée, et les quatre tests-gardes
  (`play_blocks_228_test.go`, `output_228_test.go`, `cross_compile_228_test.go`,
  `isneutral_230_test.go`) doivent passer **sans une ligne de modification** — en modifier un est
  le signe que le blocage réel de `Play` a régressé, et doit être refusé en revue.
- **[NEW — piège de bibliothèque, gravé exprès]** `contracts/sound.md` §10.3 — `oto` ferme un
  `Player` par **finalizer GC** dès qu'il devient inatteignable. Le `MediaPlayer` doit garder une
  **référence forte** pendant toute la lecture, sans quoi le son se coupe au hasard, plus souvent
  sur machine chargée, de façon irreproductible.
- **[NEW]** `contracts/sound.md` §10.4 — jeu de limites **propre au média** :
  `MaxQuestionSoundDuration` 45 s, `WarnQuestionSoundDuration` 30 s, `MaxQuestionSoundBytes` 8 Mo.
  ⚠️ **`MaxSoundDuration` (5 s) et `MaxUploadBytes` (2 Mo) ne sont PAS modifiées** — elles
  protègent la file des cues (§5.2) et leur justification reste entière *pour les cues*. Les deux
  jeux coexistent délibérément, un test-sentinelle verrouille ceux des cues : « factoriser » les
  deux est le défaut le plus probable de ce lot et supprimerait silencieusement la garantie du
  §5.2. Le format canonique du §3 et le **refus du `.mp3`** s'appliquent inchangés.
- **[NEW]** `contracts/sound.md` §10.5 — frontière symétrique à celle du §6.2 : l'adaptateur du
  média vit dans un fichier séparé (`cmd/server/question_sound.go`), n'appelle **jamais**
  `notifySound` ni `PlayCue`, et réciproquement. Exclusion mutuelle **vérifiée par test**, pas par
  discipline — même raisonnement que le registre AST du §6.2.
- **[NEW]** `contracts/sound.md` §10.6 — explicitement hors périmètre : *ducking*, lecture en
  boucle, position de lecture diffusée (seul l'**état** l'est, à chaque changement — le chronomètre
  reste le seul flux à cadence du projet), média sonore de réponse.

**Aucun BREAKING.** §2 (catalogue de cues), §4 (`Output`) et §5 (le moteur) sont **inchangés au bit
près** ; les sept cues, leurs endpoints et leurs limites ne bougent pas. Les `question.json`
existants restent valides tels quels et une configuration sans son se comporte exactement comme
aujourd'hui.

**Restent à écrire en Batch 0**, après arbitrage des décisions D0/D3 au GATE 2 (spécification
complète déjà figée dans `_work/reports/plan-20260922-093142.md` §11) : `models.md`
(`Question.SOUND`), `game-state.md` (`GAME.QUESTION_SOUND_STATE`, **sans `omitempty`**),
`http-endpoints.md` (champs multipart `sound`/`sound_cleared` de `POST /questions`),
`websocket-actions.md` (action `QUESTION_SOUND`), `ws-payload-serialization.md` (ligne du
Tableau 2).

---

## [20260921f] — Bruitage d'événement : section `sound` de `POST /config.json` (#230, Lot B addendum)

> Trou remonté par `dev-frontend` à l'intégration contre le code réel (pas seulement contre le
> contrat), vérifié : `handleConfig` n'avait aucune branche `raw["sound"]` — un `POST /config.json`
> portant `{"sound":{...}}` renvoyait `200 OK` sans rien persister. Omission du plan de #230, pas
> une erreur de développement ; le contrat lui-même (§6.3, ci-dessus) était déjà juste.

- **[NEW]** `contracts/sound.md` §6.3 — fusion champ par champ, normative, pour la section `sound`
  de `POST /config.json` : même régime que `lighting`/`ai` (`internal/server/http.go`,
  `handleConfig`), motivé par deux contrôles **indépendants** écrivant la même section (interrupteur
  général `enabled`, sept interrupteurs `cues_disabled`) — un remplacement en bloc effacerait
  silencieusement l'un à chaque écriture de l'autre.
- **[NEW]** `contracts/sound.md` §6.3 — les trois états de `cues_disabled` (absente = préservée,
  `{}` = vidée, peuplée = remplacée) et leur validation contre le catalogue fermé (`400` sur clé
  inconnue, aucune écriture partielle).
- **[NEW — arbitrage `planner`]** `contracts/sound.md` §6.3 — asymétrie normative de
  l'interrupteur général : **éteindre est immédiat**, **rallumer exige un redémarrage du serveur**.
  Ce n'est pas un compromis technique mais une propriété qui émerge sans code spécifique de
  l'hypothèse déjà posée par #227/#228/#229 (« le moteur est construit une seule fois, au
  démarrage ») — documentée pour qu'elle ne soit pas prise plus tard pour un oubli. Reconstruction
  à chaud du moteur explicitement écartée (démontage propre non prévu par la conception actuelle,
  bénéfice limité face au risque).

**Aucun BREAKING.** Comble un trou d'implémentation sur un contrat déjà correct ; ajoute une
condition en tête de `notifySound` (`cmd/server/sound.go`), lue comme `CuesDisabled` à chaque appel,
sans toucher au corps existant ni au cycle de vie du moteur.

Détail complet : `_work/handoff/task-dev-backend-230-lotB-addendum-20260921-171500.md`.

---

## [20260921e] — Bruitage d'événement : contrat de l'interface d'administration (#230, Lot A)

> Contrat uniquement — aucune implémentation dans ce lot. Référence normative pour les libellés
> et les états : `docs/mockups/sound-config-230.html` (révision 4 — la révision 3 utilisée à la
> rédaction initiale de ce contrat n'avait pas encore la modale de test à verdict manuel ; aucune
> des sections ci-dessous n'a eu besoin de changer, seul un renvoi croisé a été ajouté sous
> `/test`, voir plus bas).

- **[NEW]** `contracts/http-endpoints.md` §Sound — cinq nouveaux endpoints spécifiés :
  `GET /api/sounds` (état des 7 cues), `POST /api/sounds/{cue}` (remplacement, validation format
  **et durée** — refus > 5 s, avertissement > 2 s, ferme le point relevé par `code-reviewer` sur
  #228), `POST /api/sounds/{cue}/restore` (restauration unitaire, idempotente),
  `POST /api/sounds/{cue}/test` (lecture réelle sur l'enceinte, **trois** résultats distincts
  `played`/`disabled`/`unavailable`, appelle le moteur directement — jamais via `notifySound`, une
  cue désactivée reste testable), `GET /api/sound/status` (état de la sortie, **deux** états
  fusionnés délibérément — asymétrie de granularité voulue avec l'endpoint de test, motivée dans
  le contrat). `POST /api/sounds/restore-defaults` (#229) documenté, non redéfini.
- **[NEW]** `contracts/http-endpoints.md` §Sound — garde de sécurité normative : `{cue}` validé
  contre le catalogue fermé avant toute jointure de chemin (même discipline que la garde SSRF de
  #206), `404` sur toute valeur hors catalogue.
- **[NEW]** `contracts/http-endpoints.md` §Sound — aucun endpoint dédié pour l'activation générale
  ni pour l'interrupteur par cue : les deux s'écrivent par le patch partiel additif existant
  `POST /config.json` avec `{ "sound": {...} }`, symétrique de `{ "lighting": {...} }`.
- **[NEW — précision du même jour, coordination `planner`]** `contracts/http-endpoints.md`
  §`POST /api/sounds/{cue}/test` — renvoi croisé normatif : `result` (`played` compris) ne
  constate jamais une émission sonore **entendue**, seulement une cue **confiée au moteur**.
  L'interface (#230, modale de test à verdict manuel — maquette révision 4) ne doit **jamais**
  dériver son verdict manuel (pas testé/ok/ko) de cette réponse — motivé explicitement pour
  prévenir le défaut le plus probable d'une implémentation qui ne lirait que cette section.
- **[NEW]** `contracts/sound.md` §6.3 — `SoundConfig.CuesDisabled map[string]bool` : stocke ce qui
  est **éteint**, jamais ce qui est allumé (la valeur zéro — absente/vide/nil — doit rester « rien
  n'est désactivé », sans quoi chaque configuration existante deviendrait silencieuse et chaque
  cue future à #231 nécessiterait une migration). Point de filtrage normatif dans `notifySound`
  (`cmd/server/sound.go`), **avant** l'appel au moteur, lu à l'appel — jamais mis en cache.
  ⚠️ **Extension additive d'un code déjà revu (#227)** : le corps existant de `notifySound` ne
  change pas, une condition s'ajoute en amont ; à valeur zéro le comportement reste identique au
  bit près. Test exigé : une configuration vide produit exactement les mêmes cues qu'aujourd'hui.
- **[NEW]** `contracts/sound.md` §4 (amendement) — exigence d'un accesseur exporté
  (`audio.IsNeutral(Output) bool` ou équivalent) distinguant un pilote réel d'un `noopOutput` de
  dégradation : `NewOutput` (#228) ne remonte aujourd'hui aucune information d'état, ce que
  `GET /api/sound/status` et `POST /api/sounds/{cue}/test` nécessitent tous les deux. Purement
  additif, aucune logique de construction/dégradation existante modifiée.
- **[NEW]** Terminologie normative de l'interface : **« défaut »**, jamais « livré » (réservé aux
  rapports techniques).

**Aucun BREAKING.** Tout est additif : nouveaux endpoints, nouveau champ de configuration à valeur
zéro rétrocompatible, nouvel accesseur sans effet sur le comportement existant. Aucune
configuration ni comportement existant n'est invalidé.

Détail complet : `_work/reports/plan-dev-230-20260921-144000.md`,
`_work/reports/plan-delta-230-20260921-152000.md`, `docs/mockups/sound-config-230.html`.

---

## [20260921d] — Bruitage d'événement : sons par défaut synthétisés + premier endpoint (#229)

> Décision actée au cadrage : pas de `//go:embed` pour les sons livrés. Puisqu'ils sont
> synthétisés en Go plutôt qu'authored comme fichiers, embarquer des octets calculables n'a plus
> d'objet — le générateur *est* l'asset (`internal/audio/synth`). Écart par rapport au plan de
> cadrage initial (qui prévoyait embed + extraction conditionnelle, modèle des fonds d'écran de
> démo), documenté ici plutôt que laissé implicite.

- **[NEW]** `internal/audio/synth` — catalogue fermé de 7 timbres (un par cue, contracts/sound.md
  §2.1), générateur WAV **déterministe** (aucun aléa, aucune horodatation — condition normative
  pour distinguer un son par défaut d'un son personnalisé et garantir une restauration
  idempotente), enveloppe d'attaque/extinction obligatoire sur chaque note (anti-clic). Toutes les
  cues restent sous la cible < 1 s du plan de dev #229 §2.3.
- **[NEW]** `internal/audio.FileBank` (`bank.go`) — remplace le paravent de charge utile de #227
  (nom de cue en clair) : résout chaque cue en lisant `data/files/sounds/<cue>.wav` sur disque et
  en validant son en-tête contre le format canonique (contract §3) — un fichier non conforme est
  **refusé silencieusement** (contract §5.5), jamais accepté puis injouable. `internal/audio.Bank`
  reste optionnel sur `Config` (nil = comportement placeholder de #227 inchangé), pour ne casser
  aucun test écrit avant que #229 n'existe.
- **[NEW]** `POST /api/sounds/restore-defaults` (`contracts/http-endpoints.md` §Sound) — premier
  endpoint fonctionnel de la section, jusqu'ici purement réservée par #227. Écrase
  inconditionnellement, calqué sur `RestoreEmbedded` (firmware).
- **[NEW]** `files/sounds/` inscrit dans les **quatre** chemins identifiés par le cadrage
  (`internal/server/http.go`) : sauvegarde TAR, réinitialisation (régénère immédiatement les
  défauts — contrairement à backgrounds/categories/entracte qui restent vides après reset, un
  choix délibéré documenté inline : les sons sont synthétisés, régénérer ne coûte rien), extraction
  de restauration, détection de restauration. Ne reproduit pas le trou #152.

**Aucun BREAKING.** `audio.Bank` est additif (nil = comportement #227 inchangé) ; le nouvel
endpoint est une addition pure ; aucune configuration existante n'est invalidée.

Détail complet : `_work/reports/plan-dev-228-229-20260921-114500.md` Partie 2.

---

## [20260921c] — Bruitage d'événement : `Play` DOIT bloquer jusqu'à la fin du rendu (#228)

> Amendement normatif demandé en tête du plan de dev #228, avant tout code de pilote : la
> formulation précédente (« aucune garantie de non-blocage côté pilote... peut légitimement
> attendre ») était un **trou de contrat** qui aurait laissé le bug du spike (fermeture prématurée
> avant la fin réelle du rendu) redevenir une implémentation valide, invisible à tous les tests de
> #227 (`FakeOutput` répond instantanément par défaut).

- **[CHANGED — BREAKING pour un futur pilote qui s'appuierait sur l'ancienne formulation]**
  `contracts/sound.md` §4 — `Output.Play` **DOIT** bloquer jusqu'à la fin **réelle** du rendu (ou
  jusqu'à l'annulation du contexte), et non plus « peut légitimement attendre ». Le pilote réel
  livré par #228 (`internal/audio/output_oto.go`, partagé Linux/Windows) implémente exactement
  cette exigence : contexte `oto` unique créé une seule fois, attente du canal de disponibilité,
  boucle `IsPlaying()` sensible à l'annulation, délai de grâce de 150 ms pour le tampon du pilote
  (aligné sur le défaut PulseAudio d'`oto`), pré-armement d'un silence au démarrage.
- **[NEW]** `contracts/sound.md` — conséquence de second ordre tracée : le moteur lisant
  strictement séquentiellement et `Play` bloquant réellement, une rafale de cues **s'étale** dans
  le temps au lieu de se superposer — contrainte reportée sur le choix des sons (#229 : sons
  courts, cible < 1 s), pas un défaut du contrat.

**Aucune configuration existante invalidée.** `FakeOutput` (`internal/audio`) reste conforme :
`Delay`/`Gate` permettent de tester le blocage sans matériel, déjà exploité par
`internal/audio/play_blocks_228_test.go` (test-writer).

Détail complet : `contracts/sound.md` §4, `_work/reports/plan-dev-228-229-20260921-114500.md`
Partie 0/1.

---

## [20260921b] — Bruitage d'événement : le fan-out sonore est additif, pas un remplacement (#227, Lot B)

> Précision d'implémentation relevée en revue de code sur le Lot B (moteur `internal/audio` +
> câblage) : la forme du fan-out décrite au cadrage et reprise au §6.1 du Lot A s'est avérée plus
> coûteuse que nécessaire une fois le câblage réel écrit. Même principe que l'amendement
> `lighting.md` §6.2/§6.3 du 2026-09-02 cité ci-dessous : documenter l'écart plutôt que le laisser
> implicite dans le code seul.

- **[CHANGED — dev-backend, 2026-09-21]** `contracts/sound.md` §6.1 — le fan-out **n'a
  finalement pas remplacé** les 22 appels `a.ambiance().NotifyState()`/`NotifyPulse()` existants,
  qui restent **intacts**. `notifySound(cue audio.Cue)` (`cmd/server/sound.go`) est un point
  d'entrée **sonore seul**, **ajouté** en plus de l'appel lumière existant aux seuls **9 sites**
  qui portent effectivement une cue — pas aux 18 du tableau du §6.1. Les sites sans cue
  n'appellent `notifySound` nulle part et ne figurent pas dans `soundSiteRegistry`. **Raison** :
  un remplacement complet aurait exigé de toucher les 22 sites pour un gain nul sur les ~13 qui ne
  portent aucun son en v11.0, pour un risque de régression plus large sur du code déjà normatif et
  testé (`ambianceSiteRegistry`) — la frontière du §6.1 (qui doit/ne doit jamais sonner) reste
  **identique** avec cette forme plus simple, vérifiée par le même test-garde à sélecteur unique
  (`cmd/server/sound_sites_test.go`, coordination directe avec `test-writer`). Deux sites sonores
  sans aucune contrepartie lumineuse existent aussi (`OnRafaleInvalid` — RAFALE classique
  uniquement — et `OnTimeUp`, qui porte les deux) : le son n'est pas strictement un sous-ensemble
  de la lumière.

**Aucun BREAKING** : la frontière normative (qui doit/ne doit jamais déclencher un son) est
inchangée, seule la mécanique interne du fan-out est plus légère que celle envisagée au cadrage.

Détail complet : `contracts/sound.md` §6.1 (note d'implémentation), `_work/reports/code-review-20260921-121225.md`.

---

## [20260921] — Bruitage d'événement : vocabulaire, moteur abstrait, frontière des sites (#227, Lot A)

> Premier contrat de la milestone v11.0 (Ambiance de musique d'événement, #34), issu du verdict
> du spike de faisabilité #226 (`ebitengine/oto/v3` v3.5.1 confirmé sur les deux cibles CI,
> `go 1.25.0`). Lot A (contrats + socle) seulement — aucun code de production dans ce lot,
> `internal/audio` et le câblage réel viennent en Lot B.

- **[NEW]** `contracts/sound.md` — vocabulaire fermé de 7 cues sonores (`depart`,
  `temps-ecoule`, `gagne`, `perdu`, `reveal`, `entracte-debut`, `entracte-fin`), **toutes des
  impulsions** (aucune scène d'état côté son, à la différence de la lumière). Interface `Output`
  symétrique de `lighting.Driver` (Apply peut bloquer, appelé depuis une unique goroutine).
  **Format audio canonique normatif : WAV PCM 16 bits, 44 100 Hz, stéréo** — conséquence directe
  de la contrainte « un seul contexte audio par processus » établie par le spike. **Frontière
  normative des sites** : le futur fan-out ne remplace que les sites du registre
  `ambianceSiteRegistry` marqués événement de jeu — **jamais** le sélecteur ON/AUTO/OFF, le Flash,
  le clignotement SCORE, la reconnexion du pont, le cycle de vie de l'écrivain, et
  **absolument jamais** `runChronoPulse` (notifie toutes les 100 ms). Note de traçabilité :
  mitigation systemd/PipeWire appliquée par prudence, sans vérification sur Raspberry Pi réel
  (correction confinée au pilote #228 si l'hypothèse s'avère fausse).
- **[NEW]** `contracts/lighting.md` §2.5 — **`KindCountdown`** (scène d'état, sort `COUNTDOWN` de
  `KindReady` — **rendu exigé identique au bit près**, non-régression normative, §8) et
  **`KindTimeUp`** (seconde impulsion du vocabulaire après `KindScore` — corrige un trou de
  câblage réel : rien ne notifiait aujourd'hui l'expiration du chrono, la salle ne se rattrapant
  que par le polling 100 ms de `runChronoPulse`). Aucun nouvel effet visuel demandé pour l'un ou
  l'autre en v11.0 — une mise en scène dédiée reste renvoyée à v10.1 (#212).
- **[NEW]** `contracts/http-endpoints.md` §Sound — **réservation normative uniquement**, endpoints
  fonctionnels renvoyés à #230. Allowlist `.wav` **exclusivement**, formulée comme contrainte
  motivée (contexte audio unique par processus + décodeur MP3 Go non maintenu), jamais comme un
  oubli — calquée sur le patron `/api/game/entracte-image` (multipart, 10 Mo, nom régénéré).
- **[NEW]** `docs/SERVER_PARAMETERS.md` — section `sound` (`enabled`,
  `ambiance_compensation_ms` — **paramètre configurable, pas une constante**, câblage effectif
  renvoyé à une issue ultérieure).

**Aucun BREAKING** : tout est additif (nouveaux genres `lighting.EventKind`, nouveau vocabulaire
`audio.Cue`, nouvelle section de configuration ignorée par le frontend existant). Aucune
configuration ni comportement existant n'est invalidé — comportement observable par défaut
strictement identique tant que `sound.enabled` reste `false` (défaut).

Détail complet, verdict du spike et frontière des sites : `_work/reports/plan-dev-227-20260921-102500.md`,
`_work/reports/spike-226-20260921-103221.md`.

---

## [20260908] — Éclairage : l'ampoule d'équipe ne quitte jamais sa couleur, et SCORE clignote en or (#213, #208)

> Deux changements demandés après validation du Batch A en QUALIF round 6. Le premier **renverse
> une règle documentée** — signalé comme tel, avec l'audit des règles qui en dépendaient.

- **[CHANGED]** `contracts/hue-bridge.md` §5.2 — **suppression de la retombée vers `general`**.
  Une ampoule de rôle `team` rend **toujours** la couleur de son équipe, en partie **comme hors
  partie** ; elle n'affiche jamais la scène générale ni l'identité d'une autre équipe. La
  composition des zones devient **entièrement statique** : elle ne dépend plus que de la
  configuration.
  **Audit des règles dépendantes** : §5.7 (4 règles de dégradation) et `lighting.md` §10.4
  (extinction à l'arrêt) sont **intacts** — la seconde a été **vérifiée dans le code**, elle émet
  déjà une zone d'extinction par équipe et n'a jamais dépendu de la retombée.
  **Affectation orpheline** (équipe supprimée) ⇒ ampoule `general` ordinaire : une incohérence de
  configuration n'est pas un état de jeu. *(Précision dérivée, planner.)*
- **[CHANGED]** `contracts/lighting.md` §10.1 — le sélecteur ON/AUTO/OFF n'atteint **jamais** une
  ampoule d'équipe, **en permanence**. ⛔ L'affirmation « hors partie, un OFF éteint tout » est
  **corrigée** : un OFF éteint la zone `general` et laisse chaque ampoule d'équipe à sa couleur.
  Ce qui ne valait que pendant une partie est **étendu à tout instant** — la règle en devient plus
  simple.
- **[CHANGED]** `contracts/lighting.md` §10.1 (encart R8) — le risque « mode oublié »
  **s'atténue** : dès qu'une affectation existe, la salle n'est **jamais** totalement noire. Le cas
  dur se réduit à une installation sans aucune ampoule d'équipe.
- **[NEW]** `contracts/lighting.md` §10.4 exigence 0 — **réserve explicite** : l'extinction à
  l'arrêt porte sur **toutes** les ampoules, d'équipe comprises. Cette règle régit l'exploitation,
  pas l'arrêt.
- **[NEW]** `contracts/lighting.md` §8.1 — **intensité des ampoules d'équipe**, transposée du
  buzzer : **pleine** hors partie et en `PREPARE`/`READY`/`COUNTDOWN`, pleine si l'équipe est
  distinguée en jeu actif, **atténuée sinon** via `dimIntensityFor()` — la fonction **déjà employée
  par les buzzers**, jamais un second seuil.
- **[NEW]** `contracts/lighting.md` §8.1 — **impulsion SCORE** : clignotement **couleur d'équipe ↔
  or `{255,190,0}`**, cadence 400/400 ms (celle du Flash), **`clamp(points, 1, 6)` clignotements**,
  **durée totale constante à `ScorePulseDuration`**. Le plafond 6 n'est pas un compromis :
  `4800 / 800 = 6` exactement.
  ⚠️ **Seule dérogation** au §5.2 avec l'extinction : transitoire, sur le score **de cette
  équipe-là**, alternée avec **sa propre** couleur et y revenant — ne pas la « corriger ».
- **[NEW]** `contracts/lighting.md` §2.4 — **`Event.Points int`**, renseigné pour `KindScore`
  seulement, `0` ailleurs. Champ optionnel, aucun appelant invalidé. Sans lui, la proportionnalité
  du §8.1 n'a pas d'entrée.
- **[CHANGED]** `contracts/hue-bridge.md` §5.8 — `buzzmaster-general` devient un ensemble
  **purement statique** : la composition dynamique que le point 3 devait contourner disparaît.

**Aucun BREAKING** : `Event.Points` est additif, aucune configuration existante n'est invalidée, et
`internal/lighting/hue/` n'est pas modifié (le clignotement est un drapeau de phase plus une
re-dérivation, patron `runLightingFlash` déjà en place).
Détail, audit et découpage : `_work/reports/planner-v10-teamcolor-changes-20260908-092100.md`.

---

## [20260907g] — Éclairage : groupes Hue là où ils paient, et couleur d'équipe (#208, #213)

> Deux retours QUALIF round 5. Le premier est un **écart d'implémentation au contrat existant**
> (aucun amendement nécessaire) ; le second **applique** la clause de sortie que §2 avait prévue.

- **[CHANGED]** `contracts/hue-bridge.md` §2 — **clause de sortie déclenchée**. Le refus des
  groupes reposait sur une prémisse explicite (« quelques unités », 2-6 ampoules, 80-240 ms) que
  l'installation réelle **invalide** : ~30 ampoules, ≈ 1,2 s d'étalement. §2 prévoyait qu'on le
  rouvre **sur mesure** — c'est fait. **§2 n'est pas renversé, il est appliqué.**
  Reste écarté : un groupe **par équipe** quand chaque équipe n'a **qu'une** ampoule — `/groups`
  est plafonné à **≤ 1 mise à jour/s** contre ~10/s sur `/lights`, donc 4 équipes d'une ampoule
  coûteraient ≈ 4 s en groupes contre ≈ 160 ms en écritures directes.
- **[NEW]** `contracts/hue-bridge.md` §5.8 — **groupes Hue**. Trois groupes créés et maintenus par
  BuzzMaster (`buzzmaster-ambiance`, `buzzmaster-general`, `buzzmaster-team-<équipe>`), de type
  **`LightGroup`** — ni `Room` (une ampoule n'y appartient qu'à une seule, or nos groupes se
  chevauchent) ni `Zone` (firmware ≥ 1.30, et visible dans l'app Hue donc altérable).
  **Règle d'emploi chiffrée : par groupe si ≥ 2 ampoules, par ampoule sinon.**
  Cycle de vie par **nom**, réconciliation au démarrage et après sauvegarde de configuration.
  ⚠️ **Interdiction de muter la composition d'un groupe sur un événement de jeu** — la part
  dynamique de `general` se traite en choisissant la cible, jamais en mutant les membres.
  **Repli par ampoule obligatoire** à tout échec : les groupes sont une optimisation, jamais un
  préalable.
  ⚠️ **Piège §5.3** : le cache « n'écrire que ce qui change » doit être **indexé par cible** et
  **invalider les ampoules membres** après une écriture de groupe, sinon la déduplication saute des
  écritures nécessaires.
- **[CHANGED]** `contracts/hue-bridge.md` §8 — mesures étendues à **N = 30** et gain **avant/après**
  des groupes : c'est la mesure qui justifie §5.8.
- `contracts/lighting.md` **inchangé**. Le défaut « l'ampoule d'équipe ne suit pas le jeu » est un
  **écart d'implémentation**, pas un manque du contrat : `ambianceScene()` émet une zone d'équipe
  pour les seules équipes de l'**événement** (`ev.Teams`, vide pour 5 genres sur 9) là où §5.2 dit
  « nommée dans l'**état courant** », c'est-à-dire au **plateau de la partie**. Correctif et
  justification (le modèle du buzzer : la couleur porte l'identité, l'état module l'intensité) dans
  `_work/reports/planner-v10-groups-teamcolor-20260907-173831.md`.

**Aucun BREAKING** : aucune configuration existante n'est invalidée, les groupes sont déduits.

---

## [20260907f] — Éclairage : le sélecteur ne porte que la zone `general` (#208, #213)

> Deux corrections utilisateur du 2026-09-07 sur le §10.1. La première **infirme une précision
> dérivée du planner**, signalée comme telle depuis sa rédaction.

- **[CHANGED]** `contracts/lighting.md` §10.1 — **portée du sélecteur ON/AUTO/OFF et de Flash
  restreinte à la zone `general`** au sens de `hue-bridge.md` §5.2 (ampoules de rôle `general`
  **plus** les ampoules d'équipe dont l'équipe n'est pas nommée dans l'état courant). Les ampoules
  **d'une équipe nommée dans l'état courant** restent **toujours** pilotées par la dérivation de
  jeu (#213), **quelle que soit la position du sélecteur**. La régie force l'ambiance de la salle,
  elle ne débranche jamais l'information « quelle équipe joue ».
  ⛔ **Annule** la précision dérivée « éclairage général = toutes les ampoules pilotées, zones
  d'équipe comprises » : elle confondait *éteindre la salle* et *éteindre l'installation*.
- **[NEW]** `contracts/lighting.md` §10.1 — les deux conséquences de cette portée, qui découlent de
  §5.2 : **hors partie**, aucune équipe n'étant nommée, un **OFF** éteint bien **tout** ; **pendant
  une partie**, un **OFF** plonge la salle dans le noir **en laissant l'ampoule de l'équipe active
  à sa couleur** — l'effet le plus utile du dispositif. Plus le cas d'une installation **sans
  ampoule d'équipe** (§5.7), où le OFF éteint tout, couleur d'équipe comprise.
- **[CHANGED]** `contracts/lighting.md` §10.1 — **recadrage d'usage** : ce n'est **pas** un écran de
  configuration hors-partie mais un **instrument de conduite en direct**, utilisé par la **régie
  pendant** une partie, en réaction au jeu. Ce qui avait changé de main lors de la révision
  `/anim` → `/admin`, c'est **l'opérateur** (l'animateur n'a pas à piloter l'éclairage), **pas la
  nature de l'outil**.
  ⛔ **Toute justification reposant sur « cet écran n'est normalement pas ouvert en séance » est
  retirée.** Le recadrage **renforce** la règle de tenue : un jugement pris en direct par la régie
  doit tenir jusqu'à ce qu'elle-même en décide autrement.
- **[CHANGED]** `contracts/lighting.md` §10.1.2 — la précédence de Flash sur le sélecteur est
  rejustifiée par l'usage live : c'est **précisément** salle éteinte que la régie déclenche un
  flash pour souligner un moment.

`contracts/hue-bridge.md` **inchangé** : §5.2 et §5.7 définissaient déjà correctement la zone
`general` et la dégradation — la correction **aligne** le §10.1 sur elles au lieu de les surcharger.

**Aucun BREAKING**, aucun code écrit à ce stade.

---

## [20260907e] — ⛔ ANNULÉE — annulation automatique du mode par événement de jeu (#208)

> **Cette entrée est annulée et n'a jamais été en vigueur.** Elle décrivait une règle — le mode
> ON/OFF annulé automatiquement au premier événement de jeu, avec retour visuel sur AUTO — rédigée
> puis écartée le même jour après confirmation utilisateur.
>
> **La règle en vigueur reste celle de l'entrée `[20260907d]`** : le mode **tient**, et **AUTO est
> le seul chemin de retour, actionné manuellement par l'admin**. Aucun événement de jeu ne lève un
> mode.
>
> Conservée ici en trace plutôt que supprimée, parce que des maquettes et procédures ont été
> rédigées pendant sa brève existence : si un document mentionne une annulation automatique ou une
> définition normative d'« événement de jeu » à cette fin, **il est périmé**.
>
> Aucun code n'a été écrit sur cette base.

---

## [20260907d] — Éclairage : sélecteur tri-état ON | AUTO | OFF (#208) — design arrêté

> Troisième et dernière formulation du §10.1. **La sémantique de tenue de l'entrée `[20260907c]`
> est conservée** : ce n'est pas un nouveau renversement, mais la mise en forme qui lui manquait —
> l'état « relâché » devient une **position nommée et visible** au lieu d'être l'absence des autres.

- **[CHANGED]** `contracts/lighting.md` §10.1 — les bascules « All ON » / « All OFF » deviennent un
  **sélecteur unique à trois positions `ON | AUTO | OFF`** pour l'éclairage général, exclusives par
  construction. **AUTO est la position normale** et formalise « l'éclairage suit l'état du jeu ».
  **Flash** reste une **bascule séparée**.
- **[NEW]** `contracts/lighting.md` §10.1.1 — **les deux mécanismes ne coexistent pas** : le
  sélecteur **remplace** l'écrasement automatique par le prochain événement de jeu, il ne s'y
  ajoute pas. En ON ou OFF le mode tient, y compris pendant une partie ; **AUTO est le seul chemin
  de retour** vers l'éclairage piloté par le jeu, par re-dérivation depuis l'état vivant (même code
  que le §10.3). Motif : un événement qui reprendrait la main sans bouger le sélecteur le ferait
  **mentir**, et rendrait **ON** et **AUTO** indiscernables.
- **[NEW]** `contracts/lighting.md` §10.1.2 — **Flash prime sur le sélecteur tant qu'il est actif**
  (sinon un Flash en position OFF ne produirait rien de visible), **sans déplacer le sélecteur** :
  c'est une couche de diagnostic transitoire, pas un quatrième mode. À son extinction, l'éclairage
  revient à ce que dit le sélecteur.
- **[CHANGED]** `contracts/lighting.md` §10.3 — vocabulaire aligné : au retour du pont, c'est **le
  mode courant** qui est réappliqué (ON, OFF, ou la scène de jeu si AUTO).
- **[CHANGED]** `contracts/lighting.md` §10.1 — inscrit explicitement que la **table de scènes
  câblée du §8 reste en périmètre** : la « seconde phase » évoquée par l'utilisateur désigne
  l'**éditeur** configurable (#210, v10.1), pas la table livrée par #205. Question close au GATE.

Position par défaut **AUTO** au démarrage, mode **non persisté**, état **serveur** (jamais
navigateur). **Aucun BREAKING**, aucun code écrit à ce stade.

---

## [20260907c] — Éclairage : les commandes admin sont des overrides à état, pas des gestes (#208)

> **Cette entrée renverse la décision de tenue prise le matin même** (entrée `[20260907]`, point
> « priorité »). Précision utilisateur de seconde passe. Signalée explicitement plutôt qu'appliquée
> en silence : les maquettes et procédures rédigées entre-temps sont bâties sur la règle abandonnée.

- **[CHANGED]** `contracts/lighting.md` §10.1 — All ON / All OFF / Flash ne sont plus des **gestes
  ponctuels sans mémoire recouverts par le prochain événement de jeu**, mais **trois bascules à
  état, mutuellement exclusives** (un seul override actif à la fois). Tant qu'un override est
  actif, il **s'impose** : les événements de jeu ne le recouvrent pas. Les **trois** portent
  désormais un état visuel actif — la distinction « seul Flash a un état » de l'entrée précédente
  est caduque.
- **[NEW]** `contracts/lighting.md` §10.1.1 — sémantique de **relâche** : désactiver l'override
  actif **n'éteint pas**, il **rend l'éclairage au jeu** par **re-dérivation depuis l'état vivant**
  — **le même code que le §10.3** (resync au retour du pont), jamais une mémorisation de la scène
  d'avant. Hors partie, la relâche donne `KindIdle` (blanc chaud praticable) : **relâcher n'éteint
  jamais la salle**. L'override est un état **serveur** (deux admins voient le même, un onglet
  fermé n'y change rien), **non persistant** au redémarrage.
- **[CHANGED]** `contracts/lighting.md` §10.3 — un override actif au retour du pont est réappliqué
  **à la place** de la scène de jeu : un seul chemin de code, « ce que l'éclairage doit montrer
  maintenant ».

⚠️ **Conséquence assumée, écrite au contrat** : un override tient **indéfiniment** jusqu'à relâche
explicite ou arrêt du serveur. Un « All OFF » oublié laisse la salle éteinte et **aucun événement
de jeu ne la rallumera**. C'est le corollaire direct du choix de la tenue ; il est compensé par
l'état visuel permanent et le badge de la page.

**Aucun BREAKING**, aucun code écrit à ce stade.

---

## [20260907b] — Éclairage : les commandes manuelles passent de `/anim` à `/admin` (#208)

> **Révision de périmètre**, même jour que l'entrée précédente. Correction utilisateur au GATE 2 :
> il n'a jamais été demandé que l'animateur pilote l'éclairage de la salle. Le travail est
> **conservé et déplacé**, pas jeté.

- **[CHANGED]** `contracts/lighting.md` §10.1 — les commandes manuelles quittent la tablette
  `/anim` pour l'écran d'administration **`/admin/ambiance`** (`AmbiancePage.jsx`, #207) et
  deviennent des **outils d'exploitation/diagnostic**, non une conduite de spectacle. Libellés
  arrêtés : **All ON**, **All OFF**, **Flash (bascule)** — ex-« Plein feu », « Noir », « Flash
  applaudissement ». La règle de priorité (écrasement par le prochain événement de jeu) est
  **inchangée** : le déplacement la renforce, l'écran n'étant normalement pas ouvert en séance.
- **[NEW]** `contracts/lighting.md` §10.1.1 — « Flash » est la **seule** commande à porter un état
  visuel, parce que c'est la seule qui décrit une activité en cours. Clignotement **porté par le
  pilote côté serveur** (jamais le navigateur), réutilisant la garde d'opération unique en vol de
  #207, annulé par : bascule OFF, tout événement de jeu, arrêt du serveur. `POST
  /api/lighting/test` reste le flash **ponctuel** de test et n'est pas remplacé.
- **[NEW]** `contracts/lighting.md` §10.1.2 — canal **HTTP REST** (`/api/lighting/*`), jamais
  WebSocket. **Annule** l'amendement de `contracts/websocket-actions.md` annoncé au plan initial :
  la question d'allowlist ne se posait que tant que la cible était `/anim`.
- **[CHANGED]** `contracts/lighting.md` §11 — « conduite de l'éclairage par l'animateur » inscrit
  explicitement **hors périmètre**, et l'association configurable effet ↔ événement (la « seconde
  phase » évoquée par l'utilisateur) renvoyée à **v10.1 (#210)**.

**Aucun BREAKING**, aucun code écrit à ce stade : la révision intervient avant le Batch 2.
Détail et instructions de correction des maquettes :
`_work/reports/planner-v10-scope-revision-20260907-104931.md`.

---

## [20260907] — Éclairage : conduite manuelle, arrêt, dégradation par équipe (#208, #213, v10.0.0)

> Reprise du milestone v10.0.0 après resynchronisation sur `main` (PROD v9.0.0). Tranche les trois
> questions que #208 laissait explicitement ouvertes — décisions utilisateur du 2026-09-07,
> `_work/handoff/gate1-decisions-v10-20260907.md`. Aucun code n'est encore écrit : contract-first.

- **[NEW]** `contracts/lighting.md` §10.1 — priorité conduite manuelle `/anim` ↔ scènes
  automatiques : la commande manuelle est **écrasée par le premier événement de jeu suivant**,
  sans aucun mécanisme de tenue. Interdit explicitement d'introduire un état « source de la
  dernière commande » : il n'aurait aucun lecteur.
- **[NEW]** `contracts/lighting.md` §10.3 — resynchronisation de l'éclairage au retour d'un pont
  redevenu joignable, sur l'état de jeu **courant** (jamais un état neutre ni la scène d'avant la
  coupure). Se réduit à déclencher un `NotifyState` : l'écrivain re-dérive déjà depuis l'état
  vivant (§4.1).
- **[NEW]** `contracts/lighting.md` §10.4 — extinction totale (ampoules Hue + LED buzzers) à
  l'arrêt du serveur, **obligatoirement avant `a.cancelCtx()`** et avec un contexte propre à
  échéance courte. Une extinction placée après serait annulée à l'instant de son émission —
  symptôme : code présent, tests verts, salle allumée.
- **[NEW]** `contracts/hue-bridge.md` §5.7 — les quatre règles de dégradation de l'éclairage par
  équipe deviennent **normatives** (moins d'ampoules que d'équipes · équipe sans ampoule · aucune
  affectation ⇒ retour au « toute la salle en `general` » · ampoule injoignable). Elles étaient
  jusqu'ici une liste de travail au §9.
- **[CHANGED]** `contracts/lighting.md` §10.2 — restitution d'état : **rien ne change** en fin de
  partie ni à la perte du pont (périmètre réduit sur décision utilisateur) ; **seul** l'arrêt du
  serveur déclenche une action.
- **[CHANGED]** `contracts/lighting.md` §10.5 — tout événement changeant ce que la salle montre
  doit notifier l'écrivain, **même s'il n'émet aucune LED**. Corrige le cas constaté de l'ENTRACTE
  programmée (#214), dont le drapeau est levé en fin de décompte alors que le seul site
  `NotifyState` de la séquence se déclenche à son lancement. **Portée du test d'exhaustivité §7
  explicitée** : il ne couvre que les sites porteurs de LED — c'est un filet à mailles connues,
  pas une preuve d'exhaustivité fonctionnelle.
- **[CHANGED]** `contracts/hue-bridge.md` §9 — réduit à des renvois vers §5.2 et §5.7, et rappelle
  le réemploi imposé de `teamColorPalette`/`teamColorToRGB`/`nearestPaletteColorByHue` : jamais une
  seconde palette, la salle et les buzzers montrent la même couleur pour la même équipe.

**Aucun BREAKING.** Le schéma `role`/`team` de la section `lighting` est additif et déjà publié par
#207 (`internal/config/config.go` porte les deux champs, `role` par défaut `"general"`). Aucune
configuration existante n'est invalidée, aucun endpoint n'est modifié.

---

## [20260906] — Correctifs retour QUALIF v9.0.0.4 : Lot A+1 (#216) et Lot C1/C2 (#217)

> Backend uniquement (Batch 1). Plan : `_work/reports/plan-v900-correctifs-qualif-20260906-104500.md`.
> **Traçabilité** : le Lot A+1 corrige une régression de **#216** (RAFALE multi-catégorie/
> difficulté) — pas de #217. Les Lots C1/C2 corrigent des défauts de **#217** (RAFALE en carte
> MEMOTION). Ne pas attribuer à #217 des défauts qu'il n'a pas introduits.

- **[NEW]** Lot A+1 — `GameState.RAFALE_TEAM_CATEGORY_COUNTERS map[string]map[string]int`
  (`contracts/rafale.md` §4), tally par équipe/catégorie des bonnes réponses d'une manche RAFALE
  **classique** (jamais alimenté par une carte MEMOTION #217 — hors périmètre). Alimente
  **[NEW]** `GameEvent.CATEGORY_BREAKDOWN` (`contracts/models.md`, `omitempty`) — répartition des
  points d'un gain RAFALE entre les catégories effectivement tirées, méthode du plus fort reste,
  somme toujours exactement égale à `POINTS`. Corrige le défaut « Inconnue » : les événements
  RAFALE écrivaient jusqu'ici une `QUESTION_CATEGORY` vide dans `history.json` (une manche RAFALE
  utilise `RAFALE_CATEGORIES`, un multi-select, jamais un `CATEGORY` singulier — #216).
- **[CHANGED]** Lot A+1 — `GET /palmares` (`contracts/http-endpoints.md`) : un événement portant
  `CATEGORY_BREAKDOWN` crédite chacune de ses catégories de sa propre part au lieu d'un crédit
  unique sur `QUESTION_CATEGORY` ; un événement sans `CATEGORY_BREAKDOWN` garde le comportement
  actuel exactement (non-régression).
- **[CHANGED]** Lot C1 — `RafaleTickPayload` (`RAFALE_TICK`, `contracts/rafale.md` §5.2) gagne
  `MOTION_CARD_ID` (`CardScope`, optionnel). Corrige le « chrono figé » d'une carte RAFALE : la
  version #217 initiale affirmait qu'aucune ambiguïté client n'existait sans cet identifiant — ce
  raisonnement était faux en pratique (le moteur décomptait correctement en interne, le client
  n'avait juste aucun moyen de router le tick vers sa carte). `Engine.OnRafaleQuestionTick` et
  `App.broadcastRafaleTick` remontent désormais le `cardID` (`""` pour la manche classique).
- **[FIXED]** Lot C2 — assertion `.(int)` fragile sur `MEMOTION_ACTIVE.STATE.RAFALE_QUESTION_TIME`
  (échoue silencieusement si la valeur a transité par un aller-retour JSON — devient `float64` —
  et traite alors à tort la question comme expirée). Nouveau lecteur tolérant `motionActiveInt`
  (int OU float64), appliqué également à `RAFALE_ASKED_COUNT`/`RAFALE_CORRECT_COUNT` (même classe
  de fragilité, corrigée en cohérence bien que non explicitement nommée par le lot — ces deux
  valeurs alimentent le barème `STARS_PRORATA` d'une carte, un bug identique y aurait
  silencieusement corrompu un score plutôt qu'un simple décompte).
- **[UNCHANGED]** Aucune autre section de `contracts/rafale.md`/`contracts/question-types.md`
  n'est touchée — cycle de vie carte (§14.1-§14.10), barème, réservoir partagé : tous inchangés.

---

## [20260905] — RAFALE nestable en carte MEMOTION (#217, feature, v9.0.0)

> Backend uniquement (Lot 4, Batch 4, dernier lot du milestone) — réouverture assumée de la
> décision « RAFALE jamais nestable » : une carte RAFALE est une mini-manche distincte, en mode
> SOLO forcé, comme QCM (#185) et MEMORY (#187) avant elle. Détail complet :
> `contracts/rafale.md` §14 "RAFALE en carte MEMOTION" — référence unique pour ce type imbriqué,
> comme pour la manche classique.

- **[NEW]** `QuestionTypeRafale.NestableInMotionCard` : `false` → `true`. `DefaultPointsRule:
  STARS_PRORATA`, même barème que MEMORY (217-Q4) — `Units`/`UnitsTotal` dérivés serveur
  (`RAFALE_CORRECT_COUNT`/`RAFALE_ASKED_COUNT`), tout `UNITS` client ignoré pour une carte
  `TYPE=RAFALE`, même garde que MEMORY (contract question-types.md §9.3).
- **[NEW]** Exemption `MediaSlots` pour `RAFALE` (deuxième exception nommée et testée après
  `MEMOTION`, `contracts/question-types.md` §7.6) — texte seul par conception, comme la manche
  classique.
- **[NEW]** `TypedContent.RAFALE_ROUND_TIME` (`omitempty`) — durée propre d'une carte, portée par
  `MotionCard` (déjà embarqué). Sans effet pour une manche classique portée par une `Question`.
- **[NEW]** État vivant d'une carte RAFALE dans `MEMOTION_ACTIVE.STATE`, scopé `CARD_ID` — jamais
  les 13 champs `GameState.RAFALE_*` globaux, qui restent réservés à la manche classique. Pas de
  pré-tirage `NEXT` (#202) en contexte carte — un tirage à la demande à chaque avancement.
- **[NEW]** `RAFALE_VALIDATE`/`RAFALE_INVALIDATE` gagnent `MOTION_CARD_ID` (`CardScope`,
  optionnel) — deuxième consommateur réel de ce mécanisme après `FLIP_MEMORY_CARD` (#187). Absent
  ⇒ manche classique, comportement inchangé.
- **[NEW]** `RafaleAnswerPayload.MOTION_CARD_ID` (optionnel) — la réponse attendue reste
  **admin+anim uniquement**, jamais dans `GameState`/`MEMOTION_ACTIVE.STATE` (piège documenté
  `contracts/question-types.md` §5.4, évité explicitement).
- **[CHANGED]** `internal/game/engine.go` — deux signatures généralisées (modification déclarée,
  `contracts/question-types.md` §10.2/`contracts/rafale.md` §14.7, comportement identique pour la
  manche classique) : `newRafaleDrawStateUnsafe(*Question)` → `(categories []string, difficulties
  []int)` ; `rafaleMaxQuestionsUnsafe(*Question) int` → `(raw int) int`. `motionCardPointsForOutcome`/
  `DoneMotionCard` gagnent un second `case` RAFALE à côté du `case` MEMORY existant.
- **[UNCHANGED]** Manche RAFALE classique (`contracts/rafale.md` §1-§13) : cycle, contrat de
  données, endpoints HTTP, tirage stratifié (#216) — tous inchangés. Réservoir/`rafale_used`
  **partagés** entre manche classique et carte de la même partie (217-Q5) — un seul magasin,
  jamais dupliqué.
- **[UNCHANGED]** Génération IA : `RAFALE` reste hors `GENERABLE_TYPES`/`generableQuestionTypes` —
  décision du 2026-08-28 non rouverte par ce lot.

## [20260904] — RAFALE multi-catégorie / multi-difficulté + barème par difficulté (#216, feature, v9.0.0) [BREAKING]

> Backend uniquement (Lot 1B, Batch 1) — le volet frontend (Lot 2 : `QuestionsPage.jsx`,
> `QuestionCard.jsx`, `RafalePoolAlert.jsx`, `GamePage.jsx`, `PlayerDisplay.jsx`/`AnimPage.jsx`)
> vient dans un lot séquentiel ultérieur, déblocage : Lot 1A (#215) + ce lot. Détail complet :
> `contracts/rafale.md` §3.3 (modèle de données), §7 (pioche, réécrit entièrement), §9
> (`GET /api/rafale/pool`). Réouverture assumée de la décision du 2026-08-29 (#107) — décision
> utilisateur explicite après retour terrain, voir `_work/reports/plan-v900-20260904-145156.md`
> §216-Q1.

- **[BREAKING]** Format persisté `question.json` (manche RAFALE) — `RAFALE_CATEGORIES ([]string)`
  réintroduit, `RAFALE_DIFFICULTIES ([]int)` ajouté (la difficulté n'avait jamais été multi),
  `RAFALE_POINTS_BY_DIFFICULTY (map[int]int)` ajouté (barème libre par difficulté, 216-Q7). Les
  champs mono `CATEGORY`/`RAFALE_DIFFICULTY` sont **conservés en lecture seule** (jamais migrés
  sur disque) — toute lecture passe par `Question.EffectiveRafaleCategories()`/
  `EffectiveRafaleDifficulties()` (précédent : `MotionCard.EffectiveType()`), qui convertissent
  automatiquement mono → liste à un élément (216-Q6). Une question RAFALE sauvegardée avant #216
  continue de fonctionner sans reconfiguration. C'est cette rupture de format qui justifie le
  passage à `X = 9` du milestone (le seul changement de données du cycle).
- **[BREAKING]** `Engine.rafalePoolUnsafe`/`CountRafalePool`/`DrawRafaleQuestion` — signature
  `(category string, difficulty int)` (égalité exacte) → `(categories []string, difficulties
  []int)` (appartenance ensembliste : `q.CATEGORY ∈ categories ∧ q.DIFFICULTY ∈ difficulties`).
  Toutes les 4 sites d'appel historiques du filtre (`startRafaleRoundUnsafe`,
  `prefetchRafaleNextUnsafe`, `refreshRafalePoolRemainingUnsafe`, `CountRafalePool`) routent
  désormais par le même prédicat partagé `rafaleQuestionMatchesFilter` — c'est exactement la
  classe de bug (un site oublié, une seconde implémentation divergente du filtre) qui avait
  causé la régression d'origine de #107.
- **[BREAKING]** `GET /api/rafale/pool?category=A&difficulty=2` (singulier) →
  `?categories=A,B&difficulties=1,2` (pluriel, virgule-séparé) — réutilise la convention déjà en
  place sur `GET /api/rafale/questions?categories=A,B` et le corps JSON de
  `POST /api/rafale/generate-questions` (#203) plutôt que d'en inventer une troisième. Réponse
  `{AVAILABLE, USED, TOTAL}` inchangée — union sur le produit cartésien demandé.
- **[NEW]** Tirage en cours de manche : remplace le tirage uniforme dans l'union par un **tirage
  stratifié par permutation aléatoire** du produit cartésien `catégories × difficultés`, rejouée
  (nouvelle permutation) une fois épuisée — ni pondéré indépendant, ni ordre fixe (216-Q9,
  décision utilisateur explicite). Un couple vide ou épuisé — au lancement **ou** en cours de
  manche, traitement **unifié** (216-Q5/Q8) — sort définitivement de la liste active ; le tirage
  se rééquilibre sur les couples restants ; **jamais de blocage** pour un seul couple vide (seule
  une union totalement vide bloque le START, §7.5). Tient compte de la question déjà pré-tirée
  (#202, `prefetchRafaleNextUnsafe` partage le même état de tirage que le tirage courant) — sans
  quoi l'équilibrage aurait été décalé d'un cran en permanence.
- **[NEW]** `RafaleCurrent.Points` (`GameState.RAFALE_CURRENT_QUESTION.POINTS`) — valeur en points
  résolue pour la question EN COURS (`RAFALE_POINTS_BY_DIFFICULTY[difficulty]`, repli sur le
  `POINTS` générique de la manche), diffusée à **tous** les clients (TV, animateur, admin) pour
  affichage (216-Q7d). Nécessaire parce que TV/anim ne reçoivent jamais `GAME.QUESTIONS` (diffusé
  admin uniquement, `broadcastQuestions`) et ne peuvent donc pas résoudre eux-mêmes le barème de
  la manche depuis sa configuration complète.
- **[CHANGED]** `question_types.go` — `OwnedFields` de `QuestionTypeRafale` gagne
  `RAFALE_CATEGORIES`, `RAFALE_DIFFICULTIES`, `RAFALE_POINTS_BY_DIFFICULTY`.
- **[CHANGED]** `engine.go` `participantsConform` (RAFALE) — la garde CATEGORY/DIFFICULTY (bugfixes
  2026-08-30/31) lit désormais les listes effectives (`EffectiveRafaleCategories()`/
  `EffectiveRafaleDifficulties()`, non vides, chaque difficulté 1..3) au lieu des champs mono bruts.
- **[NON RETENU, périmètre]** La formule de suggestion de fin de manche (§6.2,
  `points_suggérés = compteur_retenu × POINTS`) n'est **pas** révisée par ce lot — elle reste un
  multiplicateur unique sur tout le compteur de la manche, même si les questions posées ont pu
  appartenir à des difficultés différentes. Non demandé par les critères d'acceptation #216 —
  signalé explicitement plutôt qu'assumé silencieusement, à trancher séparément si besoin.
- **[UNCHANGED]** `RafaleQuestion` (élément du réservoir, §3.1) reste **mono** par question
  (`CATEGORY`, `DIFFICULTY` scalaires) — seul le FILTRE de manche redevient multi, pas le
  réservoir lui-même. `POST/GET/DELETE /api/rafale/questions*` (édition du réservoir) inchangés.

## [20260904] — Démarrage bloquant et observable sur port occupé (#220, bugfix, v9.0.0)

> Aucun endpoint HTTP ni action WebSocket modifié — changement de sémantique **interne** de
> `HTTPServer.Start()` uniquement. Consigné ici parce qu'il inverse la polarité d'un contrat de
> test existant (`http_port_retry_test.go`), pas parce qu'une interface publique du serveur
> change.

- **[CHANGED]** `HTTPServer.Start()` → `HTTPServer.Start(ctx context.Context) error` — devient
  **synchrone et bloquant** jusqu'à ce que le port soit effectivement lié, au lieu de renvoyer
  `nil` immédiatement pendant qu'une boucle de retry tournait silencieusement en arrière-plan.
  `ctx` permet d'interrompre l'attente (Ctrl+C) sans laisser de goroutine résiduelle. Avant ce
  correctif, un port occupé au démarrage laissait le serveur logger « started successfully » et
  ouvrir le navigateur sur une URL qui n'écoutait pas encore. `isPortInUse` (interne) passe d'une
  comparaison de chaînes anglaise à `errors.Is(err, syscall.EADDRINUSE)` (+ l'équivalent Windows
  `WSAEADDRINUSE`) ; `EACCES`/`ERROR_ACCESS_DENIED` est désormais traité comme un cas séparé, non
  fatal, à cadence lente (30 s) plutôt que classé comme « port occupé ». Aucun `os.Exit` n'est
  jamais déclenché sur une erreur de bind, quelle qu'elle soit. Non-régression conservée :
  l'auto-update (relance du binaire pendant que l'ancien process tient le port) continue de
  fonctionner, désormais de façon observable dans `/ws/logs`.
- **[CHANGED]** L'annonce UDP `BUZZ_SERVER` (heartbeat de `BroadcasterManager`) et la publication
  mDNS ne démarrent plus qu'**après** un bind HTTP réussi — auparavant l'annonce partait avant même
  la première tentative de bind HTTP, pointant les buzzers vers un port potentiellement mort
  pendant toute la durée de l'attente.
- **[CHANGED]** `internal/server/dns.go` : le serveur DNS (captive portal) honore désormais
  `DNSServer.port` au lieu d'un `":53"` en dur (le champ était silencieusement ignoré). Un échec de
  bind DNS reste non fatal pour le démarrage HTTP, mais passe de `log.Printf` (stdout uniquement) à
  `LogWarn` — visible dans `/ws/logs` et le tampon d'historique.
## [20260904] — Éclairage : indicateur tri-couleur du menu (#207, amendement)

> Amendement `contracts/hue-bridge.md` §7.1. Décisions utilisateur du 2026-09-04, après validation
> de la maquette `docs/mockups/lighting-hue-config-207.html` (révision 3).

- **[CHANGED]** `GET /api/lighting/status` — **correspondance normative** de ses quatre états vers
  l'ampoule du menu abeille, par la **forme** d'abord et la couleur ensuite : `ok` → ampoule pleine
  avec rayons, verte · `unreachable` et `refused` → ampoule en contour + pastille d'alerte, orange ·
  `disabled` → ampoule en contour nu, grise. **Trois glyphes distincts, pas une même forme
  recolorée** : la distinction reste lisible en niveaux de gris et pour un daltonien, là où trois
  teintes sur une forme unique auraient été indiscernables à 15 pixels. Les deux états orange
  partagent glyphe et couleur parce que la conduite à tenir est la même (ouvrir la page) ; la
  distinction reste entière dans l'API et sur la page, où elle commande deux gestes opposés.
  Rafraîchissement : au montage puis **toutes les 30 s**, et après tout enregistrement — l'endpoint
  ne fait aucune I/O, il lit un état en mémoire. Rétrocompatible : aucun champ ajouté ni retiré.
- **[CHANGED]** *(interface, hors API)* La case « Configuration Ambiance » de `BackupPage.jsx`
  (#152) devient **« Réglages de jeu »**. **Libellé visible seul** : la clé de l'option, le
  paramètre `ambiance=true` et le format des archives sont inchangés, aucune archive existante
  n'est invalidée. Motivé par la promotion d'« Ambiance » au premier niveau du menu, qui rendait
  l'ancien libellé trompeur — il désigne le délai par défaut et l'effet néon, pas l'éclairage.

---

## [20260903] — Pilote Philips Hue Bridge : la voie BLE est abandonnée (#206/#207/#213, v10.0.0)

> Nouveau contrat `contracts/hue-bridge.md`, qui **étend** `contracts/lighting.md` sans le
> modifier — c'est précisément ce pour quoi l'abstraction `lighting.Driver` avait été conçue :
> le matériel derrière est interchangeable. #205 reste livré et intact.
> Base : spike exécuté sur un vrai Hue Bridge v2 (`_work/reports/dev-backend-hue-bridge-spike-20260903-195500.md`).

- **[REMOVED]** Voie **BLE directe** — abandonnée. Le spike #204 a établi, après ~15 tests réels,
  un défaut systémique entre la pile Bluetooth de Windows 11 et les ampoules Hue, indépendant du
  code du projet. Les détails BLE (service GATT `932c32bd-…`, bonding, appairage hors bande via
  `bluetoothctl` / Paramètres Windows) sont **caducs** et retirés des issues #206/#207/#213.
- **[NEW]** `contracts/hue-bridge.md` — pilote Hue Bridge sur l'**API v1 locale**
  (`PUT /api/<clé>/lights/<id>/state`). La v2 (`/clip/v2`) est écartée : elle impose HTTPS avec un
  certificat dont le CN est l'identifiant du bridge, signé par une racine Signify, pour un gain nul
  sur notre usage. Dépréciation de la v1 assumée, **mitigée par l'abstraction** : une migration v2
  serait un pilote de remplacement, pas une refonte.
- **[NEW]** **Décision : ampoules individuelles, pas groupes/zones Hue.** Quatre raisons : le
  budget de débit est 10× plus favorable (~10 commandes/s sur `/lights` contre ~1/s sur `/groups`,
  un groupe passant par une diffusion Zigbee plus coûteuse) ; **#213 annule l'avantage du groupe**
  puisqu'un groupe impose un état unique à tous ses membres alors que colorer par équipe demande
  des couleurs différentes ; aucune dépendance à des zones créées à la main dans l'application Hue,
  qui peuvent dériver ; et c'est ce que le spike a validé à 100 %. Compensation de la perte de
  simultanéité : n'écrire que les ampoules dont l'état change, et **mesurer** l'étalement réel.
- **[NEW]** Identité du matériel : le bridge est mémorisé par **`bridge_id` autant que par `ip`**
  (une IP DHCP renouvelée ne doit pas casser l'installation), et les ampoules sont référencées par
  **nom, jamais par id** — les ids Hue sont réattribués après suppression d'une ampoule. 0 ou > 1
  correspondance ⇒ refus, jamais de choix arbitraire. Garde-fou `guardRequest` du spike repris,
  liste blanche élargie au strict nécessaire.
- **[NEW]** Section `lighting` de **`config.json`** — schéma **figé en entier dès #207**, `role:
  "team"` compris, que #213 se contentera d'activer : casser ce schéma en #213 imposerait une
  migration sur une section livrée quelques jours plus tôt. Clé API traitée comme les clés IA
  (masquage `maskedConfigJSON`, `clear_api_key`, `api_key_configured` dérivé, surcharge
  `BUZZCONTROL_HUE_API_KEY` sans écriture disque, jamais dans les logs). **Vérifié** :
  `config.json` vit à la racine du serveur, hors du `dataDir` archivé par `handleFSBackup` — la clé
  ne peut pas fuir par une sauvegarde.
- **[NEW]** `POST /api/lighting/discover`, `POST /api/lighting/register`,
  `GET /api/lighting/lights`, `POST /api/lighting/test`, `GET /api/lighting/status`. Taxonomie à
  **trois** issues `ok` / `refused` / `unreachable` (modèle `contracts/ai-key-validation.md` §3) —
  les fondre en une « erreur » serait une régression de diagnostic : réappairer n'est pas
  rebrancher. `link_button_not_pressed` est un **cas nominal**, pas une panne.
- **Aucun changement BREAKING.** `contracts/lighting.md` est inchangé. Module optionnel : sans
  bridge configuré, aucune goroutine, aucun appel réseau, aucune ligne de log.

## [20260902] — Éclairage d'ambiance : événements, pilote abstrait, écrivain (#205, feature, v10.0.0)

> Nouveau contrat `contracts/lighting.md`. Première brique du milestone v10.0.0 (éclairage de la
> salle synchronisé sur les événements de jeu). **Entièrement interne au serveur** : aucun
> endpoint HTTP, aucune action WebSocket, aucun changement de `GameState`. Le schéma de
> configuration et les endpoints viendront avec #207.

- **[CHANGED — dev-backend, 2026-09-02]** `lighting.md` §6.2/§6.3 : `PhaseStarted` avec équipe
  active dérive `KindTeamTurn` (et non `KindRunning` + équipe — la scène TEAM_TURN n'avait aucune
  ligne de dérivation) ; `PhaseNewGame`/`PhaseEnroll` → `KindIdle` ; le buzzeur en PAUSED et les
  équipes correctes au REVEAL sont dérivés de l'état moteur (`Bumper.Time`, `AnswerColor`) via la
  nouvelle méthode `Engine.GetTeamsAndBumpersSnapshot()`, jamais de `App.bumperBuzzState`
  (goroutine de dispatch uniquement). Détail et motifs dans `lighting.md` §6.3.

- **[NEW]** `internal/lighting` — vocabulaire d'événements d'ambiance (`EventKind` : `IDLE`,
  `READY`, `RUNNING`, `BUZZ`, `PAUSE_ALL`, `REVEAL`, `TEAM_TURN`, `ENTRACTE`, `SCORE`) et
  `Event{Kind, Teams []string}`. `Teams` porte des **noms d'équipe**, pas des identifiants :
  `game.Team` n'a pas de champ `ID`, une équipe est désignée par son `Name` partout dans le
  projet. C'est un slice parce que le REVEAL en QCM concerne plusieurs équipes à la fois. Champ
  requis par #213 (éclairage différencié par équipe) — le faire circuler dès #205 évite de
  rouvrir ce contrat.
- **[NEW]** `lighting.Driver` — `Apply(ctx, State) error` + `Close() error`. `State` porte des
  zones `{Zone, Color [3]int, Intensity int}`, **au format et à l'échelle exacts de
  `protocol.LEDSetPayload`** (RGB 0-255, intensité 0-255) : c'est ce qui garantit que la salle et
  les buzzers affichent la **même** couleur pour la **même** équipe. La conversion vers le format
  du matériel appartient au pilote (#206). Garantie du contrat : `Apply` n'est appelé que depuis
  une goroutine unique, un pilote n'a donc pas à être sûr en accès concurrent.
- **[NEW]** Écrivain asynchrone — **ne met jamais un état en mémoire tampon**, il retient qu'un
  rafraîchissement est dû et re-dérive depuis le `GameState` vivant. Invariant repris tel quel de
  `BroadcastCoalescer` (`cmd/server/broadcast_coalescer.go`) : une émission différée est toujours
  redondante avec l'état qui existait quand elle a été programmée, jamais périmée. C'est ce qui
  rend « dernier état gagnant » correct **par construction**, et non par discipline. Exception
  unique : `SCORE`, qui n'est pas dérivable d'un état (une attribution de points est un instant),
  traité en **registre à une place avec échéance de 4800 ms** — alignée sur le
  `time.AfterFunc(4800ms)` qui restaure les LED en fin de `sendLEDSetComet` (`main.go:4619`), pour
  que salle et buzzers reviennent à la normale au même instant.
- **[NEW]** Recensement normatif de **21 sites émetteurs** dans `cmd/server/main.go`, plus
  4 fonctions annotées « pas d'ambiance » avec motif (`resendLEDOnReconnect`, la restauration de
  fin de COMET, et les deux fonctions mortes `broadcastLEDSet` / `sendLEDSetToTeam` de l'audit
  #132). **L'ambiance se branche exclusivement sur la couche événement** — jamais sur la couche
  de rendu : `sendLEDSet` (`main.go:3861`) est un goulot **par buzzer**, un REVEAL s'y traduit en
  N appels.
- **[NEW]** Test d'exhaustivité par analyse syntaxique `go/ast` (stdlib, aucune dépendance
  ajoutée), indexé sur les paires **(fonction englobante, fonction LED appelée)** et non sur des
  numéros de ligne — un test indexé sur les lignes serait désarmé en trois jours.
- **Aucun changement BREAKING.** Le comportement par défaut est strictement inchangé : sans
  éclairage configuré, aucune goroutine n'est lancée, aucun appel matériel n'est fait, aucune
  ligne de log n'est écrite.

## [20260901] — RAFALE : génération IA du réservoir de questions (#203, feature, v8.1.0)

> Nouveau contrat `contracts/rafale-ai-generation.md`. Maquette
> `docs/mockups/rafale-ai-generation-203.html`. RAFALE était le seul type de question sans
> génération IA, ayant été introduit après la fonctionnalité de génération (#137 et suivants).
> **Révisé au GATE 2 du 2026-09-01** (retours utilisateur) : paliers de `count`, catégories
> annotées, coquille de modale partagée, suppression de l'état « fraîchement ajouté ».

- **[NEW]** `POST /api/rafale/generate-questions` — génération IA du réservoir RAFALE. Asynchrone
  (`202 {status, job_id, batches_total}`), même forme de réponse que `/api/generate-questions`.
  Corps : `{theme, populations[], language, instructions?, categories[], difficulties[] (entiers
  1..3), count}`. `count` n'accepte que les **paliers** `{10, 20, 50, 100, 200}` filtrés par
  `ai.max_questions` — on remplit un réservoir par lots, pas à la question près ; une énumération
  fermée supprime la classe des saisies aberrantes et se manipule au doigt sur tablette. La liste
  est une **constante partagée Go ↔ JS** (un palier proposé par l'UI et refusé par le serveur
  serait un `400` incompréhensible). Erreurs `400 invalid_request`, `405`, `409 no_api_key`,
  `409 generation_in_progress`, `409 rafale_round_in_progress` (nouveau code).
- **[NEW]** `Engine.AppendRafaleQuestions([]RafaleQuestion)` — écriture par lot : IDs `r-NNN`
  alloués sous un verrou unique, **une seule** `SaveRafale()` pour tout le lot. `SaveRafale()`
  prenant `RLock`, elle ne peut pas être appelée en tenant le verrou d'écriture — d'où
  `Lock → insérer → Unlock → Save`. `UpsertRafaleQuestion` (éditeur manuel) reste inchangée.
- **[CHANGED]** `AI_GENERATION_PROGRESS` (WS, serveur → `/ws/admin`) — ajout d'un champ `TARGET`
  (`"QUIZ"` | `"RAFALE"`). **Additif et rétrocompatible** : absent ⇒ `"QUIZ"`, tous les champs
  existants et leurs destinataires inchangés. Nécessaire à la correction du frontend : la
  progression est un singleton global et **deux** modales l'écoutent désormais — sans ce champ, un
  job RAFALE ferait basculer la modale de la page Questions en « génération en cours ».
- **[BREAKING, mineur]** `POST /api/rafale/questions` (éditeur manuel du réservoir) — `400` si
  `QUESTION` > **100 runes** ou `ANSWER` > **40 runes** après trim. Sans cela, la contrainte de
  brièveté serait contournable en trois clics dans l'éditeur et le réservoir contiendrait deux
  qualités de questions selon leur origine : le plafond est une propriété **du réservoir**, pas de
  la génération. **Aucune donnée existante n'est supprimée ni tronquée** — une question déjà en
  base qui dépasse reste jouable et lisible, elle ne peut simplement plus être ré-enregistrée
  telle quelle.
- **[DÉCIDÉ, GATE 2]** **Catégories choisies librement, jamais déduites du réservoir.** L'UI
  propose **toutes** les catégories connues, pas seulement celles déjà représentées : restreindre
  à l'existant créerait un **blocage d'amorçage** — une catégorie neuve resterait inatteignable
  par l'IA tant qu'une première question n'y aurait pas été saisie à la main, exactement le
  travail que la feature existe pour éviter. L'existant est en revanche **affiché** : chaque
  catégorie est annotée du nombre déjà présent pour les difficultés sélectionnées, et la
  répartition est montrée en `existant → après`. La vraie question de l'admin est « où sont mes
  trous ? » — le filtre de pioche étant `CATEGORY ∩ DIFFICULTY ∩ ¬used`, un total général
  confortable peut masquer une cellule vide qui rend une manche injouable. Comptes calculés
  **côté client** depuis la liste déjà chargée par `RafalePage` — **aucun endpoint nouveau**.
- **[DÉCIDÉ, GATE 2]** **Coquille de modale extraite et partagée** (contrat §6bis) : enveloppe,
  machine à états, cycle de vie du job, les 6 corps d'état, pied par état et filtrage sur `TARGET`
  sont sortis de `AIGenerateModal` et réutilisés par les deux modales ; chacune ne porte plus que
  son formulaire et son payload. Sûr parce que les 6 corps d'état sont **déjà** génériques et que
  leur seul paramètre spécifique (`breakdown`) est **déjà** rendu sous condition. 🔴 Critère
  d'acceptation : **props publiques de `AIGenerateModal` inchangées** et ses 4 fichiers de test
  passant **sans modification** — même discipline que l'extraction du seam backend.
- **[NON RETENU, GATE 2]** état « fraîchement ajouté » (marquage des questions générées dans la
  liste, mémorisation d'un instantané avant lancement, ventilation par catégorie sur l'écran
  « terminé ») — sa seule utilité aurait été de raisonner sur un ajout survenant **pendant une
  manche**, cas déjà exclu par `409 rafale_round_in_progress`. Sans ce cas, la distinction ne
  change rien pour l'animateur, la pioche ni l'éditeur. La dérivation du delta
  (`startingQuestionIdsRef` du chemin Quiz) n'est donc **pas** reproduite : l'écran de fin affiche
  trois compteurs déjà disponibles.
- **[NON RETENU]** `RAFALE` comme 6ᵉ clé de `distribution` dans `generableQuestionTypes` /
  `GENERABLE_TYPES` (piste évoquée par l'issue, sur le précédent `MEMOTION_PLUS` de #196) —
  quatre incompatibilités, détaillées en §1.1 du contrat : (1) `RAFALE` est **déjà** un
  `QuestionType` réel dont le `question.json` est une *configuration de manche* sans énoncé, donc
  sans normalisation possible vers la destination voulue, contrairement à `MEMOTION_PLUS` qui se
  normalise vers un type écrit au même endroit ; (2) une seule génération écrirait dans **deux
  magasins** (`question.json` et `reservoir.json`) ; (3) le formulaire diverge sur ses deux axes
  (difficultés 4 libellés vs 3 étoiles, volume durée vs compte), imposant des branches
  `type === 'RAFALE'` dans un rendu aujourd'hui entièrement générique ; (4) chaque branche `anyOf`
  supplémentaire pèse sur `groqMaxTokensBudget = 8000` — exactement ce qui a produit le faux
  « rate limit » 413 de #196. **Le chemin Quiz est strictement inchangé** :
  `generableQuestionTypes` conserve ses 6 entrées, `buildQuestionSchema` ses 6 branches,
  `GENERABLE_TYPES` son filtre `t.key !== 'RAFALE'`.
- **[NON RETENU]** troncature serveur des textes trop longs (formulation de l'issue : « validée/
  **tronquée** côté serveur ») — retenu à la place : **rejet**, compté dans `SKIPPED_COUNT`.
  Tronquer un énoncé produit une question sans fin ; tronquer une **réponse** produit une réponse
  **fausse**, que l'animateur validerait de bonne foi contre la bonne réponse d'un joueur — un
  faux négatif de scoring indétectable en relecture. La défense en profondeur demandée par l'issue
  est bien assurée : consigne au prompt (cible 80/25) **et** plafond serveur (100/40).
- **[NON RETENU]** nouveau broadcast WebSocket du réservoir — `RafalePage` refetch déjà
  `GET /api/rafale/questions` après chacune de ses 5 mutations ; la modale déclenche le même
  refetch à chaque progression. Créer une action WS + un sérialiseur + une liste de destinataires
  à filtrer pour un usage strictement admin ouvrirait précisément la classe de surface qui a
  produit les fuites `/tv` de RAFALE (rafale.md §2.3).
- **[NON RETENU]** conversion des difficultés `Facile`/`Moyen`/`Difficile`/`Expert` → 1..3 —
  lossy (4 valeurs vers 3) et invisible pour l'admin. L'API RAFALE expose l'échelle **native** du
  réservoir (entiers 1..3), identique à celle de l'éditeur manuel.
- **[NON RETENU]** champ `objectives` et lecture seule du thème/publics depuis `GameState` (motif
  de la modale Quiz, `ai-generation.md` §3bis) — le réservoir est **global** et survit à toutes les
  parties ; lier son contenu au contexte d'une partie éphémère n'a pas de sens. Ces champs sont
  saisis dans la modale RAFALE.
- **Aucun changement** sur : le modèle `RafaleQuestion`, le format de `reservoir.json`,
  `rafale_used.json`, le moteur RAFALE, la pioche, le pré-tirage (#202), l'affichage `/tv` et
  `/anim`, le choix de provider et la gestion des clés API.

---

## [20260901] — RAFALE : aperçu de la question suivante sur /anim (#202, feature)

> Demande utilisateur après validation de #201 sur QUALIF 8.0.0.20 : sur `/anim`, agrandir
> l'énoncé de la question courante et afficher la **question suivante** en bas de l'encart, pour
> que l'animateur puisse s'y préparer. Contrat `contracts/rafale.md` §13 (nouveau).

- **[CHANGED]** `RAFALE_ANSWER` (WS, serveur → `admin`+`anim`) — ajout d'un champ `NEXT`
  (`{ID, QUESTION, CATEGORY, DIFFICULTY}`, ou `null`) portant la question **suivante**, sans sa
  réponse. **Additif et rétrocompatible** : `ID`/`ANSWER` inchangés, destinataires inchangés.
  Aucune nouvelle action WebSocket n'est créée — `RAFALE_ANSWER` est déjà le canal privilégié
  `admin`+`anim`, déjà émis à l'instant exact où une question devient courante, et sa garde
  anti-obsolescence côté client (`ID === RAFALE_CURRENT_QUESTION.ID`) couvre gratuitement le
  nouveau champ. Voir rafale.md §13.3.
- **[NON RETENU]** champ `GameState` `RAFALE_NEXT_QUESTION` (piste évoquée dans l'issue #202) —
  `SerializeForWebClient` sert le même payload à `/tv` et `/anim` : tout champ `GameState`
  atteindrait la TV, donc la salle. Connaître l'énoncé suivant est un avantage compétitif
  matériel à ~3 s par question — même famille que `ardoise_leak_128`. La question suivante est
  donc restreinte à `admin`+`anim` **comme la réponse**. Voir rafale.md §13.2.
- **[NON RETENU]** aperçu jetable non consommant (option (b) de l'issue) — le tirage étant
  aléatoire uniforme (§7), la question prévisualisée ne serait pas celle réellement posée. Retenu
  à la place : **pré-tirage réel** (`Engine.rafaleNext`, champ privé), consommé tel quel au tick
  suivant. Voir rafale.md §13.1/§13.4.
- **[CHANGED]** `RAFALE_POOL_REMAINING` (`GameState`) — **sémantique préservée explicitement** :
  le compteur inclut désormais la question « sur le pont » (`len(pool) + 1` quand un pré-tirage
  est détenu), pour rester numériquement identique à aujourd'hui à position de manche égale.
  Aucune valeur attendue de test existant ne change.
- **Aucun changement BREAKING.** `RAFALE_EXHAUSTED`, `RAFALE_CURRENT_QUESTION`, `RAFALE_TICK`,
  les 4 modes, le plafond `RAFALE_MAX_QUESTIONS` et les endpoints HTTP RAFALE sont inchangés.
- **Nouvelle obligation moteur** : toute fin de manche libère le pré-tirage non posé
  (`delete(rafaleUsed, id)` + persistance). Sans elle, chaque manche brûlerait une question jamais
  posée — érosion silencieuse du réservoir. rafale.md §13.4, non-régression §13.8.

---

## [20260903] — RAFALE : sélection d'équipes périmée survivant à une manche terminée (#199, bugfix, 3e cycle)

> Retour utilisateur, 3e cycle du même symptôme (« START possible sans équipe ») : l'utilisateur a
> rouvert ET re-sauvegardé sa question RAFALE de test (invalidant l'hypothèse du rapport
> dev-backend précédent, `_work/reports/dev-backend-20260830-190737.md` — `RAFALE_MODE` périmé),
> symptôme toujours présent.

- **[CONFIRMÉ, reproduit directement] Cause racine** : `Engine.Ready()` ne réinitialisait
  `RAFALE_PARTICIPATING_TEAMS`/`RAFALE_CURRENT_TEAM`/`RAFALE_CURRENT_TEAM_COLOR` que sur
  `isNewQuestion` (ID de question différent) — jamais sur le rechargement de la **même** question
  RAFALE pour une nouvelle manche, alors que ce pattern (une question de config rejouée
  plusieurs fois par partie) est le fonctionnement NORMAL de RAFALE. `Stop()` ne touche pas non
  plus ces champs (par conception). La sélection d'équipes d'une manche déjà terminée restait donc
  active en mémoire côté serveur et satisfaisait silencieusement `participantsConform` à la manche
  suivante, sans que rien n'ait été resélectionné — alors que l'UI affichait « aucune équipe »
  (état local frontend, déconnecté du `GameState` réel).
  - Reproduit et confirmé par `TestReady_RafaleReplay_ResetsStaleParticipatingTeams`
    (internal/game) : lancer une manche multi AVEC équipes → la terminer (STOP) → recharger la
    MÊME question SANS resélectionner → `RAFALE_PARTICIPATING_TEAMS` non vide, `START` accepté
    **avant** ce correctif.
  - Reproduit aussi via le VRAI dispatch WS en tant que `ClientTypeAnim`
    (`TestRafaleReplay_AnimDispatch_StaleTeamsFromPreviousManche_StartRefused`, cmd/server) — le
    scénario exact demandé par le CDP.
  - Correctif : `Ready()` réinitialise désormais ces trois champs aussi quand
    `RAFALE_SUBPHASE != ""` au moment de l'appel (une manche a déjà été jouée sur cette question),
    en plus de `isNewQuestion`. Comportement inchangé pour le cas « re-`Ready()` avant tout
    démarrage » (la sélection continue de survivre — c'était l'intention d'origine du garde-fou
    `isNewQuestion`, non touchée par ce correctif).
- Contrat §3.4 mis à jour avec le détail de la cause et du correctif.
- **Dette identifiée, non traitée dans ce cycle** (hors scope, urgence) : `MEMORY_PARTICIPATING_TEAMS`/
  `MOTION_PARTICIPATING_TEAMS` partagent la même structure `isNewQuestion`-only dans `Ready()` —
  la même classe de bug pourrait théoriquement affecter MEMORY/MEMOTION si une question y est
  rejouée avec le même ID au sein d'une partie (moins probable en pratique : ces types sont
  normalement joués une fois chacun, contrairement à RAFALE conçu pour la rejouabilité). À vérifier
  si un scénario de rejeu MEMORY/MEMOTION est un jour rapporté.

---

## [20260902] — RAFALE : garde START sans équipe sélectionnée en mode multi (#199, feature)

> Milestone v8.0.0 · Retour utilisateur QUALIF 8.0.0.13 : « je ne dois pas pouvoir faire START si
> aucune équipe n'est sélectionnée » en mode multi-équipes (`CHACUN_SON_TOUR`/`TANT_QUE_JE_GAGNE`/
> `MAILLON_FAIBLE`).

- **[NEW]** `participantsConform` (engine.go, §3.3) gagne un troisième cas RAFALE : en mode multi
  (`RAFALE_MODE != SOLO`, même défaut vide⇒SOLO qu'`advanceRafaleUnsafe`), `PREPARE→READY` exige
  désormais `len(RAFALE_PARTICIPATING_TEAMS) >= 1`. `SOLO` reste exempté. Défense en profondeur —
  même mécanisme que les gardes `CATEGORY`/`RAFALE_DIFFICULTY` des cycles précédents, mais ici en
  réponse à une demande fonctionnelle directe, pas un bugfix de mort silencieuse.
- Aucun changement de code dans `SetRafaleParticipatingTeams` : elle appelait déjà
  `reevaluatePrepareReadyUnsafe()` par anticipation d'un futur changement de contrat exactement de
  cette nature — vider la sélection d'équipes en mode multi pendant READY fait donc automatiquement
  redescendre en PREPARE.
- Contrat §3.4 mis à jour avec le détail de la garde.
- UI de blocage correspondante côté `/anim` : à la charge de dev-frontend (même pattern que
  catégorie/difficulté).

---

## [20260901] — RAFALE : reset manuel du flag « déjà utilisée », individuel + global (#197, feature)

> Milestone v8.0.0 · Retour utilisateur après test manuel du binaire QUALIF 8.0.0.12 : le flag
> « déjà utilisée » (`data/config/rafale_used.json`, §3.2) n'avait qu'un seul point de remise à
> zéro (`NEW_GAME`, automatique) — besoin de pouvoir remettre une question précise (ou tout le
> pool) en disponible manuellement, sans passer par un `NEW_GAME` complet ni par la
> réinitialisation destructive `/reset-select?rafale=true` (§10, qui supprime aussi le réservoir).

- **[NEW]** `POST /api/rafale/questions/{id}/reset` — remet une seule question à disponible
  (retire son ID du flag). 404 si l'ID n'existe pas dans le réservoir (même contrat d'erreur que
  `DELETE /api/rafale/questions/{id}`). No-op silencieux si elle n'était pas marquée utilisée.
- **[NEW]** `POST /api/rafale/questions/reset-all` — remet tout le pool à disponible (vide le
  flag entièrement). Le réservoir (les questions elles-mêmes) n'est **jamais** touché par ces deux
  endpoints — à ne pas confondre avec la réinitialisation sélective existante (§10), qui purge le
  réservoir **et** le flag.
- **[ENGINE]** Nouvelle méthode `Engine.MarkRafaleQuestionAvailable(id string) error` (persistance
  synchrone, même patron que `DeleteRafaleQuestion`). `Engine.ClearRafaleUsed()` existait déjà
  (utilisée jusqu'ici uniquement par `NEW_GAME` et par la réinitialisation sélective destructive)
  — réutilisée telle quelle pour le nouvel endpoint global, aucune modification de son
  comportement.
- Contrat §9 mis à jour avec les deux nouveaux endpoints.

---

## [20260831] — RAFALE : RAFALE_DIFFICULTY jamais persisté par l'éditeur (#107, bugfix, 2e cycle)

> Milestone v8.0.0 · Retour QUALIF sur le binaire 8.0.0.10 : symptôme **identique, mot pour mot**
> à celui du [20260830] ci-dessous — "après le décompte, aucun compteur ne se lance, aucune
> question ne s'affiche" — alors que la question RAFALE utilisée avait déjà une `CATEGORY` **et**
> une `DIFFICULTY` valides depuis plusieurs cycles (pool affiché "3 disponibles" avant même le fix
> du 2026-08-30). Le diagnostic du 2026-08-30 (CATEGORY vide) a donc été explicitement écarté
> comme explication de CETTE récidive, et une reproduction sceptique du cas normal (catégorie +
> difficulté valides, pool non vide) a été menée avant toute conclusion.

- **[CONFIRMÉ] Cause racine différente de celle du 2026-08-30, même symptôme externe, même
  mécanisme de mort interne** — `handleUploadQuestion` (`internal/server/http.go`, `POST
  /questions`) n'avait **aucun** bloc de lecture pour `RAFALE_DIFFICULTY`/`RAFALE_MODE`/
  `RAFALE_QUESTION_TIME`/`RAFALE_MAX_QUESTIONS`, contrairement à QCM/MEMORY/MEMOTION/ARDOISE qui
  ont chacun le leur. Vérifié par inspection (grep : zéro occurrence de `RAFALE_` dans le
  handler d'upload avant ce correctif, alors que `QuestionsPage.jsx` envoie bien ces 4 champs
  depuis la livraison de #107) — **pas une hypothèse**. Conséquence : toute question RAFALE
  enregistrée via l'éditeur standard perdait silencieusement sa difficulté (persistée à `0`,
  invalide — l'échelle contractuelle est 1..3). `startRafaleRoundUnsafe` retombe alors sur le même
  filet de sécurité que le 2026-08-30 (pool vide pour `DIFFICULTY=0` → `Stop()` dans le même tick
  que `actualStart()`), d'où un symptôme externe identique pour une cause interne distincte.
  - Correctif 1 : ajout du bloc `RAFALE` manquant dans `handleUploadQuestion` (les 4 champs,
    avec les mêmes validations que documentées côté modèle : `DIFFICULTY` borné 1..3,
    `MAX_QUESTIONS` plafonné à 100 — contrat §7.2).
  - Correctif 2 (défense en profondeur) : `participantsConform` — déjà étendu le 2026-08-30 pour
    `CATEGORY != ""` — gagne aussi `1 <= RAFALE_DIFFICULTY <= 3`. Objectif : qu'un futur oubli de
    persistance similaire, sur n'importe quel champ statique de configuration RAFALE, se traduise
    par un blocage propre en `PREPARE` plutôt qu'une mort silencieuse en `STARTED`.
- **[GAP DE COUVERTURE COMBLÉ]** — l'entrée [20260830] ci-dessous affirmait avoir vérifié le
  correctif précédent avec « un test d'intégration bout-en-bout... câblage identique à
  `setupCallbacks()`, VRAI START dispatché, countdown réel de 3s ». Ce test était réel au moment
  du diagnostic mais **n'a jamais été committé** (jetable, utilisé pour le diagnostic puis
  supprimé) — `rafale_107_test.go` (le seul fichier permanent couvrant ce flux) documente
  lui-même, dans son en-tête, utiliser `StartImmediate` et ne câbler aucun callback `OnRafale*`
  précisément pour éviter les ~3s réelles du countdown, en jugeant (rétrospectivement, à tort)
  que cette transition n'était « pas le risque à couvrir ». Cette absence de test permanent est
  très probablement ce qui a laissé passer la récidive de ce cycle. Corrigé : nouveau fichier
  `cmd/server/rafale_countdown_wire_test.go`, **permanent**, committé — VRAI `START` dispatché via
  `handleWebMessage`, VRAI countdown 3s (aucun raccourci), câblage `OnStateChange`/
  `OnCountdownTick`/`OnTimerTick`/`OnRafaleAnswer`/`OnRafaleQuestionTick`/`OnRafaleTeamsChanged`
  identique à `setupCallbacks()`, et un client TV réellement connecté (`httptest.Server` +
  `gorilla/websocket`) sur lequel on vérifie la réception effective sur le fil : `UPDATE` avec
  `PHASE=STARTED` et `RAFALE_CURRENT_QUESTION.ID` non vide, puis au moins un `RAFALE_TICK` à
  valeur positive.

---

## [20260830] — RAFALE : fix timer de question + RAFALE_TEAM_STREAK/_ERRORS (#107/#199, bugfix)

> Milestone v8.0.0 · Maquette finalisée `docs/mockups/rafale-v8.html` (§3/§9, fait autorité).
> Retour QUALIF répété : après le countdown générique (3s, OK), en phase STARTED, aucun compte à
> rebours de question ne démarrait et aucune question n'était diffusée.

- **[FIXED] Cause racine identifiée et corrigée** — une manche RAFALE dont la question de
  configuration a une `CATEGORY` vide (résidu d'avant la migration catégorie-unique du
  2026-08-29, ou jamais configurée) atteignait quand même `STARTED` puis mourait
  **immédiatement** : `drawRafaleQuestionUnsafe` (garde `category==""`, commit `159bb39e`)
  renvoie un pool vide → `startRafaleRoundUnsafe` déclenche son filet de sécurité existant
  (`roundEnded=true` → `Stop()`) **dans le même tick** que `actualStart()` — `Phase` bascule
  `STARTED`→`STOPPED` avant qu'aucun client ne puisse réagir. Le filet de sécurité lui-même est
  correct et reste en place (une race — réservoir édité entre READY et START — reste possible) ;
  le vrai bug est l'ABSENCE d'une garde en amont empêchant une manche mal configurée d'atteindre
  `READY` du tout.
  - Correctif : `participantsConform` (engine.go, le gate `PREPARE↔READY` déjà utilisé par
    MEMORY/MEMOTION) gagne un cas `RAFALE : question.CATEGORY != ""`. Une manche RAFALE sans
    catégorie reste désormais bloquée en `PREPARE` (jamais `READY`, donc `Start()` la refuse
    structurellement) au lieu d'atteindre `STARTED` puis de mourir silencieusement.
  - Vérifié par un test d'intégration bout-en-bout distinct de celui existant
    (`rafale_107_test.go` utilise `StartImmediate`, qui contourne le VRAI countdown de 3s ET ne
    câble aucun des callbacks `OnRafale*`/`OnStateChange` que `setupCallbacks()` câble en
    production — masquait donc ce bug précis) : câblage identique à `setupCallbacks()`, VRAI
    `START` dispatché, countdown réel de 3s attendu, client TV/admin connecté. Confirme que le
    chemin de production (démarrage réel → ticker → diffusion) fonctionne intégralement une fois
    la catégorie correctement configurée.
- **[NEW]** `RAFALE_TEAM_STREAK` (`map[string]int`) — série de bonnes réponses **en cours** par
  équipe, remise à 0 sur mauvaise réponse, dans **les 4 modes**. Distinct de
  `RAFALE_TEAM_COUNTERS`, qui garde sa propre politique de reset par mode (cumulatif sauf en
  `MAILLON_FAIBLE`, §6.1 table inchangée).
- **[NEW]** `RAFALE_TEAM_ERRORS` (`map[string]int`) — précédent exact `MemoryTeamErrors` : nombre
  cumulé de réponses incorrectes/timeouts par équipe, jamais remis à 0 en cours de manche.
- **[CHANGED]** `RAFALE_TEAM_BEST` redéfini comme le maximum historique de `RAFALE_TEAM_STREAK`
  (calculé génériquement pour les 4 modes), au lieu d'un calcul spécifique à `MAILLON_FAIBLE` off
  `RAFALE_TEAM_COUNTERS`. Alimenté dans **tous** les modes désormais, pas seulement
  `MAILLON_FAIBLE`. La formule de points suggérée (§6.2, `compteur_retenu = RAFALE_TEAM_BEST` en
  MAILLON_FAIBLE, `RAFALE_TEAM_COUNTERS` sinon) est **inchangée** — seule la source du maximum
  change, pas le choix du champ par mode.
- Champs `GameState` `RAFALE_*` : 11 → 13 (les 2 nouveaux ci-dessus). Mêmes règles que les 11
  existants (sans `omitempty`, initialisés non-nil, éphémères — exclus de `PersistedGameState`).

Détail complet : `contracts/rafale.md` §4/§6.

---

## [20260829] — RAFALE : catégorie de manche unique, pas multi (#107, bugfix)

> Milestone v8.0.0 · Retour utilisateur post-QUALIF : la catégorie ne s'affichait toujours pas
> correctement sur la card d'une question RAFALE malgré un premier correctif. RAFALE était le
> premier (et seul) type à introduire une sélection multi-catégorie ; la card générique lit
> `question.CATEGORY` (champ existant), pas un champ spécifique à un type — un cas particulier
> qui n'avait pas sa place et masquait le vrai problème.

- **[CHANGED]** `RAFALE_CATEGORIES` (`[]string`, multi-sélection, filtre OR) **supprimé**. RAFALE
  réutilise désormais `CATEGORY` (champ générique de `Question`, catégorie **unique**), exactement
  comme SPEEDY/QCM/MEMORY/MEMOTION/ARDOISE. Résout le bug d'affichage **structurellement** (plus
  besoin d'une branche `isRafale` dédiée dans `QuestionCard.jsx` côté frontend) plutôt que de le
  patcher côté client.
- **[CHANGED]** `Engine.DrawRafaleQuestion(categories []string, difficulty int)` →
  `DrawRafaleQuestion(category string, difficulty int)`. Idem `CountRafalePool`. Le filtre de pool
  devient une égalité stricte (`q.CATEGORY == CATEGORY`) au lieu d'une appartenance à un ensemble.
- **[CHANGED]** `GET /api/rafale/pool` : `?categories=A,B&difficulty=N` → `?category=A&difficulty=N`
  (paramètre singulier, requis, 400 si absent — inchangé). L'endpoint d'édition du réservoir
  (`GET /api/rafale/questions?categories=A,B`, filtre de LISTE côté éditeur, pas de configuration
  de manche) **n'est pas concerné** — il reste multi, c'est une simple facilité de navigation.
- **[UNCHANGED]** Le réservoir lui-même (`RafaleQuestion.CATEGORY`, #197) — il était déjà en
  catégorie unique par question ; c'était uniquement le FILTRE de manche (config admin au
  démarrage) qui était multi. Aucun impact sur `data/files/rafale/reservoir.json`.
- **[CHANGED]** `question_types.go` — `questionTypeRegistry[QuestionTypeRafale].OwnedFields` passe
  de 5 à 4 entrées (`RAFALE_CATEGORIES` retiré).

**Non-breaking pour un réservoir existant** : aucune migration de données nécessaire
(`RafaleQuestion.CATEGORY` inchangé). Une manche déjà configurée avec `RAFALE_CATEGORIES` (avant ce
bugfix) doit être reconfigurée par l'admin avec une catégorie unique — pas de conversion
automatique multi→simple (le contrat ne spécifie pas laquelle des catégories choisies garder).

Détail complet : `contracts/rafale.md` §3.3/§7/§9.

---

## [20260828] — Mode de jeu RAFALE (#107, #197, #198, #199)

> Milestone v8.0.0 · Contrat écrit **avant** implémentation (contract-first)
> Référence complète : `contracts/rafale.md` · Arbitrages : `_work/reports/plan-ambiguities-20260828-155055.md`

- **[NEW]** `QuestionType` `"RAFALE"` — nouveau type de jeu. Porte une **configuration de manche**,
  pas un énoncé (les énoncés viennent du réservoir dédié). Entrée obligatoire au registre
  `questionTypeRegistry`, sous peine d'échec de `TestQuestionTypeRegistry_Exhaustive`.
- **[NEW]** Modèle `RafaleQuestion` (`ID`, `QUESTION`, `ANSWER`, `CATEGORY`, `DIFFICULTY` 1–3) —
  réservoir global dédié, **texte seul**, stocké en fichier unique `data/files/rafale/reservoir.json`.
  Ne réutilise **pas** le patron « un répertoire par question » des questions Quiz (justification
  en `rafale.md` §2.4 : évite une 4ᵉ duplication du chargement de questions).
- **[NEW]** Flag « déjà utilisée » persistant — `data/config/rafale_used.json`, réinitialisé
  automatiquement dans `InitGame()` (`NEW_GAME`).
- **[NEW]** Champs `GameState` `RAFALE_*` (11 champs, §4 de `rafale.md`) — **sans `omitempty`**,
  initialisés non-nil, **exclus** de `PersistedGameState`.
- **[NEW]** Champs de configuration de manche : `RAFALE_CATEGORIES` (multi), `RAFALE_DIFFICULTY`
  (unique), `RAFALE_MODE`, `RAFALE_QUESTION_TIME`, `RAFALE_MAX_QUESTIONS`. Les champs existants
  `TIME` (durée de manche) et `POINTS` (barème de manche) sont **réutilisés**, pas dupliqués.
- **[NEW]** Actions entrantes `RAFALE_VALIDATE`, `RAFALE_INVALIDATE` (admin + anim),
  `RAFALE_SET_TEAMS` (admin). ⚠️ À déclarer dans `inbound_allowlist.go` — allow-list **fermée**,
  une action absente est rejetée silencieusement.
- **[NEW]** Actions sortantes `RAFALE_ANSWER` (**admin + anim uniquement**) et `RAFALE_TICK` (tous).
  La réponse attendue ne transite **jamais** par `GameState` : `SerializeForWebClient` sert le même
  payload à `/tv` et `/anim`, aucune liste d'exclusion ne peut les séparer. Prévention de la classe
  de fuite `ardoise_leak_128`.
- **[NEW]** Endpoints `GET/POST /api/rafale/questions`, `DELETE /api/rafale/questions/{id}`,
  `GET /api/rafale/pool` (comptage pré-manche). Corps **JSON**, pas multipart.
- **[CHANGED]** Sauvegarde/restauration/réinitialisation **sélectives** — ajout du drapeau `rafale`
  à `handleBackupSelect`, `handleResetSelect`, `detectTARContents`, `handleRestore` et
  `BackupPage.jsx`. Sans cet ajout, le réservoir serait présent dans la sauvegarde intégrale mais
  **absent** de la sauvegarde sélective et de la restauration — perte de données silencieuse.
- **[CHANGED]** `TEAM_POINTS` — **aucune modification de contrat**, mais nouvel appelant :
  l'attribution des points de fin de manche RAFALE réutilise cette action existante (clic équipe).
  Aucune action d'attribution dédiée n'est créée.
- **[CHANGED]** *(complément du 2026-08-28)* Indicateur « équipe active » en mode multi, sur trois
  canaux — VPlayer de l'équipe active (élément plein écran passif), TV (bandeau fort), et **LED des
  buzzers** de l'équipe active. Amende D4 : les LED sont désormais **pilotées** et le VPlayer
  **affiche** un indicateur, mais la règle de fond est inchangée — *aucun appui buzzer n'est traité,
  aucun élément interactif n'est ajouté*. Les LED déclinent la grille existante de
  `sendLEDSetMemoryMultiTeam` (actif `SOLID 255` / suivant `SOLID 128` / participant `DIM` /
  absent éteint), couleur résolue via `COLOR_NAME`. Aucun nouveau champ ni action : l'indicateur
  consomme `RAFALE_CURRENT_TEAM`, `RAFALE_CURRENT_TEAM_COLOR` et `RAFALE_PARTICIPATING_TEAMS`
  déjà prévus. Traversée de `SerializeForVPlayer`/`buildVPlayerPayloads` (chemin de fan-out
  "chaud", qui construit sa propre carte de champs indépendamment) vérifiée et verrouillée par
  test — `rafale_vplayer_traversal_test.go` (protocol) et `rafale_vplayer_fanout_test.go`
  (cmd/server) : les 3 champs traversaient déjà par construction (listes d'exclusion, jamais
  d'inclusion), aucun code de sérialisation n'a eu besoin d'être modifié.

- **[CHANGED]** *(complément post-review, code-review-20260828-182815.md — MINEUR)* Factorisation
  du helper de rotation d'équipe (`team_rotation.go`, `rotateTeam`, partagé par `rotateMotionTeam`
  et le nouveau `rotateRafaleTeam`) : changement de comportement subtil sur
  `MEMOTION_CURRENT_TEAM_COLOR`. Avant la factorisation, `rotateMotionTeam` ne mettait à jour la
  couleur que si l'équipe suivante existait encore dans `e.data.Teams` — sinon la **dernière
  couleur connue** était conservée. Le helper partagé assigne désormais la couleur
  **inconditionnellement** (`nil` si l'équipe est absente de `teamsData`). Cas limite très
  improbable en usage normal (suppression d'une équipe pendant qu'elle reste listée dans
  `MEMOTION_PARTICIPATING_TEAMS`, pendant une manche MEMOTION multi-équipes en cours) — jugé plus
  sûr (évite d'afficher une couleur périmée) mais **non identique** à l'existant ; non corrigé
  (le cas n'est pas couvert par un test dédié), documenté ici pour traçabilité comme demandé par
  la revue.

**Aucun changement BREAKING** : tous les ajouts sont additifs. Les types de questions existants
(SPEEDY, QCM, MEMORY, MEMOTION, ARDOISE), le timer global, `TEAM_POINTS` et les charges utiles
`/tv`, `/player`, `/anim`, buzzers restent inchangés à périmètre constant, à l'exception du cas
limite `MEMOTION_CURRENT_TEAM_COLOR` documenté juste au-dessus.

---

## [20260827] — FLIP_MEMORY_CARD : écran TV public jamais interactif (#187 cycle 7)

> Milestone v7.1.0 · Correctif de contrat suite au code `8af17927` (`dev-frontend`)
> Décision utilisateur du 2026-08-27, en vérification finale QUALIF

- **[CHANGED]** 🔴 **Décision inversée** — `contracts/websocket-actions.md` documentait « le clic
  d'un spectateur sur l'écran public » comme un cas d'usage **légitime** de `FLIP_MEMORY_CARD`.
  **L'écran TV public n'est désormais jamais interactif.** Le `ClientType` `tv` reste autorisé dans
  la table d'allow-list, mais au seul titre de l'**aperçu régie en iframe** (`/tv?admin=true`) — il
  n'a plus qu'un seul cas d'usage légitime. Ne pas rétablir en revue.
- **[CHANGED]** Garde d'interface : le clic exige `(isVPlayer || isAdminPreview)` en plus des
  conditions de jeu, sur les **deux** grilles MEMORY (question hôte **et** carte MEMOTION). C'est une
  garde d'**interface**, pas une frontière d'autorisation : le serveur ne distingue pas l'aperçu
  régie de la TV publique, et c'est assumé (la grille MEMORY est publique, le geste n'expose rien).
- **[CHANGED]** `FLIP_MEMORY_CARD.ID` — **de fait obligatoire pour un client `vplayer`**, alors
  qu'il était documenté simplement optionnel. La 3ᵉ passe de repli (`clientID`) n'est pas fiable
  pour un VJoueur : sans `ID` explicite, la résolution échoue et le flip tombe dans l'ignore
  silencieux, **quelle que soit l'équipe**. Précision de documentation, aucun changement de
  sérialisation.

**Aucun changement BREAKING de protocole** : aucune action, aucun champ, aucune entrée d'allow-list
n'est retiré. Ce qui change est une intention documentée et une garde d'interface.

---

## [20260826] — Génération IA de cartes QCM imbriquées, « MEMOTION+ » (#196)

> Milestone v7.1.0 · Contrat détaillé : `contracts/ai-generation.md` §3 et §3ter

**Aucun changement BREAKING.** Aucun champ n'est ajouté à la Request : le choix passe par une clé de
distribution supplémentaire, absente ⇒ 0 ⇒ comportement d'avant #196 strictement inchangé.

- **[NEW]** `POST /api/generate-questions` — clé de distribution **`MEMOTION_PLUS`** : génère des
  questions MEMOTION dont les cartes mêlent `SPEEDY` et `QCM`, le type étant choisi carte par carte
  par le modèle. `MEMOTION` reste la génération à cartes SPEEDY uniquement.
- **[NEW]** `MEMOTION_PLUS` est un **pseudo-type de génération, pas un `QuestionType`** : une
  question ainsi générée est persistée avec `TYPE: "MEMOTION"`. 🔴 La chaîne `MEMOTION_PLUS` ne doit
  **jamais** apparaître dans un `question.json` — normalisation à la construction, avant écriture.
- **[CHANGED]** Ni `questionTypeRegistry` (Go) ni `QUESTION_TYPES` (`questionTypeMeta.js`) ne sont
  touchés : le pseudo-type vit dans `generableQuestionTypes` côté Go et dans un export **séparé**
  `GENERABLE_TYPES` côté JS. Élargir `QUESTION_TYPES` ferait apparaître un « MEMOTION+ » fantôme
  dans l'éditeur de questions et recréerait la divergence de tables supprimée par #183.
- **[CHANGED]** `created[].type` de la Response reporte le type **réellement persisté**
  (`"MEMOTION"`), jamais le pseudo-type ayant servi à le demander.
- **Non-régression garantie par construction** : la variante de schéma `MEMOTION` conserve des
  cartes à 4 propriétés en `additionalProperties: false` — le modèle est structurellement incapable
  d'y typer une carte.

---

## [20260824] — MEMOTION+ : carte MEMORY (#187)

> Milestone v7.1.0 · Plans : `_work/reports/plan-memotion-v710-memory-20260824-154844.md`,
> `-v2-20260824-161449.md`, `-value-20260824-163512.md`
> Contrat détaillé : `contracts/question-types.md` (§5.4, §6.2, §6.3, §7.2, §7.3, §9.2, §10.1, §10.2)

**Aucun changement BREAKING.** Tous les ajouts sont optionnels ; une carte sans `TYPE` reste
`SPEEDY` et les champs question-scopés sont inchangés.

- **[NEW]** `MEMORY` devient imbricable dans une carte MEMOTION (`NestableInMotionCard`). Une carte
  `TYPE=MEMORY` porte sa propre grille de paires.
- **[NEW]** `POINTS_RULE.MODE = "STARS_PRORATA"` — quatrième mode de barème, **défaut d'une carte
  MEMORY**, **sans `VALUE`** : `points_étoiles × Units / UnitsTotal`. La carte vaut ses étoiles
  comme toute autre, et le type n'en distribue qu'une fraction — aucun réglage de points indépendant
  du barème n'est introduit. ⚠️ **Ordre des opérations normatif** : multiplier avant de diviser,
  jamais de « valeur par unité » précalculée (sinon une carte 5 points / 8 paires vaut 0 quoi qu'il
  arrive). Garantit qu'une grille complète rapporte exactement la valeur nominale.
- **[NEW]** `TypeOutcome.UnitsTotal` — le type rend désormais son dénominateur avec son résultat,
  pour que l'hôte puisse calculer un prorata **sans jamais connaître la notion de paire**.
- **[CHANGED]** `motionCardPointsForOutcome(card, units)` → `(card, units, unitsTotal)` —
  **modification d'hôte assumée et déclarée** (`question-types.md` §10.2) : #184 avait anticipé
  `PER_UNIT`, pas un prorata du total de la carte. Aucune logique MEMORY n'entre dans l'hôte.
- **[NEW]** `MEMOTION_ACTIVE.STATE` porte l'état vivant d'une carte MEMORY
  (`MEMORY_FLIPPED_CARDS`, `MEMORY_MATCHED_PAIRS`, `MEMORY_ERRORS`). Les champs multi-équipes en
  sont **exclus** : une carte MEMORY se joue à **une seule équipe**, celle de la manche MEMOTION.
- **[NEW]** `FLIP_MEMORY_CARD.MOTION_CARD_ID` (`CardScope`, optionnel) — **premier consommateur
  réel** de l'invariant de portée posé et testé en #184.
- **[CHANGED]** `FLIP_MEMORY_CARD` — **le serveur devient seule autorité sur le tour.** La
  restriction d'affichage côté client est retirée (tout joueur peut tenter le geste ; la grille est
  déjà publique), et le serveur dérive l'identité de l'émetteur pour n'appliquer l'effet que si son
  équipe a la main. **Correction d'un défaut préexistant** : aucune vérification n'existait côté
  serveur. ⚠️ Vérification appliquée **aux `vplayer` uniquement** — `tv` et `anim` jouent pour la
  table et n'ont pas d'équipe.
- **[CHANGED]** `MEMOTION_DONE.UNITS` — **ignoré pour une carte `TYPE=MEMORY`** : le serveur dérive
  `Units` et `UnitsTotal` de son propre état. Avec `STARS_PRORATA`, `UNITS` *est* le score : le
  laisser au client reproduirait, dans le mécanisme neuf, la dette que le milestone #12 doit
  résorber. Inchangé pour tous les autres types.
- **[CHANGED]** Dérogation documentée à « refus silencieux interdit » (`question-types.md` §9.2) :
  un flip hors tour est **ignoré silencieusement** — aucune mutation, **aucun broadcast**, aucun
  message. Le refus explicite reste la règle pour la portée de carte. À ne pas « corriger » en revue.
- **[CHANGED]** Le test de borne de charge utile doit porter sur l'état **réellement produit par le
  moteur**, avec une borne **par type** : la borne actuelle mesure un littéral QCM écrit à la main et
  cesserait silencieusement de garder dès qu'un état MEMORY existe (`question-types.md` §10.1).
- **[REMOVED]** `Engine.CalculateMemoryScore` — code mort **depuis sa création** (aucun appelant dans
  toute l'histoire du dépôt ; double implémentation Go/JS délibérée dès v2.33.0, seul le JS branché ;
  jamais mise à jour pour le multi-équipes). À ne pas réactiver en carte.
- **[NEW]** `FLIP_MEMORY_CARD.ID` (optionnel, `omitempty`) — bumper ID de l'émetteur, première passe
  de la résolution 3 passes qu'impose la vérification du tour. Même champ et même sémantique que sur
  `VPLAYER_QCM_ANSWER` et `ARDOISE_INPUT`. Absent ⇒ repli sur `msg.ID` puis `clientID` : aucun client
  existant n'est cassé. *(Signalé par `dev-backend` en déviation de contrat — le contrat était
  incomplet, la déviation était juste.)*
- **[CHANGED]** `question-types.md` §3.2 — `MEMORY_PAIRS` **ajouté au tableau de verrouillage du
  type** (signalement `code-reviewer`). Il figurait déjà dans les `OwnedFields` MEMORY (§3.1) et
  `dev-frontend` le traitait déjà comme tel dans `motionCardLock.js` : le tableau est aligné sur
  l'implémentation, qui était la bonne. Sans cette ligne, huit paires illustrées pouvaient être
  saisies puis la carte basculée vers `SPEEDY` — la destruction silencieuse que le verrou existe
  pour empêcher. Verrouille dès qu'**une paire porte du contenu** (même motif que `QCM_ANSWERS`).
  Documentation uniquement, aucun changement de comportement.
- **[CHANGED]** `ARDOISE_INPUT.ID` — **documentation rattrapée** : le champ existe dans
  `ArdoiseInputPayload` depuis v5.6.0 mais n'apparaissait pas dans le tableau de la fiche. Aucun
  changement de comportement.
- **[CHANGED]** `ARDOISE` **reste non imbricable, sans échéance** — #186 fermée « not planned »
  (`question-types.md` §7.2). Les mentions « ARDOISE-en-carte, v7.1.0 » du contrat sont caduques.
  ⚠️ Le tag `omitempty` de `TypedContent.Answer`, qu'elles justifiaient, **doit rester** : le
  retirer casserait l'invariant de round-trip octet pour octet des 85 fixtures.

---

## [20260821] — MEMOTION+ cœur : carte porteuse d'un type de jeu (#183, #184, #185)

> Milestone v7.0.0 · Plan : `_work/reports/plan-memotion-v700-20260821.md`
> Contrat détaillé : `contracts/question-types.md` (nouveau, référence unique de ce lot)

**Aucun changement BREAKING.** Tout ajout est optionnel et son absence reproduit exactement le
comportement actuel. Les 9 questions MEMOTION et les 85 `question.json` existants ne subissent
aucune migration — l'invariance octet pour octet est une condition de recette, pas une intention.

- **[NEW]** `contracts/question-types.md` — contrat central : discriminant de type sur une carte,
  contexte d'hôte normalisé, emplacement actif, barème de points, registre des types, portée des
  actions. Les autres contrats y renvoient au lieu de le dupliquer.
- **[NEW]** `MotionCard.TYPE` (`QuestionType`, optionnel) — absent ou vide ⇒ `SPEEDY`. Une carte
  MEMOTION peut désormais porter un autre type de jeu. `MEMOTION` est refusé : profondeur
  d'imbrication plafonnée à 1.
- **[NEW]** `MotionCard.POINTS_RULE` (`{MODE, VALUE}`, optionnel) — `STARS` (défaut, barème par
  étoiles actuel) \| `FIXED` \| `PER_UNIT`. Le type imbriqué ne décide jamais d'un montant : il rend
  un résultat, l'hôte applique son barème. `PER_UNIT` existe pour que le prorata demandé par #187
  (MEMORY) soit exprimable **sans rouvrir le cœur**.
- **[NEW]** `GameState.MEMOTION_ACTIVE` = `{CARD_ID, TYPE, STATE}`, **jamais `omitempty`**, non
  persisté. Emplacement **unique** décrivant la carte en jeu — délibérément pas une carte indexée
  par identifiant : une seule carte est jouable à la fois, et cela borne l'inflation du nœud `GAME`
  (déjà ~11 Ko en MEMOTION) au coût d'un seul état de type au lieu de N.
- **[NEW]** `MEMOTION_DONE.UNITS` (entier, optionnel, défaut `1`) — consommé par
  `POINTS_RULE.MODE == "PER_UNIT"`. Absent ⇒ comportement actuel identique.
- **[NEW]** `MOTION_CARD_ID` (`CardScope`, optionnel) sur les charges utiles d'actions typées, avec
  un invariant de portée vérifié serveur (`CARD_SCOPE_UNEXPECTED` / `CARD_SCOPE_MISMATCH`). C'est
  une **frontière d'autorisation** : une action typée ne peut pas s'appliquer à une carte qui n'est
  pas celle en jeu. Posé et testé dès maintenant bien que son premier consommateur réel soit #186 —
  le poser après coup obligerait à rouvrir le cœur, ce que le test d'agnosticité interdit.
- **[CHANGED]** Contenu typé (`QCM_*`, `MEMORY_*`, `ARDOISE_*`, `ANSWER`) regroupé dans une
  structure `TypedContent` partagée entre `Question` et `MotionCard`, embarquée à plat. **Aucun nom
  de champ JSON ne change** ; un futur type déclare ses champs une seule fois au lieu de deux.
- **[CHANGED]** Emplacements média d'une carte pilotés par le descripteur du type au lieu des trois
  slots codés en dur (`recto`/`question`/`answer`). `SPEEDY` déclare exactement ces trois noms : les
  charges utiles de l'éditeur restent valides sans changement.
- **[CHANGED]** `HostContext.TimerRunning` — dérivé de **`CURRENT_TIME > 0`** dans les deux lignes de
  la table §4, jamais de l'existence d'un ticker serveur. `Engine.timer` est un `*time.Ticker` privé
  **jamais sérialisé** : aucun client ne peut s'y conformer, donc une clause fondée dessus n'est pas
  une spécification partageable. S'y ajoute une convention déjà en production depuis #160
  (`AnimPage.jsx` → `motion.timerRunning = gameState.timer > 0`, consommée par la matrice de gestes
  de `motionRules.js`) : en dériver autrement donnerait à `/anim` deux notions contradictoires du
  même fait. La ligne « Question » gagne au passage le terme `CURRENT_TIME > 0` : un composant de
  type reçoit le triplet sans connaître son hôte, la même valeur doit donc y signifier la même chose.
- **[CHANGED]** `HostContext.CardID` — la cellule « selon le cas » de la table de dérivation (§4) est
  supprimée au profit d'une **règle unique sans branchement** : `CardID` vaut toujours
  `MEMOTION_SELECTED`. Go et JS avaient tranché différemment en sous-phase `SELECTED`, chacun vert de
  son côté — divergence sans effet visible tant que `MEMOTION_ACTIVE` n'est pas câblé côté client,
  mais latente. `CardID` est un **discriminant d'hôte**, pas un indicateur d'activité : en `SELECTED`
  une carte est bien l'hôte, et renvoyer `""` ferait router `getTypeState` vers l'hôte question,
  l'hôte inverse. Trois mécanismes doivent désormais désigner la même chose par la **même**
  expression : `HostContext.CardID`, `MEMOTION_ACTIVE.CARD_ID` et l'invariant de portée §9.2.
- **[CHANGED]** Les composants de type ne reçoivent plus `phase` mais un contexte d'hôte normalisé
  (`playable` / `revealed` / `timerRunning`). C'est ce qui réconcilie `phase === 'REVEALED'` et
  `MEMOTION_SUBPHASE === 'REVEAL'`, deux vocabulaires jusqu'ici incompatibles, et rend les
  composants montables dans les deux hôtes sans variante.
- **Non modifié, délibérément** : les champs question-scopés existants (`QCM_INVALIDATED`,
  `ARDOISE_ANSWERS`, `MEMORY_*`) restent en place pour l'hôte question. Les migrer aurait été
  BREAKING pour `/tv`, `/anim` et `/admin` pour un bénéfice esthétique. La double localisation est
  confinée à un accesseur unique (`getTypeState`) — voir `question-types.md` §5.3.
- **[NEW]** **Verrouillage du type sur contenu propre au type** (décision utilisateur du
  2026-08-21). Le `TYPE` d'une carte ne peut plus changer dès qu'elle porte du contenu **propre à
  son type**. Ni avertissement, ni perte silencieuse : interdiction. Le thème, la difficulté,
  l'énoncé et le barème **ne verrouillent jamais** — ils appartiennent à la carte, pas au type, et
  survivent intacts à toute bascule. Le verrou n'est pas définitif : il oblige à **vider
  explicitement** le contenu du type avant de basculer, de sorte que la destruction devienne un
  geste délibéré au lieu d'un effet de bord.
- **[NEW]** Prédicat de verrouillage : **aucun `OwnedField` ne s'écarte de sa valeur de création**.
  Ce n'est pas « aucun `OwnedField` non vide » — `QCM_HINT_THRESHOLD_1` vaut `0.25` dès la création
  d'une carte, `ARDOISE_KEYBOARD_TYPE` vaut `"AZERTY"` et `MEMORY_MODE` vaut `"SOLO"` (v7.1.0). Une
  lecture par non-nullité verrouillerait ces cartes **dès leur création** et rendrait le sélecteur
  inutilisable sur ces types. `SPEEDY` seul y échappe, ses deux `OwnedFields` naissant vides — d'où
  un piège invisible si l'on ne teste que le cas par défaut.
- **[NEW]** `TypeDescriptor.OwnedFields` — les champs de `TypedContent` appartenant à chaque type.
  Un type ajouté les déclare **une seule fois** ; le verrou de type, la validation de cohérence
  serveur et le montage du sous-éditeur en découlent tous les trois.
- **[NEW]** **HTTP 400 `CARD_TYPE_CONTENT_MISMATCH`** sur `handleUploadQuestion` — une carte ne doit
  jamais porter de contenu appartenant à un autre type que son `TYPE` déclaré. La règle porte sur la
  **cohérence de la charge utile reçue**, jamais sur une comparaison avec la version stockée : elle
  reste sans état, autorise le parcours « vider → changer de type → enregistrer » en **un seul**
  enregistrement, et ferme le contournement par appel direct à l'API. Les 9 questions MEMOTION
  existantes sont cohérentes au sens de cette règle et se réenregistrent sans erreur.
  **Le serveur ne réplique pas le verrou d'interface** : il garantit l'intégrité des données (aucune
  donnée orpheline), pas la discipline de saisie. Écart connu, borné, sans effet sur l'intégrité.
- **Non modifié** : la **liste blanche entrante**. Une carte QCM (#185) est en affichage et
  désignation par l'animateur — ni buzz, ni `VPLAYER_QCM_ANSWER`, ni nouveau droit pour `vplayer`.
  L'entrée joueur en carte est le sujet de #186/#187 (v7.1.0) et sera traitée comme l'élargissement
  de capacité qu'elle est, au même titre que #159 et #160.

---

## [20260820-3] — sec : fuite des champs réservés à l'admin hors `UPDATE` (#128)

> Milestone v6.5.2 · Plan : `_work/reports/plan-128-20260820-170433.md`

**Aucun changement BREAKING** : aucun client ne perd une donnée qu'il utilisait. Le VJoueur perd un
champ qu'il n'a jamais lu — c'est précisément l'objet du correctif.

- **[CHANGED]** `SerializeForWebClient` ne filtre plus **seulement** `ActionUpdate`. La règle porte
  désormais sur la **forme de la charge utile** : celle qui contient un nœud `GAME` est filtrée, les
  autres passent intactes. Énumérer les actions concernées aurait reproduit le défaut dès la
  prochaine action ajoutée.
- **[CHANGED]** Conséquence : `START`, `STOP`, `PAUSE`, `CONTINUE` et `UPDATE_TIMER` sont désormais
  filtrées comme `UPDATE`. Ces cinq actions transportaient le `GameState` complet vers TV, VJoueur et
  animateur — **`UPDATE_TIMER` une fois par seconde**. La fuite n'était pas ponctuelle, elle était
  continue.
- **[NEW]** `VPlayerOnlyGameFields = ["ARDOISE_ANSWERS"]` — retrait appliqué au **seul** VJoueur.
  La TV l'affiche au REVEAL et `/anim` le liste en direct : le champ ne pouvait pas rejoindre
  `AdminOnlyGameFields`. Le VJoueur ne partage donc plus sa charge utile avec la TV et l'animateur.
- **[CHANGED]** `QUIZ_OBJECTIVES` : la règle de confidentialité posée en v6.1.0 (#137) — « jamais
  lisible depuis un écran TV ou les outils de développement d'un VJoueur » — **n'avait jamais tenu
  hors de `UPDATE`**. Elle est effective à partir de ce lot. Seconde correction de confidentialité,
  que personne n'avait demandée.
- **[CHANGED]** Les métadonnées par buzzer (`FIRMWARE_VERSION`, `IS_OUTDATED`, `OTA_STATUS`,
  `OTA_PERCENT`, `ACK_PENDING`) cessent également de fuiter sur ces cinq actions.
- **Rectification de contrat** : `vplayer-payload-filter.md` affirmait depuis #129 que
  `ARDOISE_ANSWERS` « n'est plus transmis aux navigateurs des VJoueurs pendant la saisie ». #129
  avait fermé un **déclencheur**, pas la fuite. La phrase est corrigée, et §6 documente le
  **risque résiduel non fermé** : `/tv` reste accessible sans authentification et porte ce champ.

---

## [20260820-2] — ENTRACTE : config rattachée à la partie, transition progressive (#119)

> Milestone v6.5.2 · Corrections après essai en QUALIF (`6.5.2.2`) par l'utilisateur
> Plan : `_work/reports/plan-entracte-119-fixes-20260820-155123.md`

**Deux changements BREAKING**, sans migration — **aucune version publiée n'est concernée** :
l'entracte n'a existé qu'en QUALIF. Un `game-config.json` de QUALIF portant encore la section
`entracte` la verra simplement ignorée ; les réglages sont à ressaisir depuis la page Quiz.

- **[BREAKING]** La section `entracte` de `POST /game-config.json` est **supprimée**. La
  configuration du panneau est une propriété **de la partie**, pas un réglage du serveur : elle est
  désormais persistée dans `game_state.json` (`PersistedGameState`, aux côtés des champs `QUIZ_*`)
  et éditée depuis la **page Quiz**, plus depuis `/settings`.
- **[BREAKING]** `/api/config/entracte-image` → **`/api/game/entracte-image`**. Même stockage, mêmes
  verbes ; seul le préfixe change, devenu trompeur. Renommé pendant que c'était encore gratuit.
- **[NEW]** `UPDATE_ENTRACTE_CONFIG` (Client → Server, **`admin` uniquement**) — payload
  `{TITLE, SUBTITLE, PANEL_SIZE, ANIM_PERIOD, ANIM_INTENSITY, TRANSITION_MS}`, `ANIM_INTENSITY` et
  `TRANSITION_MS` en pointeurs car `0` y est signifiant. Action dédiée plutôt qu'une extension de
  `UPDATE_QUIZ_META` : deux formulaires distincts sur la même page, chacun propriétaire de ses
  champs, sinon enregistrer l'un effacerait l'autre.
- **[NEW]** `GameState.ENTRACTE_CONFIG_SAVED` — la configuration **enregistrée**, distincte de
  `ENTRACTE_CONFIG` qui est la configuration **diffusée au panneau**. Ajouté à
  `AdminOnlyGameFields` : seule la page Quiz l'utilise, la TV et le VJoueur n'ont que faire d'une
  configuration qui n'est pas celle qu'ils affichent.
- **[CHANGED]** `UPDATE_ENTRACTE_CONFIG` **est acceptée** pendant un entracte actif, mais
  **`ENTRACTE_CONFIG` est gelé** tant que la pause dure : les nouvelles valeurs s'appliquent au
  **prochain** déclenchement. On peut donc préparer le panneau suivant pendant la pause en cours.
  Cela **retire un critère d'acceptation** de la première livraison (« changer les textes se voit
  en direct »). Le formulaire d'édition se relit dans `ENTRACTE_CONFIG_SAVED`, jamais dans
  `ENTRACTE_CONFIG` — sans quoi un enregistrement fait pendant la pause paraîtrait perdu.
- **[CHANGED]** `ENTRACTE_CONFIG.IMAGE_IS_CUSTOM` est explicitement **dérivé du disque et jamais
  persisté** — le figer laisserait le panneau réclamer une image effacée hors application.
- **[NEW]** `ENTRACTE_CONFIG.TRANSITION_MS` (ms, 0–10000, défaut **2000**) — fondu progressif du
  panneau et du filtre à l'entrée **et** à la sortie ; `0` = bascule instantanée. Contrairement à
  l'animation de respiration, ce fondu est **conservé** sous `prefers-reduced-motion` : il ne
  produit aucun mouvement, et le supprimer rendrait le basculement plus brutal, pas plus confortable.
- **[CHANGED]** Cycle de vie de la configuration, hérité des `QUIZ_*` : conservée au redémarrage et
  à `NEW_GAME` (confirmé par l'utilisateur), effacée par `POST /reset-select` avec le drapeau `history`. ⚠️ L'**image** reste sous
  le drapeau `medias` — réglages et image relèvent de deux drapeaux différents, verrue de même
  nature que celle décrite par #152.

---

## [20260820] — Mode ENTRACTE : pause globale (#119)

> Milestone v6.5.2 · Maquette validée : `docs/mockups/entracte-119.html`
> Contrats posés **avant** implémentation (contract-first) · Plan : `_work/reports/plan-entracte-119-20260820-140825.md`

**Aucun changement BREAKING.** Tout est additif : deux champs de `GameState`, une action entrante,
une section de configuration, un endpoint d'image. Aucun payload existant ne change de forme, aucun
type de client ne perd un droit, aucun fichier de données n'a besoin de migration.

- **[NEW]** `GameState.ENTRACTE` (`boolean`, **sans `omitempty`**) — `true` pendant la pause globale.
  Atteint `admin` + `tv` + `player` + `anim` par le mécanisme de retrait existant ; **n'atteint pas**
  les buzzers (`SerializeForBuzzer` est une liste d'autorisation, et les LEDs sont server-driven).
  **Non persisté** au redémarrage, comme `SHOW_QR_CODE`.
- **[NEW]** `GameState.ENTRACTE_CONFIG` (`{TITLE, SUBTITLE, IMAGE_IS_CUSTOM, PANEL_SIZE}`, sans
  `omitempty`) — miroir de la section `entracte` de `game-config.json`. Transite par `GameState` et
  **non** par `CONFIG_UPDATE`, qui est restreint à Admin + TV et dont #154 a délibérément exclu le
  VJoueur — or le VJoueur doit afficher le panneau. Le drapeau et sa configuration arrivent ainsi
  dans le même `UPDATE`, y compris pour un client qui se connecte pendant l'entracte.
  `PANEL_SIZE` est un **réglage unique** en %, appliqué identiquement sur `/tv` et `/player`, le
  panneau étant **centré** sur les deux surfaces (arbitrage utilisateur 2026-08-20 — la piste de la
  maquette, proportions distinctes par surface et VJoueur décentré, est abandonnée).
  `ANIM_PERIOD` (s) et `ANIM_INTENSITY` (0–100) pilotent l'animation du panneau — zoom et
  balancement combinés en un seul mouvement, deux réglages partagés plutôt qu'un par effet.
  **`ANIM_INTENSITY = 0` désactive l'animation** : pas de champ d'activation séparé, et « désactivée »
  veut dire qu'aucune animation n'est déclarée, pas qu'on en joue une d'amplitude nulle. L'animation
  est neutralisée sous `prefers-reduced-motion`.
- **[NEW]** `ENTRACTE_SET` (Client → Server, **`admin` uniquement**) — payload `{ACTIVE}`. Commande
  explicite et idempotente, jamais un basculement : deux clics rapides ne peuvent pas laisser l'état
  inversé. `anim` est délibérément exclu (« contrôle réservé à l'admin »), exception assumée au bloc
  « conduite en direct » où il partage pourtant START/STOP/PAUSE/REVEAL.
- **[NEW]** Liste d'autorisation fermée des actions **acceptées pendant l'entracte** : `ENTRACTE_SET`,
  `HELLO`, `SET_CLIENT_TYPE`, `PLAYER_CONNECT`, `REGIE_MESSAGE_SEND`, `REGIE_MESSAGE_CLEAR`, `PONG`.
  Tout le reste est refusé et journalisé. **Ce n'est pas une commodité d'interface** : un filtre CSS
  ne bloque aucun clic, donc l'estompage des interfaces n'est qu'un signal — la garde serveur est la
  seule chose qui tienne réellement le « aucun lancement de question pendant la pause ».
- **[NEW]** Section `entracte` de `POST /game-config.json` — textes et proportions du panneau,
  mêmes sémantiques additives que `neon_effect`.
- **[NEW]** `GET`/`POST`/`DELETE /api/config/entracte-image` — image de fond unique et optionnelle,
  calquée sur `/api/config/default-image`. Stockée dans `data/files/entracte/`, **ajoutée
  explicitement** à l'archive du flag `medias` (qui ne couvrait jusqu'ici que `backgrounds/` et
  `categories/`).

---

## [20260818] — Communication animateur : messagerie régie (#167) + note d'explication (#168)

> Milestone v6.4.x « Communication Animateur » (#26) · Branche `feature/anim-communication`
> Contrats posés **avant** implémentation (contract-first) · Plan : `_work/reports/plan-20260818-121500.md`
> Arbitrages : `_work/reports/plan-ambiguities-20260818-113500.md` (GATE 1.5)

**Aucun changement BREAKING.** Tout est additif : deux actions entrantes nouvelles, une action
sortante nouvelle, un champ `Question` optionnel. Aucun type de client ne perd un droit, aucun
payload existant ne change de forme, aucun fichier de données n'a besoin de migration.

### #167 — Messagerie régie → animateurs

- **[NEW]** `REGIE_MESSAGE_SEND` (Client → Server, **`admin` uniquement**) — arme ou remplace
  l'unique message actif. Payload `{TEXT}`, **140 caractères maximum, comptés en runes** (troncature
  serveur ; le `maxLength` de la saisie régie n'est qu'une commodité d'interface). Texte vide après
  `TrimSpace` → action ignorée, log `WARN`, aucune diffusion. **Texte identique au message déjà
  actif → no-op idempotent** (ni réarmement de `SENT_AT`, ni remise à zéro de `CLEARED_BY`, ni
  diffusion) : l'interface régie envoie automatiquement — touche Entrée, perte de focus, pause de
  frappe — donc le même texte part légitimement plusieurs fois, et sans cette garde un simple
  changement de focus ferait **réapparaître sur les tablettes un message déjà acquitté**.
- **[NEW]** `REGIE_MESSAGE_CLEAR` (Client → Server, **`admin` + `anim`**) — efface l'unique message
  actif. Payload `{}`. **No-op idempotent** si aucun message n'est actif. Une seule action pour deux
  intentions (acquitter côté animateur / retirer côté régie) parce que l'effet serveur est
  identique ; le serveur déduit l'origine du `ClientType` et la restitue dans `CLEARED_BY`.
- **[NEW]** `REGIE_MESSAGE` (Server → Client, **`admin` + `anim`**) — état complet du message.
  Payload `{ACTIVE, TEXT, SENT_AT, CLEARED_BY}`, **aucun champ en `omitempty`** (même règle que
  `GameState` : un `ACTIVE:false` omis laisserait la tablette afficher un message déjà effacé).
  Première action sortante partagée par `admin` et `anim` à l'exclusion de tous les autres types.
- **[CHANGED]** Liste blanche entrante (#154) — deux entrées ajoutées à la map, **sans toucher au
  mécanisme** `IsActionAllowed` ni au point d'accroche dans `handleWebMessage`, conformément à la
  conception de #154.
- **[CHANGED]** `contracts/websocket-endpoints.md` §"Filtres de diffusion par type" — ligne
  `REGIE_MESSAGE` ajoutée (`admin` ✓, `anim` ✓, tous les autres —).
- **[UNCHANGED]** `GameState` — **aucun champ ajouté**. L'état du message vit dans `App`, en mémoire
  vive, hors moteur (même nature et même discipline mono-goroutine que `a.currentCreditPoints`).
- **[UNCHANGED]** Moteur (`engine.go`) — aucune transition, aucune garde. La messagerie est
  orthogonale à la machine à états : **aucune transition de jeu n'efface le message**, y compris
  `NEW_GAME` et `RAZ` (décision D5).

Détail complet et décisions D1–D6 : `contracts/websocket-actions.md` §"Messagerie régie".

> **Limites connues, délibérément assumées** : (a) un redémarrage serveur efface le message actif —
> conséquence directe de « pas d'historique persistant » ; (b) avec plusieurs tablettes, le premier
> animateur qui acquitte fait disparaître le message chez les autres — modèle « un message, un
> acquittement », le comptage par tablette a été explicitement écarté au GATE 1.5.

### #168 — Note d'explication/justification

- **[NEW]** `Question.EXPLANATION` (string, `omitempty`) — texte libre, longueur non bornée.
- **[NEW]** `POST /questions` — champ de formulaire `explanation`.
- **[UNCHANGED]** **Aucun sérialiseur, aucun filtrage serveur** (décision GATE 1.5, option O1). Le
  champ transite vers `tv` et `vplayer` exactement comme `ANSWER`/`QCM_CORRECT` le font déjà. La
  décision #155 « aucun `SerializeForAnim` » (`ws-payload-serialization.md` §"Justification")
  **reste intacte** — c'était l'alternative envisagée, et elle est écartée : `GET /questions` étant
  public et sans authentification, un filtrage WebSocket n'aurait fermé aucune fuite réelle. La
  garantie est **d'affichage** (aucun composant hors `/anim` ne lit le champ, couvert par un test de
  non-affichage), pas de confidentialité.
- **[UNCHANGED]** `NEXT_QUESTION` — la projection réduite (`ID, QUESTION, CATEGORY, TYPE, POINTS,
  TIME`) n'est **pas** étendue : la note concerne la question en cours, pas la suivante.
- **[UNCHANGED]** Import/export — **aucun code CSV n'existe dans le projet** (vérifié sur tout le Go
  et tout le frontend) ; l'hypothèse « mettre à jour l'import/export CSV » de l'issue #168 est
  caduque et hors périmètre. L'export/import de quiz est un TAR opaque, insensible aux champs.
- **[UNCHANGED]** Persistance — additif, `omitempty`, **aucune migration** : les 85 `question.json`
  existants restent inchangés octet pour octet.

Détail : `contracts/models.md` §"`EXPLANATION`", `contracts/http-endpoints.md` §`POST /questions`.

---

## [20260817-3] — Les 5 actions de conduite MEMOTION autorisées à l'animateur (#160, `/anim`)

> Issue #160 · Branche `feature/anim-question-display` · Contrat posé **avant** implémentation
> (contract-first) · Plan : `_work/reports/plan-20260817-160500.md`

Dernière issue du milestone #24 (Interface Animateur). Même diagnostic que #159, appliqué au mode
MEMOTION : **l'état MEMOTION atteint déjà `/anim`** — tous les handlers `handleMotion*`
(`cmd/server/main.go:1985-2147`) appellent `broadcastUpdate()`, qui vise `ClientTypeAnim` depuis
#162, et `SerializeForWebClient` ne filtre **aucun** champ `MEMOTION_*` ni `MOTION_CARDS`. Aucun
bug de diffusion, aucun sérialiseur à créer, aucun champ `GameState` à ajouter.

Le blocage est **exclusivement entrant** : la liste blanche (#154) réserve les cinq actions de
conduite à `admin` (`MEMOTION_FLIP/STOP_TIMER/REVEAL/DONE`) et à `tv` (`MEMOTION_SELECT`, envoyée
depuis l'aperçu régie en iframe). Sans iframe sur la tablette, l'animateur n'a aucun chemin.

- **[CHANGED]** Liste blanche entrante — `MEMOTION_SELECT` accepte désormais `ClientTypeAnim`, **en
  plus** de `ClientTypeTV` (inchangé). `admin` reste ❌, comme avant.
- **[CHANGED]** Liste blanche entrante — `MEMOTION_FLIP`, `MEMOTION_STOP_TIMER`,
  `MEMOTION_REVEAL`, `MEMOTION_DONE` acceptent désormais `ClientTypeAnim`, **en plus** de
  `ClientTypeAdmin` (inchangé).
- **[UNCHANGED]** `MEMOTION_SET_TEAMS` — reste `admin` uniquement. Le choix des équipes
  participantes reste en régie (périmètre explicite de l'issue #160), strictement parallèle à
  `MEMORY_SET_TEAMS` en #159.
- **[UNCHANGED]** Payloads des 5 actions — `{CARD_ID}`, `{}`, `{}`, `{}`, `{CARD_ID, WINNER_TEAM}`
  inchangés, aucun champ ajouté ni renommé.
- **[UNCHANGED]** `GameState` — aucun champ ajouté ; les 7 champs `MEMOTION_*` existent depuis
  v5.0.0 et transitent déjà sur `/ws/anim`. `omitempty` jamais modifié.
- **[UNCHANGED]** Moteur — aucune garde ajoutée, aucune transition modifiée. Les gardes de
  sous-phase existantes s'appliquent telles quelles au nouvel émetteur.
- **[UNCHANGED]** Tableau de diffusion sortante (`contracts/websocket-endpoints.md`) — `UPDATE` et
  `UPDATE_TIMER` atteignent `anim` depuis #162, rien à y changer.

**Aucun changement BREAKING** : ce lot n'ajoute qu'une colonne à la liste blanche. Aucun type de
client ne perd un droit, aucun payload existant ne change de forme.

**Limite connue, délibérément non corrigée** : `Engine.DoneMotionCard` ne contraint pas
`WINNER_TEAM` à valoir `MEMOTION_CURRENT_TEAM`. La règle « équipe courante ou personne » est une
contrainte d'**interface**, appliquée identiquement par `/admin` et `/anim` — pas une garde moteur.
Voir `contracts/websocket-actions.md` §"Sécurité — Allow-list entrante" pour le détail et le motif
de non-correction.

Contrat détaillé : `contracts/websocket-actions.md` §"Sécurité — Allow-list entrante par
ClientType". Machine à états : `docs/GAME_STATE_MACHINE.md` §"Type de jeu MEMOTION".

---

## [20260817-1] — Conformité participants PREPARE↔READY (#172, modes MEMORY/MEMOTION)

> Issue #172 · Branche `feature/anim-question-display` · Commits `1c43e31`, `c6b4e70`, `1f767d3`, `61040ff`

Deux critères indépendants conditionnent désormais la transition PREPARE → READY pour **tous** les modes :
1. **Buzzers physiques prêts** (condition préexistante, inchangée : tous répondent PONG)
2. **Sélection de participants conforme** (nouveauté #172 : règles par type de question)

**AUCUN changement de contrat WebSocket ni de payload** : les champs `MEMORY_PARTICIPATING_TEAMS` et `MEMOTION_PARTICIPATING_TEAMS` existaient déjà, ils deviennent simplement des prérequis normatifs de passage en `READY`.

- **[UNCHANGED]** `GameState` — aucun champ ajouté, `omitempty` jamais modifié
- **[UNCHANGED]** Actions WebSocket (`internal/protocol/messages.go`) — aucune action ajoutée ni modifiée
- **[UNCHANGED]** Transitions de phase — 9 valeurs de `Phase` inchangées
- **[NEW]** Règle moteur : `Engine.Start()` refuse `phase != READY` (verrou de sécurité, transparente côté WebSocket)
- **[NEW]** Règle moteur : retour `READY → PREPARE` si conformité cesse d'être vraie (transactionnel, réévalué à chaque sélection)

**Conformité par mode** (voir `docs/GAME_STATE_MACHINE.md` pour le détail) :
- MEMORY SOLO : exactement 1 équipe — `len(MEMORY_PARTICIPATING_TEAMS) === 1`
- MEMORY multi (CHACUN_SON_TOUR, TANT_QUE_JE_GAGNE) : au moins 2 — `len(...) >= 2`
- MEMOTION : au moins 1 — `len(MEMOTION_PARTICIPATING_TEAMS) >= 1`
- SPEEDY/QCM/ARDOISE/Type inconnu : permissif (défaut) — aucun prérequis nouveau
- **Défaut sûr** : type de jeu inconnu passe toujours (jamais bloquer sans le savoir)

Contrat détaillé : `contracts/game-state.md` §"Prérequis de Passage PREPARE → READY", `docs/GAME_STATE_MACHINE.md` §"Retour Arrière READY → PREPARE", `docs/GAME_STATE_MACHINE.md` §"Verrou de phase sur `Engine.Start()`".
Plan : `_work/reports/plan-20260817-122307.md`.

---

## [20260817-2] — Correction visuelle indicateur équipe active (#173, `/anim`)

> Issue #173 · Commit `df2930e`

- **[CHANGED]** `AnimTeamCard.css` — le liseré vert (`outline-color: --success`) qui se fondait dans une carte d'équipe elle-même verte est remplacé par un double anneau blanc/quasi-noir (`box-shadow`) + ombre portée renforcée. Contraste de luminance garanti indépendamment de la teinte de l'équipe.
- **[UNCHANGED]** Aucun changement de contrat WebSocket, aucun champ, aucune action
- **[UNCHANGED]** `AnimTeamCard.jsx` — seulement le CSS modifié, pas de changement JSX ni de props

Correction cosmétique, zéro impact opérationnel.

---

## [20260816-3] — `FLIP_MEMORY_CARD` autorisé à l'animateur (#159, mode MEMORY)

> Investigation #159. Contrairement à ce que la lecture du tableau de diffusion laissait craindre
> (`FLIP_MEMORY_CARD` et `MEMORY_SET_TEAMS` marqués ✗ pour l'animateur), **l'état MEMORY atteint
> déjà `/anim`** : `handleFlipMemoryCard` appelle `broadcastUpdate()`, qui vise tous les types de
> client, `ClientTypeAnim` compris depuis #162. Les ✗ du tableau portent sur l'**écho de l'action
> sous son propre nom**, pas sur l'`UPDATE` qui transporte l'état — même nuance que pour
> `TEAM_POINTS`/`BUMPER_POINTS`, déjà documentée. **Aucun bug de diffusion, à la différence de
> #158.**
>
> Le blocage réel est **entrant** : la liste blanche (#154) accorde `FLIP_MEMORY_CARD` à `tv` et
> `vplayer` seulement (`inbound_allowlist.go:125`). La régie contourne en retournant les cartes
> depuis son aperçu TV en iframe, qui est une connexion `tv` ; sans iframe sur la tablette,
> l'animateur n'a aucun chemin.

- **[CHANGED]** Liste blanche entrante : `FLIP_MEMORY_CARD` accepte désormais `ClientTypeAnim`, en
  plus de `tv` et `vplayer`. Une seule entrée de map modifiée, aucun changement du mécanisme
  `IsActionAllowed` — conformément à la conception de #154.
- **[INCHANGÉ] `admin`** reste ❌ sur cette action : la régie n'en a jamais eu besoin en direct.
- **[INCHANGÉ] `MEMORY_SET_TEAMS`** reste `admin` uniquement — le choix des équipes participantes
  demeure à la régie (périmètre explicite de #159). Conséquence assumée : un animateur seul ne peut
  pas démarrer une partie MEMORY multi-équipes.
- **Aucun BREAKING**, aucune action nouvelle, aucun champ de payload ajouté ou modifié, aucune
  diffusion nouvelle. Le garde-fou de phase du moteur (`Engine.FlipMemoryCard` refuse hors
  `STARTED`) s'applique inchangé à ce nouvel émetteur.
- **Élargissement de capacité** pour `anim`, à lire comme tel : le retournement modifie l'état de
  jeu. Il est cohérent avec le périmètre « conduite en direct » déjà accordé (START/STOP/REVEAL/
  READY, TEAM_POINTS) et reste borné par le moteur.

Contrat détaillé : `contracts/websocket-actions.md` §"Sécurité — Allow-list entrante".
Plan : `_work/reports/plan-20260816-211851.md`.

---

## [20260816-2] — `AWARDED_TEAMS` : crédit synchronisé entre animateurs (#170, GATE 2 A2)

> Arbitrage utilisateur : l'état « équipe déjà créditée » ne peut pas rester local à la tablette.
> Il doit être diffusé à tous les animateurs (confirmation du crédit, montant compris) et bloquer
> un second crédit sur la même équipe, que le premier vienne d'une autre tablette ou de la régie.
>
> **Question de l'utilisateur : réutiliser un historique existant plutôt que d'inventer un état ?
> Réponse : oui, il existe et il suffit.** `Engine.history` (`AddGameEvent`, persisté par
> `SaveHistory`, exposé par `GET /history`, consommé par le PALMARÈS) enregistre déjà, depuis
> `handleTeamPoints` **et** `handleBumperPoints`, un `GameEvent{EventType: "POINTS_AWARDED",
> QuestionID, TeamName, Points, Timestamp}` — quelle que soit l'interface d'origine du crédit.

- **[NEW]** Action `AWARDED_TEAMS` (Server→Client, `ClientTypeAnim` **exclusif**) — équipes déjà
  créditées pour la question courante, avec la somme des points et l'horodatage du premier crédit.
  Diffusée sur `TEAM_POINTS`, `BUMPER_POINTS`, `READY`, `NEW_GAME`, `RAZ` et au HELLO d'un
  animateur ; **jamais** sur le chemin de `broadcastUpdate` (même discipline que `NEXT_QUESTION` —
  un parcours d'historique par tick de chronomètre grandirait avec la partie).
- **[AUCUN nouvel état]** — le payload est une **projection** de l'historique existant, pas un
  champ de `GameState` supplémentaire. Aucune structure persistée n'est créée ni modifiée.
- **Filtre `Timestamp >= GameState.GameTime` obligatoire** : l'historique n'est purgé qu'à
  `NEW_GAME`/`RAZ`, pas entre deux questions. Sans ce filtre, **rejouer une question déjà créditée
  la laisserait bloquée indéfiniment**.
- **Regroupement par `TeamName`, pas `WinnerID`** : `WinnerID` porte une MAC quand le crédit vise un
  joueur ; `TeamName` est toujours renseigné. Une équipe créditée via l'un de ses joueurs compte
  donc comme créditée.
- **[INCHANGÉ] `/admin`** : non destinataire, aucune garde ajoutée. Constat vérifié — il n'existe
  aujourd'hui **aucune** garde de double-crédit, ni dans `GamePage.jsx` (bouton ARDOISE
  inconditionnel) ni dans `Engine.UpdateTeamScore`. Le blocage est une règle de l'interface
  animateur seule, appliquée côté client.
- **Aucun BREAKING** : action nouvelle, aucun champ retiré ni renommé, aucun autre type de client
  concerné. L'allow-list entrante (#154) est inchangée — le crédit continue de passer par
  `TEAM_POINTS`, déjà autorisée à l'animateur.
- **⚠️ `TEAMS[].POINTS` peut valoir `0`, et un montant nul est un verrou valide** — le refus d'une
  réponse (#170, geste « 0 pt ») est un crédit ordinaire à montant nul, pas « pas encore traité » :
  il produit une entrée `TEAMS[]` comme tout autre crédit. **Un client ne doit jamais tester la
  présence d'un verrou par la véracité du montant** (`if (points)` est faux pour un refus en JS,
  `0` étant falsy) mais par la **présence de l'entrée** dans `TEAMS[]`. Voir
  `contracts/websocket-actions.md` §"Animateur" → `AWARDED_TEAMS` §"⚠️ `POINTS` peut valoir `0`".

Contrat détaillé : `contracts/websocket-actions.md` §"Animateur" → `AWARDED_TEAMS` ;
`contracts/websocket-endpoints.md` (ligne du tableau de diffusion).
Plan : `_work/reports/plan-20260816-125123.md` (plan consolidé final, fait foi — remplace la
référence `plan-20260816-171200.md` pour le volet crédit synchronisé, conservée pour ARDOISE seul).

---

## [20260816-1] — Diffusion de la frappe ARDOISE à l'animateur (#158)

> Investigation #158 : le champ `GAME.ARDOISE_ANSWERS` atteint bien `/ws/anim` (aucun filtrage par
> `SerializeForWebClient`), mais l'`UPDATE` déclenché par la frappe des joueurs ne visait que la
> régie — le coalesceur `ARDOISE_INPUT` (#129 T2.1/T2.2) appelle
> `broadcastUpdateTo(server.ClientTypeAdmin)`. Une tablette `/anim` aurait donc affiché une liste de
> copies figée pendant toute la frappe, jusqu'au prochain changement de phase.

- **[CHANGED]** L'`UPDATE` coalescé déclenché par `ARDOISE_INPUT` cible désormais
  `ClientTypeAdmin` **et** `ClientTypeAnim`. Aucun changement de payload, aucun champ ajouté :
  seule la liste des destinataires change.
- **Aucun impact** sur `/ws/tv`, `/ws/player`, `/ws/buzzer` : ils n'étaient pas destinataires de
  cette diffusion et ne le deviennent pas.
- **Aucun BREAKING**, aucune action nouvelle, aucune modification de l'allow-list entrante (#154) :
  le crédit ARDOISE utilise `TEAM_POINTS`, déjà autorisée à l'animateur depuis #155.
- **Note de vigilance ajoutée au contrat** (`websocket-endpoints.md`) : même famille de défaut que
  #162, à un étage différent — là c'était la fonction de diffusion qui ignorait le type, ici c'est
  un appelant qui ne le demande pas. Tout nouvel appel à `broadcastUpdateTo` doit énumérer
  explicitement les types concernés ; l'oubli est silencieux.

Contrat détaillé : `contracts/websocket-endpoints.md` §"Filtres de diffusion par type",
complément 2026-08-16. Plan : `_work/reports/plan-20260816-102900.md`.

---

## [20260815-3] — Correction de la note #163 sur `ws-payload-serialization.md` (#166)

> Entrée **documentaire uniquement** — aucun BREAKING, aucun NEW, aucun CHANGED fonctionnel.
> Aucun payload modifié.

- **[DOC]** `ws-payload-serialization.md` §"Clarification (#163 → révisée #166)" : la note posée
  par #163 (« la retenue jusqu'à `REVEALED` est une garde de rendu côté client ») est devenue
  trompeuse depuis #166 — il n'y a plus de retenue. La réponse (`QCM_CORRECT`/`ANSWER`, déjà dans
  le payload dès #155/#156, constat inchangé) est désormais **rendue en permanence** dans
  `AnimAnswerZone.jsx`, floutée jusqu'à `REVEALED`, nette ensuite — un changement de présentation,
  pas de filtrage. Section corrigée pour refléter le composant et le mécanisme actuels ; risque de
  confidentialité renforcé en conséquence (la réponse est désormais physiquement à l'écran, pas
  seulement dans le payload) — même conclusion : aucun filtrage serveur, tablette à ne pas exposer
  au public.

---

## [20260815-2] — `NEXT_QUESTION` pointe la première question quand aucune n'est en cours (#166, GATE 2 D2)

> Arbitrage utilisateur au GATE 2 : le bouton « À suivre » de `/anim` devenant permanent, il doit
> proposer la **première question du quiz** en `NEW_GAME` / `ENROLL` plutôt qu'un état vide — c'est
> le point d'entrée de la partie depuis la tablette, sans passer par la régie.

- **[CHANGED]** Règle de calcul §1 de `NEXT_QUESTION` : « aucune question courante → payload vide »
  devient « aucune question courante → première question jouable de la liste triée ». En pratique,
  suppression de la sortie anticipée `state.Question == nil` dans `getNextQuestionPayload` : la
  boucle démarre alors à l'indice 0, chemin déjà emprunté quand la question courante ne figure plus
  dans la liste (règle §3). Aucun mécanisme nouveau.
- **[CHANGED]** ⚠️ **Parité stricte avec `GamePage.jsx` (`nextUnplayedQuestion`) rompue sur ce seul
  cas**, délibérément. La régie continue de n'afficher aucun bouton « à suivre » sans question
  courante (`GamePage.jsx:239`) ; `/anim` en affichera un. La parité reste la règle pour tous les
  autres cas — tri, position de départ, statuts exclus, absence de bouclage. Écart nommé au contrat
  pour qu'il ne soit pas relu plus tard comme une régression.
- **Aucun impact** sur `/ws/admin`, `/ws/tv`, `/ws/player`, `/ws/buzzer`.

Contrat détaillé : `contracts/websocket-actions.md` §"Animateur" → `NEXT_QUESTION`, règle §1.
Plan révisé : `_work/reports/plan-20260815-144925.md` (révision 5, fait foi).

---

## [20260815-1] — Progression dans le quiz sur `NEXT_QUESTION` (#166)

> Réorganisation de la zone contexte de `/anim` (#166) : la ligne méta doit afficher « 7/12 ».
> Ni le rang de la question courante ni le total ne sont connus de `/anim` — la liste `QUESTIONS`
> ne lui est délibérément pas diffusée. Les deux valeurs sont en revanche **déjà calculées** par
> `getNextQuestionPayload` (`main.go:4448` — tri complet de la liste, localisation de la question
> courante) puis jetées : elles sont exposées plutôt que recalculées ailleurs.

- **[NEW]** `NEXT_QUESTION.CURRENT_POSITION` (int, 1-based) — rang de la question **courante** dans
  la liste triée. `0` si aucune question courante ou si elle ne figure plus dans la liste.
- **[NEW]** `NEXT_QUESTION.TOTAL_QUESTIONS` (int) — nombre total de questions du quiz.
- **[CHANGED]** Sémantique du payload vide — **non rétrocompatible pour un consommateur qui
  supposait « tout ou rien »**, sans être BREAKING au sens du transport (aucun champ retiré,
  aucun renommage, aucun type modifié) : `CURRENT_POSITION` et `TOTAL_QUESTIONS` sont renseignés
  **même en l'absence de question suivante**. Un client ne peut donc plus déduire « plus de
  question suivante » d'un payload globalement vide ; il doit tester l'absence d'`ID`.
  `useWebSocket.js` le fait déjà (`setNextQuestion(MSG?.ID ? MSG : null)`) — aucun consommateur
  existant n'est cassé, mais la nuance est actée ici pour les suivants.
- **[CHANGED]** La règle §1 de calcul (« aucune question courante → payload vide ») ne court-circuite
  plus `loadQuestions()` : le total doit être connu même sans question courante. Surcoût limité aux
  déclencheurs `NEW_GAME` et HELLO. **L'interdit de calcul sur le chemin de `broadcastUpdate`
  (lecture disque par tick de timer) reste entier** — c'est la raison d'être de cette action
  dédiée, elle n'est pas relâchée.
- **Aucun impact** sur `/ws/admin`, `/ws/tv`, `/ws/player`, `/ws/buzzer` : `NEXT_QUESTION` reste
  exclusive à `ClientTypeAnim`.

Contrat détaillé : `contracts/websocket-actions.md` §"Animateur" → `NEXT_QUESTION`.
Plan : `_work/reports/plan-20260815-112949.md`.

---

## [20260814-1] — Clarification documentaire `ws-payload-serialization.md` (#163)

> Entrée **documentaire uniquement** — aucun BREAKING, aucun NEW, aucun CHANGED fonctionnel.
> Aucun fichier `contracts/*` de fond modifié, aucun sérialiseur touché.

- **[DOC]** `ws-payload-serialization.md` §"Clarification (#163)" : précise que `QCM_CORRECT` et
  `ANSWER` atteignent `/anim` dès le chargement de la question (comme TV/VPlayer), et que la
  retenue jusqu'à la phase `REVEALED` sur `/anim` est une garde de rendu **côté client**
  (`AnimQcmOptions.jsx`, `AnimPage.jsx`), pas un filtrage serveur. Comportement préexistant depuis
  #155/#156 (risque R3 du plan #163/#164), non modifié par #163 — seulement rendu explicite au
  moment où #163 en dépend visuellement (affichage de la bonne réponse et de la réponse hors QCM).

---

## [20260813-3] — Synchronisation live du montant crédité `/anim` (code review MAJEUR-1, #155/#156)

> Correctif suite revue de code (`_work/reports/code-reviewer-20260813-120457.md` MAJEUR-1,
> arbitrage utilisateur relayé par le teamleader) : `/anim` créditait `question.POINTS` brut alors
> que `/admin` crédite `pointsInput`, un état React local ajustable à tout moment après la
> sélection de la question (ex. manche bonus) — deux montants différents pour la même question
> selon l'interface utilisée pour créditer, silencieusement.

- **[NEW]** Action `SET_CREDIT_POINTS` (Client→Server, `admin` uniquement) — l'admin transmet son
  `pointsInput` ajusté au serveur. Absente avant ce lot : `START` transportait déjà `POINTS` dans
  son payload WS côté frontend, mais `protocol.StartPayload` ne l'a jamais décodé (champ
  silencieusement ignoré) — aucune autre voie n'existait pour que le serveur connaisse cette
  valeur.
- **[NEW]** Action `CREDIT_POINTS` (Server→Client, `ClientTypeAnim` exclusif) — rediffuse le
  montant de base courant. Sur le modèle de `NEXT_QUESTION` (B5) : diffusée sur événements
  explicites (`SET_CREDIT_POINTS`, `READY`, `NEW_GAME`, HELLO ciblé), jamais recalculée sur le
  chemin de `broadcastUpdate` — bien que, contrairement à `NEXT_QUESTION`, aucune lecture disque ne
  soit en jeu ici (valeur en mémoire, pas `loadQuestions()`).
- **[CHANGED]** Valeur par défaut : réinitialisée à `question.POINTS` (repli `1`) à chaque `READY`
  — même règle que `pointsInput` côté `GamePage.jsx` (`handleQuestionSelect`).
- **Hors périmètre de ce correctif** (documenté explicitement dans `websocket-actions.md`
  §"Animateur", pas seulement passé sous silence) :
  - QCM/MEMORY : `CREDIT_POINTS` transmet le montant de **base**, pas le montant final calculé par
    `resolvePointsAward` (pénalités/score spécifiques au type) — sans conséquence tant que ces
    types restent hors périmètre `/anim` (tranche SPEEDY #155/#156 uniquement).
  - `TIME` (durée du chrono) : même famille de problème identifiée par la revue sur
    `AnimPage.jsx`'s `handleStart`, non traitée par ce correctif (arbitrage explicite — impact
    jugé moindre, corrigeable en cours de manche via `PAUSE`).
- **Coordination frontend requise** (dev-frontend, dispatché séparément) : `GamePage.jsx` doit
  émettre `SET_CREDIT_POINTS` sur changement de `pointsInput` (debounced) ; `AnimPage.jsx` doit
  consommer `CREDIT_POINTS` au lieu de lire `question.POINTS` directement dans le calcul de
  `creditAmount`. Le JSDoc de `resolvePointsAward` (qui affirme aujourd'hui « un seul montant
  possible dans les deux interfaces », vrai seulement une fois ce câblage fait) est à corriger à ce
  moment-là — fichier frontend, hors périmètre backend de ce lot.

---

## [20260813-2] — Batch 1 backend #155/#156 : implémentation B1-B6 + correction NEXT_QUESTION

> Suite du Batch 0 ci-dessous — implémentation backend (`internal/server/websocket.go`, `http.go`,
> `inbound_allowlist.go`, `internal/protocol/messages.go`, `cmd/server/main.go`). Version
> `6.2.0.0`.

- **[FIXED]** `websocket-actions.md` §"Animateur" NEXT_QUESTION, règle de calcul : la formulation
  du Batch 0 (« première question dont STATUS ∉ {...} ») était une approximation qui omettait deux
  comportements réels de `GamePage.jsx`'s `nextUnplayedQuestion` : (1) aucune question courante ⇒
  payload vide d'office, sans chercher dans la liste ; (2) la recherche se fait **strictement
  après la position de la question courante** dans l'ordre trié, jamais « n'importe laquelle de
  disponible dans la liste entière », et ne boucle jamais vers le début. Corrigé après lecture
  ligne à ligne du JS (implémentation B5, `cmd/server/main.go` `getNextQuestionPayload`). Aucun
  changement de payload ni de déclencheurs, uniquement la précision de la règle documentée.
- **[NEW]** B1-B6 implémentées telles que contractées en Batch 0 : `ClientTypeAnim` +
  `/ws/anim` + `serializeForClientType` (B1) ; `ANIM_COUNT` (B2) ; allow-list `anim` pour
  HELLO/START/STOP/PAUSE/CONTINUE/REVEAL/READY/BUMPER_POINTS/TEAM_POINTS (B3) ; `QUESTIONS` gaté
  admin-only au HELLO (B4) ; `NEXT_QUESTION` (B5) ; log régie `INFO` sur toute action animateur
  acceptée (B6, distinct du `WARN` de rejet #154).
- **Non impacté** : aucun changement de payload par rapport au Batch 0 — uniquement la précision
  de la règle de calcul NEXT_QUESTION et l'implémentation du reste tel que contracté.

---

## [20260813] — Interface Animateur — socle #155 + SPEEDY #156 (Batch 0, contrats)

> Milestone v6.2.x — Interface Animateur (#24), cible **6.2.0.0**. Batch 0 (contrats, avant tout
> code) du plan `_work/reports/plan-20260813-092950.md` (rév. 1) et
> `_work/reports/plan-20260813-094321.md` (rév. 2 — #156 SPEEDY intégrée au même lot). #154
> (allow-list entrante, `IncomingMessage.ClientType`, sérialisation par type) est le socle
> technique direct de ce lot — aucune plomberie n'est recréée, uniquement étendue.

- **[BREAKING]** Disparition de l'alias SPA `/anim` → `/admin`. La route `/anim` cesse de servir
  `GamePage` (pleins droits régie) et sert désormais la nouvelle page animateur (`AnimPage.jsx`,
  #155 F4), connectée sur le nouvel endpoint `/ws/anim` avec le `ClientType` réduit `anim`.
  `/anim/quiz`, `/anim/settings`, `/anim/logs` (sous-routes admin dupliquées sous ce préfixe) ne
  résolvent donc plus vers la régie. `/admin/*` est strictement inchangée. Voir
  `contracts/websocket-endpoints.md` §"Endpoints WebSocket" et le détail frontend F2 du plan.
- **[NEW]** Endpoint `/ws/anim` (`ClientType` `"anim"`, D1) — `contracts/websocket-endpoints.md`.
- **[NEW]** `ClientTypeAnim` ajouté à `serializeForClientType` (`internal/server/websocket.go`) →
  route vers `SerializeForWebClient` (même payload que TV/VPlayer, aucun sérialiseur dédié créé) —
  décision et justification complètes dans `contracts/ws-payload-serialization.md`
  §"Animateur". ⚠️ Piège identifié par le plan (§0.2) : le `default:` de cette fonction retourne
  aujourd'hui `SerializeForAdmin()` — un type non explicitement ajouté au `switch` reçoit le
  payload admin complet par défaut. Première ligne de code du lot (tâche B1), avec test dédié.
- **[NEW]** Action `NEXT_QUESTION` (Server→Client, exclusive à `ClientTypeAnim`) — question
  suivante calculée côté App (règle identique à `GamePage.jsx:210-220`, tri `ORDER`/`ID` puis
  premier statut jouable), diffusée sur événements explicites (jamais sur le chemin de
  `broadcastUpdate`, pour éviter une lecture disque par tick). Détail complet
  (payload, déclencheurs, règle de calcul) : `contracts/websocket-actions.md` §"Animateur".
- **[NEW]** Lignes `anim` de l'allow-list entrante (#154) : `HELLO` ; `START`/`STOP`/`PAUSE`/
  `CONTINUE`/`REVEAL`/`READY` ; `BUMPER_POINTS`/`TEAM_POINTS` — périmètre "conduite en direct"
  du cadrage (`_work/reports/plan-20260812-141735.md` §1). Ajout d'entrées uniquement dans
  `internal/server/inbound_allowlist.go`, aucun changement de mécanisme (`IsActionAllowed`,
  `IsSetClientTypeAllowed` inchangées). Détail : `contracts/websocket-actions.md` §"Sécurité —
  Allow-list entrante par ClientType".
- **[NEW]** Champ `ANIM_COUNT` dans `ClientsPayload` (`internal/protocol/messages.go`) — nombre
  de clients animateur connectés, affiché en badge Navbar régie (D2, frontend F3). `CLIENTS`
  reste diffusé à `admin` seul, comportement inchangé.
- **[CHANGED]** `sendStateToClient` (HELLO) : le bloc `QUESTIONS` (`cmd/server/main.go`), envoyé
  jusqu'ici sans condition de type, est gaté `admin`-only — alignement sur `broadcastQuestions`,
  déjà `admin`-only en continu. **Effet de bord voulu** : TV et VPlayer cessent de recevoir
  `QUESTIONS` au HELLO (ils ne le recevaient déjà plus ensuite). `CONFIG_UPDATE` reste gaté
  Admin+TV (politique #154 E1 inchangée) — `anim` en est donc exclu par construction, sans
  modification supplémentaire. Détail : `contracts/websocket-endpoints.md` §"Filtres de diffusion
  par type".
- **[FIXED]** (à l'occasion de cette relecture) `contracts/websocket-endpoints.md` §"Filtres de
  diffusion par type" indiquait `CONFIG_UPDATE` reçu par VPlayer (✓) — inexact depuis #154
  (v6.1.4) : `sendStateToClient` restreint `CONFIG_UPDATE` à Admin+TV. Corrigé.
- **Non impacté par ce Batch (contrats seuls, aucun code)** : les endpoints/actions existants ne
  changent pas de comportement pour `admin`/`tv`/`vplayer`/`buzzer`. Le mécanisme d'allow-list
  (#154) n'est pas modifié, uniquement étendu par de nouvelles entrées.

---

## [20260812] — Allow-list entrante WebSocket par ClientType (#154, sec)

> Vulnérabilité préexistante découverte par `planner` pendant le cadrage de l'Interface
> Animateur (#110) : le serveur distinguait déjà les types de client WebSocket (`admin`/`tv`/
> `vplayer`) en **sortie** (sérialiseurs `SerializeForAdmin`/`SerializeForWebClient`/
> `SerializeForVPlayer`), mais le dispatch **entrant** (`handleWebMessage`) ne consultait jamais
> le type du client émetteur — un client connecté sur `/ws/tv` ou `/ws/player` pouvait envoyer
> n'importe quelle action (START/STOP/RAZ/DELETE/NEW_GAME/BUMPER_POINTS...) et le serveur
> l'exécutait comme si un admin l'avait envoyée. **Non-BREAKING** pour tout client legitime
> (admin/tv/vplayer n'envoyant que les actions déjà documentées pour son propre rôle) ; **BREAKING**
> uniquement pour un client hors-contrat qui dépendait de ce trou (aucun cas légitime identifié).

- **[NEW]** `internal/server/inbound_allowlist.go` — `IsActionAllowed(action, clientType)` (map
  statique action → types autorisés, deny-by-default) et `IsSetClientTypeAllowed(currentType)`
  (SET_CLIENT_TYPE a sa propre règle : dépend du type COURANT, pas d'une liste fixe). Voir
  `contracts/websocket-actions.md` §"Sécurité — Allow-list entrante par ClientType" pour la table
  complète.
- **[NEW]** `protocol.IncomingMessage.ClientType` (string) — porte le type du client émetteur,
  peuplé par `websocket.go`'s `readPump` directement depuis `WebSocketClient.Type` (pas de lookup
  par `ClientID` a posteriori : évite la fenêtre de course documentée sur `h.register <-`).
- **[CHANGED]** `cmd/server/main.go` `handleWebMessage` — rejette (log `WARN`, aucun effet de
  bord) toute action hors allow-list avant dispatch.
- **[CHANGED]** `handleSetClientType` — n'accepte plus SET_CLIENT_TYPE que d'un client dont le
  type courant est `admin` (ferme l'auto-promotion en admin qu'un type inconnu déclenchait
  silencieusement avant, E3).
- **[FIXED]** E1 — `sendStateToClient` (HELLO) sérialise désormais par type (`SerializeForAdmin`
  vs `SerializeForWebClient`) au lieu du payload admin complet non filtré ; `CONFIG_UPDATE` n'est
  plus envoyé qu'à `admin`/`tv` à la connexion (aligné sur la politique déjà appliquée par
  `broadcastConfigUpdate` en continu).
- **[FIXED]** E2 — `WebSocketHub.GetClientCounts` : un type de client non reconnu ne compte plus
  par défaut comme admin.
- **[FIXED]** E4 — `WebSocketHub.BroadcastToTypes` sérialise désormais une fois par type demandé
  (au lieu d'une fois globalement) — sans effet observable aujourd'hui (aucun sérialiseur ne
  réduit de contenu hors `ActionUpdate`), mais ferme l'incohérence structurelle pour une future
  action sensible au type (réutilisable par #155).
- **Non impacté** : aucun endpoint HTTP, aucun format de payload existant (seuls certains clients
  cessent de RECEVOIR ou d'ÉMETTRE certains messages — le contenu des messages qu'ils reçoivent
  légitimement est inchangé).

### Corrections post-revue (v6.1.4.1, même cycle)

> `code-reviewer` a refusé la première livraison (2 critiques). Corrections ciblées, pas de
> reprise de conception — voir `_work/reports/code-reviewer-20260812-160150.md`.

- **[FIXED]** BUTTON et PONG étaient classées admin-only par erreur — ce sont en réalité les
  actions de gameplay réel du VJoueur (`VPlayerPage.jsx` : PONG = handshake de disponibilité en
  PREPARE, BUTTON = l'appui sur le buzzer). Corrigé en `{admin, vplayer}` dans
  `inbound_allowlist.go` ; table `websocket-actions.md` mise à jour. L'audit frontend initial
  s'appuyait sur les noms de fonctions wrapper (`simulateButton`/`simulatePong`) et avait manqué
  l'appel direct `sendMessage('BUTTON'/'PONG', ...)` de `VPlayerPage.jsx`, hors de tout wrapper
  nommé — méthodologie corrigée pour un grep de la chaîne d'action littérale.
- **[FIXED]** Race de données confirmée sur `WebSocketClient.Type` (même champ, même fichier que
  #133) : `readPump` lisait `c.Type` sans protection alors que `SetClientType` l'écrit sous
  verrou depuis la goroutine de dispatch. Nouvelle méthode `(*WebSocketClient) TypeSnapshot()`
  (verrou partagé), utilisée pour les deux lectures (`IncomingMessage.ClientType` et la garde
  CANCEL_AI_GENERATION). Portée réelle limitée à la transition `admin → tv/vplayer` sur `/ws`
  legacy (maintien transitoire d'un privilège déjà détenu, pas une élévation) mais race réelle,
  reproduite et vérifiée sous `-race`.
- **[FIXED]** (mineur) Rejet silencieux de CANCEL_AI_GENERATION pour un client non-admin dans
  `readPump` — ajout d'un `LogWarn` symétrique à celui de `handleWebMessage`.

---

## [20260811] — Persistance des métadonnées quiz (#141)

> `GameState` (nom/thème/notes de quiz, publics visés, difficultés, langue, objectif, champs
> masqués sur la TV, plafond de joueurs virtuels) ne survivait à aucun redémarrage serveur —
> constat de `contracts/game-state.md` (v6.1.0) devenu faux par ce changement. **Non-BREAKING** :
> fichier nouveau, aucun changement de protocole WebSocket ni d'endpoint HTTP existant.

- **[NEW]** `data/config/game_state.json` — sous-ensemble persisté de `GameState` (métadonnées
  quiz + plafond de joueurs virtuels), enveloppe versionnée (`format_version`, **premier fichier
  versionné du projet**). Voir `contracts/game-state.md` §"Persistance — game_state.json" pour le
  détail complet (champs inclus/exclus, séquence de démarrage, sémantique NEW_GAME inchangée).
- **[NEW]** `internal/game/state_persistence.go` — `SetStatePath`/`SaveState`/`LoadState`/
  `ClearQuizMeta`, écriture atomique (motif `SaveTeams`/`SaveBumpers`).
- **[CHANGED]** `contracts/game-state.md` §Migration — la non-persistance du `GameState` décrite
  pour v6.1.0 n'est plus vraie ; section réécrite.
- **[CHANGED]** `contracts/http-endpoints.md` — `game_state.json` intégré au flag `history` de
  `/backup-select`/`/reset-select` (même rattachement que `game-config.json`, #150) et à la
  détection par contenu de `/restore`.
- **Non impacté** : aucun payload WebSocket, aucun endpoint HTTP existant, aucune sémantique
  `NEW_GAME` (règle H5 conservée à l'identique — la persistance ne fait que rendre durable un
  comportement déjà vrai en mémoire).

---

## [20260811] — Séparation config système / config de jeu (#150)

> `config.json` mélangeait réglages système (clés API, WiFi, ports) et réglages de jeu
> (délai par défaut, effet néon) dans un seul fichier/endpoint, empêchant de sauvegarder ou
> restaurer les réglages de jeu avec une partie sans embarquer aussi les secrets. Option (b)
> actée par arbitrage utilisateur : scission en deux fichiers/endpoints.
> **[BREAKING]** — migration automatique et idempotente au démarrage, voir
> `contracts/http-endpoints.md` §Migration.

- **[BREAKING]** `GET/POST /config.json` — les sections `game` et `neon_effect` ne sont plus
  acceptées ni retournées ; `POST /config.json` portant encore l'une de ces sections est rejeté
  en `400` avec un message nommant le nouvel endpoint.
- **[BREAKING]** `server-go/config.json` — les sections `game` et `neon_effect` sont déplacées
  vers `data/config/game-config.json` ; migration automatique et idempotente au démarrage
  (ancien format sans `game-config.json` → extraction + migration + journalisation ; les deux
  présents → `game-config.json` fait autorité, sections résiduelles de `config.json`
  supprimées avec avertissement ; aucun des deux → défauts).
- **[NEW]** `GET/POST /game-config.json` — réglages de jeu (délai par défaut, effet néon),
  même sémantique de fusion additive par section que `/config.json`.
- **[NEW]** `data/config/game-config.json` — fichier de réglages de jeu, inclus au
  backup/restore/reset sélectifs (rattaché au flag `history`, voir
  `contracts/http-endpoints.md`) et à la sauvegarde complète (`/fs-backup`, qui archive tout
  `dataDir` sans changement de code).
- **[CHANGED]** `contracts/http-endpoints.md` — correction de la description de
  `GET /game-backup` : archive `dataDir/files` (questions + médias), **pas** la configuration
  — la description précédente était inversée par rapport au code (divergence contrat/code
  détectée en marge de #150, sans lien fonctionnel avec la scission elle-même).
- **Non impacté** : le payload WebSocket `neon_effect` (`CONFIG_UPDATE`,
  `contracts/websocket-actions.md`) est inchangé — seule sa source de lecture, côté serveur,
  change (`config.GetGameSettings()` au lieu de `config.Get()`). Le BREAKING est strictement
  confiné à la surface HTTP et au format des fichiers sur disque.

---

## [20260809] — Validation de clé API par appel réel au fournisseur

> Une clé bien formée mais révoquée/tronquée était acceptée sur le seul contrôle de préfixe
> (`sk-ant-`/`gsk_`) et n'échouait qu'à la première génération, très loin du geste qui l'a
> causée. La validation passe au moment de l'enregistrement, par un appel réel au fournisseur.
> **Aucun [BREAKING]** — endpoint nouveau, champs de config additifs, chemin de génération
> strictement inchangé.

- **[NEW]** `contracts/ai-key-validation.md` — contrat complet (appel de validation, taxonomie
  du résultat, séquence d'enregistrement, sécurité).
- **[NEW]** `POST /api/ai/validate-key` — valide une clé auprès de son fournisseur **sans rien
  persister**. Corps `{provider, api_key?}` ; `api_key` vide ⇒ valide la clé effective stockée
  (variable d'environnement incluse). Réponse `200` portant le verdict dans le corps :
  `result: "valid" | "invalid_key" | "unreachable"`, `http_status`, `detail` assaini.
  `400`/`405`/`413`/`429` réservés aux erreurs de la requête elle-même — **jamais** de `5xx`
  pour un échec fournisseur.
- **[NEW]** `aiProvider.ValidateKey(ctx, cfg, key)` — quatrième méthode de l'abstraction #137,
  qui ne disposait d'**aucun** mécanisme de vérification de connectivité. Appel `GET /v1/models`
  (Anthropic) / `GET /openai/v1/models` (Groq) : coût nul en tokens, préserve le budget 8 000 TPM
  de Groq, isole strictement l'authentification. Timeout dédié **10 s** (et non les 300 s de
  `ai.timeout_seconds`, inutilisables en interactif). Aucune signature existante modifiée.
- **[NEW]** `ai.anthropic_api_key_verified` / `ai.groq_api_key_verified` (bool, persistés,
  retournés par `GET /config.json` — ce ne sont pas des secrets). `true` après enregistrement
  suivi d'une validation réussie, `false` si enregistrement forcé ou clé effacée. Persistés et
  non dérivés : sans cela le badge « ✅ Clé configurée » réapparaîtrait après rechargement pour
  une clé enregistrée de force malgré un refus.
- **[CHANGED]** `contracts/ai-generation.md` §2 / `ai-multi-provider.md` §8 — le contrôle de
  préfixe reste en place, désormais appliqué **en amont** de la validation réseau.
  Sémantique de `POST /config.json` inchangée (les deux nouveaux champs suivent la fusion
  champ-par-champ existante de la section `ai`).

---

## [20260807b] — Fix : schéma JSON rejeté par Groq, discriminator ambigu (issue #142, v6.1.1)

> Bug bloquant confirmé et corrigé — 100% des générations réelles via Groq échouaient,
> quels que soient les paramètres. Cause racine confirmée par appel réel à l'API Groq
> (2026-08-07), pas une hypothèse : voir `ai-multi-provider.md` §7 (amendé) pour le mécanisme
> exact. **Aucun [BREAKING]** — comportement fonctionnel inchangé, seule la structure du schéma
> envoyé à Groq change, et une vérification serveur compense la restriction perdue.

- **[CHANGED]** `contracts/ai-multi-provider.md` §7 — remplace la spéculation précédente
  (`MOTION_CARDS.DIFFICULTY` entier, jamais le vrai problème) par le mécanisme confirmé :
  Groq compte comme candidat discriminant toute propriété `required` + `enum`/`const` **commune
  à toutes les branches** de l'`anyOf`, sans vérifier si l'ensemble de valeurs varie réellement.
  `CATEGORY`/`DIFFICULTY` (identiques dans les 5 branches) et `TYPE` (const distinct) étaient
  candidats ensemble → rejet. `groqProvider.AdaptSchema` retire `enum` de `CATEGORY`/`DIFFICULTY`
  pour Groq uniquement ; `TYPE` devient l'unique discriminant.
- **[CHANGED]** `contracts/ai-generation.md` §5.1 — nouvelle vérification serveur : `DIFFICULTY`
  doit appartenir aux `difficulties` de la requête (compense la restriction `enum` perdue côté
  schéma Groq ; `CATEGORY` avait déjà cette vérification, pas `DIFFICULTY`). Appliquée aux deux
  providers par cohérence, sans effet observable sur Anthropic (son schéma garde l'`enum`).
- Confirmé sans régression pour Anthropic (chemin `AdaptSchema` séparé, inchangé) et validé par
  appel réel pour les 5 types générables (SPEEDY/QCM/MEMORY/MEMOTION/ARDOISE).

---

## [20260807] — Verbosité des erreurs de génération IA (issue #142, v6.1.1)

> Retour utilisateur QUALIF : les erreurs de génération IA n'étaient visibles côté admin que via
> un code stable générique (`ERROR_CODE`) — le détail réel (ex. schéma JSON rejeté par Groq,
> issue #142) n'était accessible qu'en ajoutant une trace de diagnostic temporaire dans le code,
> retirée ensuite. **Aucun [BREAKING]** — champ additif uniquement.

- **[NEW]** `AI_GENERATION_PROGRESS.ERROR_MESSAGE` (string) — détail lisible de l'erreur,
  **assaini**, présent uniquement quand `STATE = "FAILED"`. Contenu : le message d'erreur réel du
  provider (`.error.message` Anthropic/Groq) quand disponible, sinon le message générique
  précédent en repli. `/ws/admin` uniquement, comme le reste de l'action.
- **[CHANGED]** `contracts/ai-generation.md` §8 S2 — la règle « le corps d'erreur du provider
  n'est pas relayé tel quel » est amendée : il **peut** désormais être relayé, assaini
  (`server.sanitizeUpstreamMessage` : substrings au format d'une clé API connue remplacées par
  `[redacted]`, message tronqué à 500 caractères) et uniquement via le canal admin ci-dessus —
  jamais une réponse HTTP synchrone, jamais `/ws/tv`/`/ws/player`/`/ws/buzzer`. La règle sur la
  clé elle-même est inchangée : elle n'apparaît dans aucun corps de réponse provider en premier
  lieu (transmise seulement via l'en-tête `Authorization`) ; le filtre est une défense en
  profondeur, pas le mécanisme garantissant son absence.

---

## [20260806b] — Visibilité TV par champ (#137 Batch 2b, v6.1.0)

> Complément **strictement additif** à l'entrée `[20260806]` ci-dessous, demandé après
> présentation de la maquette : l'animateur choisit, champ par champ, ce qui est annoncé sur
> l'écran TV NEW_GAME. **Aucun [BREAKING]** — rien de ce qui est déjà implémenté n'est invalidé.
> Rapport : `_work/reports/planner-20260806-152640-tv-visibility.md`.

- **[NEW]** `GameState.QUIZ_HIDDEN_FIELDS` (string[]) — champs **non** affichés sur l'écran TV
  NEW_GAME, valeurs ⊂ `THEME` / `POPULATIONS` / `DIFFICULTIES` / `LANGUAGE`. Liste vide (défaut)
  = tout est affiché. Sérialisé toujours, jamais `null`.
  *Forme choisie contre quatre booléens `QUIZ_DISPLAY_*` : le défaut voulu étant « affiché », des
  booléens auraient exigé de forcer `true` à chaque construction/réinitialisation du state — un
  chemin oublié masquant silencieusement des champs. Avec une liste, le zéro Go est le
  comportement correct.*
- **[NEW]** `UPDATE_QUIZ_META.HIDDEN_FIELDS` (string[]) — même sémantique « absent = inchangé »
  que les autres champs ; `[]` présent = tout réafficher. Une valeur inconnue est **ignorée et
  journalisée**, jamais une erreur : un client plus récent ne doit pas faire échouer un
  enregistrement entier sur un libellé qu'un serveur plus ancien ne connaît pas.
- **[CHANGED]** `contracts/ws-payload-serialization.md` — `QUIZ_HIDDEN_FIELDS` est transmis à la
  TV (elle en a besoin pour appliquer la préférence). **Distinction posée explicitement** :
  confidentialité ⇒ retrait côté serveur (`QUIZ_OBJECTIVES`) ; préférence d'affichage ⇒
  application côté client (`QUIZ_HIDDEN_FIELDS`). Les valeurs masquées restent donc présentes
  dans le payload TV — ce ne sont pas des secrets.
- `OBJECTIVES` n'est **pas** une valeur acceptable de `HIDDEN_FIELDS` : il n'est jamais diffusé,
  l'y admettre laisserait croire qu'il pourrait l'être. `QUIZ_NAME` et `QUIZ_NOTES` ne sont pas
  pilotables dans cette version (extension future = une valeur d'énumération de plus).

---

## [20260806] — Publics/difficultés multiples, objectif global, ARDOISE générable (#137 Batch 2a+2b, v6.1.0)

> Retour QUALIF utilisateur sur #137 : les réglages globaux de la partie (thème, publics,
> difficultés, langue, objectif) ne doivent exister **qu'à un seul endroit** — la section Quiz —
> le popup de génération IA n'en proposant qu'un rappel en lecture seule et des précisions
> propres à la génération.
> Audit de gap : `_work/reports/planner-20260806-143248.md`.
> Arbitrages utilisateur : `_work/handoff/task-planner-contracts-20260806-144240.md`.

- **[BREAKING]** `GameState` — `QUIZ_POPULATION` (string) → **`QUIZ_POPULATIONS`** (string[]),
  `QUIZ_DIFFICULTY` (string) → **`QUIZ_DIFFICULTIES`** (string[]). Remplacement franc **sans
  champ dérivé de compatibilité** (choix utilisateur explicite, contre l'option additive
  proposée par l'audit). Les deux tableaux sont sérialisés `[]` et **jamais `null`**.
  *Aucune migration de fichier n'est requise* : `GameState` n'est ni persisté ni rechargé
  (vérifié — `cmd/server/main.go:205-211` ne persiste que history/teams/bumpers/statuses).
  Le risque est côté **clients non rechargés** après déploiement, cf. `game-state.md` § Migration.
- **[BREAKING]** `UPDATE_QUIZ_META` — `POPULATION`/`DIFFICULTY` (singuliers) remplacés par
  `POPULATIONS`/`DIFFICULTIES` (tableaux). Un client de v6.0.0 voit ces deux champs **ignorés**
  (valeurs courantes préservées, pas de corruption) : son enregistrement est partiellement sans
  effet. Aucun repli sur les anciens noms — un client non redéployé doit être visible.
- **[BREAKING]** `POST /api/generate-questions` — `population` (string) → **`populations`**
  (string[], ≥ 1 élément). Un appelant de v6.0.0 reçoit `400 invalid_request`.
- **[NEW]** `GameState.QUIZ_OBJECTIVES` (string, texte libre) — objectif de la partie.
  **Premier champ du nœud `GAME` à diffusion restreinte** : retiré du payload `/ws/tv` et
  `/ws/player`, conservé sur `/ws/admin`. Le retrait doit être appliqué aux **trois** sites de
  sérialisation TV/VPlayer via une liste partagée, sur le modèle de `AdminOnlyBumperFields`
  (`ws-payload-serialization.md`). Ne pas confondre avec `QUIZ_NOTES`, qui reste **affiché aux
  joueurs**.
- **[NEW]** `UPDATE_QUIZ_META.OBJECTIVES` (string ≤ 2000 car.) — sémantique « absent = inchangé »
  comme les autres champs ; `""` présent = effacement explicite.
- **[NEW]** `POST /api/generate-questions` — champ `objectives` (string, optionnel, ≤ 2000 car.),
  **distinct de `instructions`** : l'un est l'objectif persisté de la partie, l'autre les
  précisions non persistées de cette génération.
- **[CHANGED]** Prompt de génération — ordre d'injection désormais normatif : objectif global
  (« Objectif de la partie : … ») **avant** les précisions (« Précisions pour cette
  génération : … »), et `Publics cibles` au pluriel. Sans libellés distincts, le modèle reçoit
  deux consignes concurrentes indiscernables (`ai-generation.md` §4).
- **[CHANGED]** `difficulties` (`POST /api/generate-questions`) — inchangé en **forme** (déjà un
  tableau depuis v6.0.0), mais devient la seule source : le frontend n'enveloppe plus une valeur
  globale unique dans un tableau à un élément.
- **[CHANGED]** Cardinalité des énumérations (`ai-generation.md` §6) — `QUIZ_POPULATIONS` et
  `QUIZ_DIFFICULTIES` passent de 1 à N valeurs ; listes de valeurs **inchangées**.
  `QUIZ_LANGUAGE` reste à valeur unique. Rendu UI imposé : chips multi-sélection.
- **[NEW]** *(Batch 2a, livré — entrée manquante rétablie ici)* `ARDOISE` devient un **type
  générable** par l'IA, au même rang que SPEEDY/QCM/MEMORY/MEMOTION (`ai-generation.md` §5, §6).
  Structurellement `ARDOISE = SPEEDY + ARDOISE_KEYBOARD_TYPE`. Le **modèle choisit lui-même**
  le clavier (`NUMPAD` si la réponse est purement numérique, `AZERTY` sinon) — consigne en prose,
  le schéma ne pouvant pas exprimer une règle dépendant du contenu d'un autre champ. Désactivé
  à 0 % par défaut dans la répartition, comme MEMOTION, pour ne pas redistribuer silencieusement
  les pourcentages des types existants.

---

## [20260805b] — Provider gratuit Groq + génération par lots (#137, v6.1.0)

> Ajout de **Groq** (`openai/gpt-oss-120b`, tier gratuit) comme second provider BYOK à côté de
> Claude. Le tier gratuit impose **8 000 tokens/minute**, ce qui rend impossible le modèle
> « 200 questions en un appel » de #8 : la génération devient une **suite de lots séquentiels
> avec reprise**, exécutée en **tâche de fond** avec progression WebSocket.
> Plan : `_work/reports/planner-20260805-204318-plan-137.md`.
> Maquette : `_work/mockups/137-generation-tache-de-fond.md`.
> Contrat détaillé : `contracts/ai-multi-provider.md`.
> Recherche providers : `_work/reports/planner-20260805-203550-providers-137.md`.

- **[BREAKING]** `POST /api/generate-questions` — ne renvoie plus le résultat. Répond désormais
  `202 Accepted` avec `{job_id, batches_total}` ; le résultat et les erreurs transitent par
  l'action WebSocket `AI_GENERATION_PROGRESS`. Les codes `502` / `504` ne sont plus émis par cet
  endpoint. Nouveau `409 generation_in_progress` — **un seul job à la fois**, tout admin confondu.
  *Seul changement réellement cassant de cette entrée : tout appelant de #8 doit être adapté.*
- **[NEW]** `AI_GENERATION_PROGRESS` (Server→Client, `/ws/admin` **uniquement**) —
  `{JOB_ID, STATE, BATCHES_DONE, BATCHES_TOTAL, CREATED_COUNT, SKIPPED_COUNT, ERROR_CODE,
  PROVIDER}`. Émis après chaque lot — **après** le broadcast des questions du lot — et à la
  connexion d'un client admin si un job est en cours, pour qu'un rechargement de page retrouve
  la progression sans état à reconstituer côté client.
- **[NEW]** `CANCEL_AI_GENERATION` (Client→Server) — `{JOB_ID}`. Prend effet **entre deux
  lots**, jamais au milieu d'un appel provider. Les questions déjà écrites sont **conservées**.
- **[NEW]** Code d'erreur `provider_quota` — quota journalier du fournisseur épuisé
  (Groq : 1 000 requêtes/jour, 200 000 tokens/jour).
- **[NEW]** Champs `AIConfig` : `provider` (`anthropic` | `groq`, défaut `anthropic`),
  `groq_api_key`, `groq_model` (défaut `openai/gpt-oss-120b`), `batch_size` (20),
  `inter_batch_delay_ms` (60000), `context_token_budget` (1500), `max_consecutive_failures` (2).
  **Les défauts de découpage et de cadencement sont provisoires** : Groq ne documente ni ce que
  compte son TPM ni le sort d'une requête qui le dépasse, ces valeurs sont à calibrer
  empiriquement (tâche T0.1 du plan).
- **[NEW]** La clé Groq suit **exactement** les règles de secret de la clé Anthropic
  (`ai-generation.md` §2) : jamais renvoyée en `GET`, booléen dérivé `groq_api_key_configured`,
  valeur vide en `POST` = préserver, effacement explicite via `clear_groq_api_key`.
- **[CHANGED]** Génération découpée en lots — **s'applique aussi au chemin Anthropic**. Chaque
  lot est validé, écrit et broadcasté avant l'appel suivant ; un lot en échec n'annule pas les
  précédents. Supprime le mode d'échec « troncature = lot entier perdu » : sous décodage
  contraint, une troncature en milieu de tableau rendait auparavant **zéro** question.
- **[CHANGED]** Contexte anti-doublon désormais **budgété en tokens** et dépendant du provider
  (Anthropic : 150 questions comme avant ; Groq : ~1 500 tokens, soit ~25 questions), enrichi à
  chaque lot des questions produites dans le job courant.
- **[CHANGED]** Interface `aiProvider` (3 méthodes) sur le point d'appel unique
  `ai_generator.go:781`. Le chemin Anthropic devient une implémentation à comportement
  identique. Abstraction délibérément minimale — elle ne préjuge d'aucune architecture à
  plugins et n'en interdit aucune.
- **[CHANGED]** `POST /config.json`, section `ai` — amendement de `ai-generation.md` §0
  (§0bis) : cette section n'est plus **remplacée intégralement** comme les autres sections
  de `config.json`, elle est désormais **fusionnée champ à champ** — une clé JSON absente du
  payload préserve la valeur stockée, une clé présente (même à sa valeur zéro Go, ex.
  `batch_size: 0`) l'écrase. Corrige un bug bloquant trouvé en QA sur #137 : `ConfigPage.jsx`
  sauvegarde `provider`/la clé API/les réglages de batching via des boutons séparés à payload
  partiel ; le remplacement intégral réinitialisait silencieusement tout champ absent du
  payload (ex. sauvegarder la clé Groq seule repassait `provider` à `"anthropic"`). Corrigé
  côté frontend (`ConfigPage.jsx` envoie désormais la section `ai` complète à chaque
  sauvegarde) **et** côté backend (fusion champ à champ, généralisant la sémantique déjà
  appliquée aux deux clés secrètes) — les deux fixes sont compatibles et cumulés en défense
  en profondeur.
- **[CHANGED]** Prompt de génération — consigne dédiée pour `MEMOTION` (contrainte « 4 à 12
  cartes » explicitée en prose, définition des 3 champs `RECTO_THEME`/`QUESTION_TEXT`/
  `ANSWER_TEXT`, exemple few-shot), gatée sur `distribution["MEMOTION"] > 0`. Corrige un taux de
  production réel mesuré à 2 % (3/152) contre 15 % demandé (`qa-20260806-111416.md` §5.4) — le
  schéma de sortie n'a pas de `minItems`/`maxItems`, rien n'empêchait structurellement le modèle
  de produire moins de 4 cartes. Vérifié en conditions réelles par `qa` après fix : 100 %
  (10/10) sur deux échantillons Groq.
- **[NEW]** `ARDOISE` rejoint les types générables (5ᵉ variante du schéma) — voir l'amendement
  détaillé dans `ai-generation.md` §5/§6 et `ai-multi-provider.md` §13 : la spec d'origine de #8
  le décrivait à tort comme un mode d'affichage plutôt qu'un type de contenu. Champs additionnels
  `ANSWER` + `ARDOISE_KEYBOARD_TYPE` (`enum` `AZERTY`\|`NUMPAD`, choisi par le LLM selon la
  réponse — `NUMPAD` si purement numérique). `POINTS_TARGET = TEAM` (cohérent avec la donnée
  existante). Désactivé à 0 % par défaut dans la répartition, comme `MEMOTION`.

**Un seul changement BREAKING**, isolé et identifié ci-dessus. **Deux points appellent une
validation explicite de l'utilisateur au GATE 2** :
1. **Le comportement du produit change** — 200 questions passent de 1-3 min (Claude, payant) à
   ~10 min (Groq, gratuit), avec une modale non bloquante et des questions qui apparaissent au
   fur et à mesure. Ce n'est pas un détail d'implémentation.
2. **La qualité du français de `gpt-oss-120b` n'est pas mesurée** — aucun fournisseur ne publie
   cette donnée. Le test amont ayant été écarté, le contrôle est déplacé en aval : lot réel joint
   au handoff de `dev-backend`, puis relecture humaine obligatoire en QA.

---

## [20260805] — Générateur de questions via IA (#8, v6.0.0)

> Bouton « ✨ Générer via IA » dans QuestionsPage : le backend appelle l'API Claude (BYOK) en
> sortie structurée et écrit directement de nouvelles questions, **en création uniquement**.
> Plan : `_work/reports/planner-20260805-121900.md`.
> Maquette : `_work/mockups/8-generateur-ia.md`.
> Contrat détaillé : `contracts/ai-generation.md`.

- **[CHANGED]** `POST /config.json` — **correctif de bug destructif, à livrer en premier.** Le
  handler désérialisait le corps dans un `config.Config` **vide** puis réécrivait le fichier
  entier ; aucune section ne portant `omitempty`, toute section absente du payload était remise
  à zéro. ConfigPage n'envoyant que des payloads partiels (`{neon_effect}`, `{server}`), chaque
  « Enregistrer » détruisait les autres sections. Le handler devient **additif** : merge sur
  `config.Get()`, ré-application des défauts, écriture atomique. Motif déjà en place dans
  `handleAPIWiFiDefaults`.
  *Dégât déjà constaté en production : `config.json` porte `questions_dir: ""` et
  `files_dir: ""`, compensés par un chemin codé en dur dans `main.go`.*
- **[NEW]** `POST /api/generate-questions` — génération par lot. Réponse **synchrone longue**
  (1–3 min). Codes stables : `200` (`created[]`, `skipped_count`), `400`, `405`, `409`
  (pas de clé), `502` (erreur amont Anthropic), `504` (timeout), `507` (plus d'ID libre).
  Déclenche obligatoirement `OnQuestionUpload()` → `broadcastQuestions()`.
- **[NEW]** Section `ai` dans `config.json` : `anthropic_api_key`, `model`
  (défaut `claude-opus-5`), `timeout_seconds` (300), `max_questions` (200).
- **[NEW]** Règle de contrat sur le secret : `GET /config.json` renvoie **toujours**
  `ai.anthropic_api_key: ""` + un booléen dérivé `ai.api_key_configured`. En `POST`, une clé
  absente ou vide **préserve** la valeur stockée ; l'effacement explicite passe par
  `ai.clear_api_key: true`. Le serveur n'ayant aucune authentification, renvoyer la clé en clair
  l'exposerait à tout le LAN.
- **[CHANGED]** `UPDATE_QUIZ_META` — payload étendu de 3 à 6 champs : ajout de `POPULATION`,
  `DIFFICULTY`, `LANGUAGE`. **Additif**, mais assorti d'une règle normative : le handler doit
  appliquer une sémantique **« champ absent = inchangé »** (et non « absent = chaîne vide »).
  Sans elle, un client antérieur envoyant seulement `NAME`/`THEME`/`NOTES` effacerait les trois
  nouveaux champs.
- **[CHANGED]** `GameState` — ajout de `QUIZ_POPULATION`, `QUIZ_DIFFICULTY`, `QUIZ_LANGUAGE`,
  **sans `omitempty`** (règle projet). Affichés sur l'écran TV NEW_GAME, qui passe de 3 à 6
  champs : l'affichage TV étant **statique et sans scroll**, le regroupement compact est imposé
  par la maquette §8.
- **[CHANGED]** `SetQuizMeta` (`internal/game/engine.go:1591`) passe de 3 à 6 paramètres.
  Signature interne, un seul appelant (`main.go:1061`).
- **[CHANGED]** Allocation d'ID de question — `findFreeQuestionID` balayait `1..999` **sans
  verrou** (course pré-existante : deux uploads simultanés pouvaient obtenir le même ID) et
  repliait sur `"999"` en cas de saturation, écrasant la question 999. Désormais : mutex sur
  `HTTPServer`, réservation exclusive par `os.Mkdir`, et `507` en cas de saturation. Le
  correctif s'applique aussi à `handleUploadQuestion`.

**Aucun changement BREAKING au sens strict** — aucune action, aucun champ existant n'est
supprimé, renommé ni retypé ; tous les ajouts sont additifs. **Trois points appellent néanmoins
une validation explicite de l'utilisateur au GATE 2** :
1. le correctif `POST /config.json` **change le comportement observable** d'un endpoint existant
   (une sauvegarde partielle ne réinitialise plus le reste) — c'est l'intention, mais tout
   client qui s'appuyait sur l'effet de remise à zéro changerait de comportement ;
2. la sémantique « absent = inchangé » sur `UPDATE_QUIZ_META` modifie le traitement d'un
   payload déjà émis aujourd'hui par QuestionsPage ;
3. le schéma de sortie du LLM pour **MEMORY et MEMOTION diverge de la spec validée**, qui
   décrivait des structures inexistantes dans le code (cf. `ai-generation.md` §5).

---

## [20260804] — Libération de place d'un VJoueur connecté (#134)

> Le bouton « Réinscription » (`RELEASE_BUMPER_NAME`, #122) ne posait qu'une **autorisation
> différée** consommable par une future tentative — sans jamais toucher une session active. Sur un
> joueur encore connecté, il ne produisait donc **aucun effet observable**. #134 lui donne le
> comportement attendu dans ce cas, sans rien changer au cas #122 d'origine.
> Plan : `_work/reports/planner-20260804-115318.md`.
> Maquette : `_work/mockups/134-seat-release.md`.
> Contrat détaillé : `contracts/seat-release.md`.

- **[NEW]** Motif `SEAT_RELEASED`, porté par `PLAYER_EVICTED { REASON }` et
  `PLAYER_REJECTED { REASON }`. Famille **renvoi** (`REDIRECT_MESSAGES`), comme `PLAYER_REMOVED`.
  Distinction avec ce dernier : `PLAYER_REMOVED` supprime le bumper (score et équipe perdus),
  `SEAT_RELEASED` le **conserve** — le joueur qui reprend le siège retrouve son score.
- **[CHANGED]** `RELEASE_BUMPER_NAME { ID }` — **action inchangée**, comportement élargi. Si le
  bumper ciblé est **connecté** : `PLAYER_EVICTED { SEAT_RELEASED }` ciblé → enregistrement au
  registre d'éviction → **re-clé** du bumper sous un nouvel ID (même struct : score, équipe et
  historique conservés) avec `Connected = false` → autorisation de reprise. Si le bumper est
  **déconnecté** : strictement inchangé (#122) — autorisation différée seule.
- **[CHANGED]** Règle de contrat ajoutée : l'ordre des étapes est **normatif**. La notification
  ciblée doit précéder le re-clé (`SendToPlayerID` résout par l'**ancien** `PlayerID` — après re-clé
  le joueur n'est plus adressable), et le re-clé est **obligatoire**, pas une commodité : sans lui, un
  joueur se reconnectant avec son ancien ID emprunte le cas 1 de `ReconnectOrCreateVirtualPlayer`,
  qui remet `reclaimAuthorizedUntil` à zéro et **annule silencieusement** la libération demandée.
- **[CHANGED]** Règle de contrat ajoutée : la connexion WebSocket n'est **pas** fermée de force —
  `PLAYER_EVICTED` est en file sur le canal `Send` et une fermeture immédiate risquerait de perdre la
  notification. Même contrat que `DELETE_BUMPER`. L'invalidation réelle de la session est le re-clé.
- **[CHANGED]** Règle de contrat ajoutée : la reprise du siège n'introduit **aucun chemin nouveau** —
  c'est le chemin de reprise #122 (`PLAYER_CONNECT` sans `ID` + nom + autorisation valide →
  `reattachVirtualPlayerUnsafe`). Le client arrive sans `ID` car le traitement de `PLAYER_EVICTED`
  purge `vplayer_id`. **N'importe quel** joueur peut reprendre le siège, pas seulement l'occupant
  précédent : le siège porte le score, pas la personne.

**Aucun changement BREAKING.** Aucune action, aucun champ ajouté, renommé, retiré ni retypé — seule
une nouvelle **valeur** de `REASON` apparaît sur des messages existants. Un client antérieur retombe
sur `DEFAULT_REDIRECT_MESSAGE` (repli déjà en place et déjà testé pour un motif inconnu).

---

## [20260803b] — Recalibrage des délais de liaison + transmission serveur→client (#130)

> Axe indépendant de #127/#129 : ceux-ci réduisent le **volume** de messages, celui-ci porte sur la
> **marge de tolérance temporelle**. Constat central : avec un ping à 3 s et un `ReadDeadline` à 5 s,
> la perte d'un **seul** ping suffisait à fermer la connexion côté serveur — la marge de 2 s ne
> représentait aucune tolérance réelle. Plan : `_work/reports/planner-20260803-214210.md`.
> Maquette : `_work/mockups/130-timing-recalibration.md`.
> Contrat détaillé : `contracts/liveness-timing.md`.

- **[NEW]** `HEARTBEAT { …, DEAD_LINK_TIMEOUT_MS }` — champ additif portant, en **valeur absolue**,
  le silence au-delà duquel un client web doit déclarer la liaison morte. Le serveur devient la
  source de vérité unique du seuil, et non plus seulement de la cadence : #118 transmettait
  `INTERVAL_MS`, mais le **multiplicateur** (3) restait codé en dur côté client — c'est ce dernier
  point de dérive possible que ce champ supprime.
- **[CHANGED]** `HEARTBEAT.INTERVAL_MS` — valeur émise : 3000 → **2000** ms. Le sens du champ est
  inchangé (cadence réelle du ticker `writePump`).
- **[CHANGED]** `ReadDeadline` serveur pour les clients web : 5000 → **7000** ms, soit
  `(N+1) × P + RTT + marge` avec N = 2 pings tolérés et P = 2000 ms. Passe de **0** à **2** pings
  intégralement perdus tolérés.
- **[CHANGED]** Seuil client de liaison morte : 9000 → **4000** ms (ajustement GATE 2 — le plan
  recommandait 5000, l'utilisateur a choisi la variante réactive à 4000), et granularité de
  vérification 1000 → **500** ms. Détection d'un lien réellement mort : 9,0–10,0 s → **4,0–4,5 s**.
- **[CHANGED]** Règle de contrat ajoutée : le client applique `DEAD_LINK_TIMEOUT_MS` s'il l'a reçu,
  sinon `INTERVAL_MS × 3` (comportement #118), sinon `3000 × 3`. Les trois états sont fonctionnels.
- **[CHANGED]** Règle de contrat ajoutée : l'**ordre de détection est délibérément inversé** — le
  client détecte désormais avant le serveur (4,0–4,5 s contre 7 s). Sur un lien mort, la trame de
  fermeture du serveur n'atteint jamais le client (problème fondateur de #118) : c'est au client de
  reprendre l'initiative. La connexion serveur périmée est absorbée par la garde anti-zombie
  existante (`IsPlayerIDConnected`, #109/#120).

**Périmètres explicitement non modifiés** : buzzers physiques (`/ws/buzzer`, firmware ESP32-C3
contraint, et qui n'a jamais reçu `HEARTBEAT`), canal `/ws/logs`, et `SetWriteDeadline` (l'abaisser
rapprocherait le seuil d'échec d'écriture, qui ferme la connexion — l'inverse du but recherché).

**Aucun changement BREAKING.** `DEAD_LINK_TIMEOUT_MS` est additif ; les quatre combinaisons
ancien/nouveau client × ancien/nouveau serveur sont fonctionnelles (contrat §6).

---

## [20260803] — Ciblage des broadcasts par événement, hors PREPARE/READY (#129)

> Prolongement de #127. Trois événements par-participant — connexion, déconnexion, frappe ARDOISE —
> déclenchaient chacun un `UPDATE` complet vers **tous** les VJoueurs, à n'importe quel moment de la
> partie. La réduction de #127 ne s'y appliquait pas (conditionnée aux phases PREPARE/READY). Audit
> des consommateurs : les VJoueurs n'exploitent aucune de ces données, hors l'écho de leur propre
> état. Plan : `_work/reports/planner-20260803-170653.md`.
> Maquette : `_work/mockups/129-broadcast-targeting.md`.
> Contrat détaillé : `contracts/vplayer-payload-filter.md` §5.

- **[CHANGED]** `UPDATE` déclenché par `onPlayerDisconnected` — n'est plus diffusé aux VJoueurs
  (Admin, TV et buzzers inchangés). Aucun affichage VJoueur ne dépend de l'état de connexion des
  autres joueurs (`sortedPlayers` est gaté `!isVPlayer` depuis #127).
- **[CHANGED]** `UPDATE` déclenché par `handlePlayerConnect` (création **et** reconnexion) — n'est
  plus diffusé à l'ensemble des VJoueurs, mais **ciblé sur le participant concerné**, qui en a besoin
  pour retrouver son bumper après reconnexion (#118/#120/#122). Admin, TV et buzzers inchangés.
- **[CHANGED]** `UPDATE` déclenché par `PONG` en phase `PREPARE` — n'est plus diffusé à la **TV**.
  #127 avait retiré les VJoueurs de cette rafale en conservant Admin + TV + buzzers ; la TV n'affiche
  qu'un libellé statique pendant PREPARE (`PlayerDisplay.jsx:1358-1373`) et n'a besoin que des deux
  bornes de la fenêtre, qu'elle continue de recevoir (entrée en PREPARE, transition en READY). Elle
  passe de N+2 à 2 `UPDATE`. **Les buzzers physiques restent ciblés délibérément** : cet `UPDATE` est
  leur seul signal de phase sur le chemin WebSocket pendant la fenêtre, `broadcastGameState()` ne les
  incluant pas.
- **[CHANGED]** `UPDATE` déclenché par `ARDOISE_INPUT` — diffusé à **l'admin seul**. La TV n'affiche
  les réponses qu'en phase `REVEALED` (`PlayerDisplay.jsx:2427`) et le VJoueur ne lit jamais
  `ARDOISE_ANSWERS` (saisie en état local). Les buzzers physiques n'ont aucun champ ARDOISE dans leur
  payload.
- **[CHANGED]** Règle de contrat ajoutée (§5) : un `UPDATE` déclenché par un événement propre à **un**
  participant n'est diffusé à tous les VJoueurs que si son contenu est réellement consommé par eux ;
  sinon Admin/TV, plus un **écho ciblé** au participant concerné. Le chemin d'écho ciblé ne doit
  jamais appeler `ApplyVPlayerBroadcastConnEvents()` (même invariant que #127 CA7).
- **[CHANGED]** Règle de contrat ajoutée (§5) : les `UPDATE` d'`ARDOISE_INPUT` peuvent être regroupés
  sur une fenêtre ≤ 150 ms, sous deux conditions — vidage immédiat à tout changement de phase, et
  construction du payload **au moment de l'émission** (une émission retardée est alors redondante,
  jamais périmée).
- **[NEW]** `sendStateToClient()` (sur `HELLO`) est explicitement contractualisé comme envoyant le
  payload **complet et non réduit**, quel que soit le type de client — seule source permettant à une
  session sans `vplayer_id` de retrouver son identité par balayage `NAME`. Ne pas « optimiser ».

**Aucun changement BREAKING.** Aucun message, champ ni type n'est ajouté, renommé, retiré ni retypé —
seul le jeu des destinataires de messages existants change.

**Correction d'équité obtenue au passage** : `ARDOISE_ANSWERS`, qui transportait vers le navigateur de
chaque VJoueur le texte que les autres équipes étaient en train de saisir, ne leur est plus transmis.

---

## [20260802] — Diffusion groupée et payload réduit VJoueur à PREPARE→READY (#127)

> À chaque PONG reçu en phase PREPARE, le serveur rediffusait l'état complet du jeu à **tous** les
> clients : pour N participants, chaque VJoueur recevait N+2 payloads complets en quelques centaines
> de millisecondes, au moment précis des déconnexions rapportées. Plan :
> `_work/reports/planner-20260802-212049.md`. Maquette : `_work/mockups/127-broadcast-matrix.md`.
> Contrat détaillé : `contracts/vplayer-payload-filter.md`.

- **[CHANGED]** `UPDATE` déclenché par `PONG` en phase `PREPARE` — n'est plus diffusé à
  `ClientTypeVPlayer`. Admin et TV continuent de le recevoir à chaque PONG (l'admin affiche la
  progression « prêt » équipe par équipe en direct, `GamePage.jsx:1050-1057`). Le VJoueur reçoit
  désormais **2** `UPDATE` sur la fenêtre PREPARE→READY au lieu de N+2 : l'entrée en PREPARE, puis
  la transition en READY. Rétrocompatible — aucun message nouveau, aucun champ modifié.
- **[CHANGED]** `UPDATE` émis sur changement de phase (`broadcastGameState`, toutes phases) — passe
  du chemin non filtré au chemin filtré déjà utilisé partout ailleurs : Admin garde le payload
  complet, TV et VJoueur reçoivent le payload sans métadonnées `FIRMWARE_VERSION` / `IS_OUTDATED` /
  `OTA_STATUS` / `OTA_PERCENT` / `ACK_PENDING`. Correction d'incohérence — ces champs n'ont jamais
  été consommés par TV/VJoueur.
- **[CHANGED]** `UPDATE` destiné à `ClientTypeVPlayer` **pendant les seules phases `PREPARE` et
  `READY`** — la carte `bumpers` est réduite au seul bumper du destinataire. `GAME` et `teams`
  restent **intégralement inchangés**. Ne s'applique jamais à un client dont le `PlayerID` n'est pas
  encore identifié (une session sans `vplayer_id` retrouve son bumper par balayage NAME).
  Voir `contracts/vplayer-payload-filter.md` §2 pour la règle complète et les consommateurs audités.

**Aucun changement BREAKING.** Aucun endpoint, aucun message, aucun champ n'est ajouté, renommé,
retiré ni retypé. Seuls varient le *nombre de destinataires* de messages existants et le *nombre
d'entrées* d'une carte, sur deux messages, pour un seul type de client.

---

## [20260729] — Battement applicatif client → serveur (#118)

> Un VJoueur dont le réseau tombait restait indéfiniment sur un socket zombie : le serveur le
> désinscrivait, mais sa trame de fermeture ne traversait pas le réseau coupé, donc le client ne
> détectait jamais rien et ne se reconnectait pas. Seul un rechargement de page rétablissait la
> liaison. Plan : `_work/reports/plan-20260729-190000.md`.
> Maquette : `_work/mockups/118-vplayer-connection-banner.html`.

- **[NEW]** `HEARTBEAT { INTERVAL_MS }` (serveur → client web, **sans réponse attendue**). Émis
  par `writePump` sur le ticker par client déjà existant (3 s), en complément — et non en
  remplacement — de la trame ping protocolaire. `INTERVAL_MS` porte la cadence réelle du ticker,
  dont le client **dérive** son seuil de détection (3 × la cadence) plutôt que de le coder en dur.
  Concerne les trois endpoints web (`/ws/admin`, `/ws/tv`, `/ws/player`).
- **[CHANGED]** Règle de contrat ajoutée : **les trames ping du protocole WebSocket ne
  constituent pas une preuve de vie exploitable côté client** — le navigateur y répond
  automatiquement et n'expose aucun événement JavaScript. Un client web doit donc surveiller le
  `HEARTBEAT` applicatif, considérer la liaison morte au-delà du seuil dérivé, puis fermer le
  socket et se reconnecter de lui-même.

> **Choix d'architecture** : le battement va du serveur vers le client, et non l'inverse. Il
> réutilise ainsi un ticker existant, reste **hors du canal d'entrée sérialisé par un consommateur
> unique** qui porte aussi les actions de jeu, et n'ajoute qu'un seul minuteur côté client.
> Comparaison détaillée : `_work/reports/plan-analysis-20260729-201500-heartbeat.md`.

**Aucun changement BREAKING.** `HEARTBEAT` est additif et sans réponse attendue ; un client
antérieur l'ignore proprement (branche `default` du switch d'actions) et conserve exactement son
comportement actuel — le serveur continuant par ailleurs de le surveiller via ses trames ping.

---

## [20260728] — VJoueur renvoyé sans explication à l'inscription (#120)

> Un VJoueur accepté par le serveur (sa carte apparaît côté animateur et TV) était malgré tout
> renvoyé à la saisie de pseudo, sans message, puis refusé en `NAME_TAKEN` sur son propre pseudo.
> Plan : `_work/reports/plan-20260728-101500.md`.
> Maquette : `_work/mockups/120-enroll-redirect-message.html`.

- **[NEW]** `PLAYER_EVICTED { REASON }` (serveur → client VJoueur, ciblé) — notifie explicitement
  un joueur dont le bumper vient d'être supprimé (`PLAYER_REMOVED`) ou purgé par une nouvelle
  partie (`GAME_RESET`). Le client n'a plus à déduire son éviction de l'absence de son bumper
  dans une mise à jour de roster : **cette déduction était la cause racine du renvoi silencieux**.
- **[CHANGED]** Règle de contrat ajoutée sur le roster : l'absence d'un bumper dans une mise à
  jour n'est jamais, à elle seule, un motif de renvoi côté client. Seul `PLAYER_EVICTED` fait foi.

**Aucun changement BREAKING.** `PLAYER_EVICTED` est additif ; un client antérieur qui l'ignore
conserve son comportement actuel.

---

## [20260727] — Réponses ardoise triées par ordre d'arrivée (#117)

> Sur la page admin, les réponses ARDOISE s'affichaient dans l'ordre de la liste d'équipes, sans
> rapport avec l'ordre d'arrivée, et aucun délai n'était visible.
> Plan : `_work/reports/plan-20260727-093000.md`.
> Maquette : `_work/mockups/117-ardoise-answer-order.html`.

- **[NEW]** `ArdoiseAnswer.STARTED_AT` — horodatage microseconde du **premier** caractère reçu
  pour l'équipe, figé à la première écriture. `SUBMITTED_AT` conserve son sens inchangé
  (dernière mise à jour) et reste le champ utilisé partout ailleurs.
- **[CHANGED]** `ARDOISE_INPUT` (VPlayer → serveur) — le premier envoi porteur d'un texte non
  vide est désormais émis **immédiatement** au lieu d'attendre 200 ms sans frappe. Les envois
  suivants restent régulés à ~200 ms. Aucun changement de format de message : seule la cadence
  d'émission change.

**Aucun changement BREAKING.** `STARTED_AT` est additif ; une réponse antérieure le reçoit à `0`
et le frontend se replie sur `SUBMITTED_AT`.

---

## [20260726] — Palette d'équipes : 16 couleurs et LED exacte (#113)

> Le nombre de couleurs d'équipe (8) était insuffisant en usage réel, et deux équipes pouvaient
> recevoir la même couleur. Plan : `_work/reports/plan-20260726-121500.md`.
> Maquette validée : `_work/mockups/113-team-colors-palette.html`.

- **[NEW]** `Team.COLOR_NAME` — le champ existait déjà dans le modèle Go mais n'était **jamais
  écrit** par le frontend, rendant mort le chemin de résolution LED exacte. Il devient un champ
  effectivement renseigné à chaque sélection ou attribution de couleur.
- **[CHANGED]** Palette d'équipes portée de 8 à **16 couleurs** (8 teintes × 2 tons), avec clés
  canoniques et ordre d'attribution normatif. Nouvelle section « Palette d'équipes » dans
  `models.md` — table partagée frontend/backend qui doit rester strictement identique des deux
  côtés.
- **[CHANGED]** `teamColorPalette` (backend) — les 16 clés actuelles ne portaient en réalité que
  **9 couleurs distinctes** (`rouge`/`red`, `vert`/`green`… étaient des alias FR/EN). Remplacée
  par 16 entrées réellement distinctes ; les alias anglais sont conservés vers les tons vifs.
- **[CHANGED]** Les valeurs RGB des 8 couleurs existantes changent légèrement (alignement sur la
  nouvelle grille de teintes). Les équipes déjà enregistrées conservent leur `COLOR` d'origine et
  restent résolues par approximation de teinte côté LED — pas de migration nécessaire.

**Aucun changement BREAKING.** `COLOR_NAME` est additif et optionnel : un état de jeu ou un
backup antérieur reste chargeable tel quel.

---

## [20260726] — Fix urgent : badge CONN_STATE bloqué en ROUGE (#109)

> Bug bloquant remonté en test réel post-QUALIF v5.7.20 : un VJoueur qui se déconnecte passait
> **directement** en `red` (jamais visible en `orange`), et restait parfois bloqué. Handoff :
> `_work/handoff/task-dev-backend-20260726-090000.md`.

- **[FIX]** `ApplyVPlayerBroadcastConnEvents` ne compte plus le broadcast qui **annonce** une
  déconnexion comme un `MESSAGE_LOST` pour le VJoueur concerné — `orange` est désormais réellement
  visible avant tout passage à `red`. Un broadcast **ultérieur** (pendant que le participant est
  toujours déconnecté) déclenche toujours `MESSAGE_LOST` normalement (D4 inchangé).
- **Diagnostic** : l'hypothèse alternative (la reconnexion par ID ne déclencherait jamais
  `RECONNECT`, bloquant en `red` indéfiniment) a été vérifiée et **infirmée** par test — la
  reconnexion par ID fonctionne correctement.
- Aucun changement de contrat de champ — comportement uniquement.

---

## [20260725] — Fix R1 : reconnexion VJoueur par ID, plus de fusion par nom (#109)

> Répond au blocage code-review CRITIQUE (`code-review-20260725-122357.md`) sur
> `ReconnectOrCreateVirtualPlayer` : la consolidation par nom supprimait silencieusement des
> données en cas de collision (deux VJoueurs homonymes distincts). Plan :
> `_work/reports/planner-20260725-143029-r1-fix.md`.

- **[NEW]** `PlayerConnectPayload.ID` (string, `omitempty`) — ID de bumper reçu dans un
  `PLAYER_CONNECTED` précédent, à renvoyer pour une reconnexion non-ambiguë. Absent au premier
  enrôlement ; rétrocompatible (anciens clients sans ID → traités comme un enrôlement par nom,
  rejeté si le nom est déjà pris).
- **[NEW]** `PlayerRejectedPayload.Reason` : nouvelle valeur `NAME_TAKEN` — nom déjà utilisé par
  un autre VJoueur (connecté ou déconnecté), sans ID résolvable pour prouver la propriété.
- **[BREAKING — comportement, pas format]** L'identité d'un VJoueur repose désormais **sur l'ID
  uniquement**. Le matching par nom seul (avec fusion/suppression de doublons) est **retiré** :
  une collision de nom sans ID est **rejetée**, jamais fusionnée. Un ancien client qui ne stocke
  pas encore l'ID (avant la mise à jour frontend correspondante) continuera à fonctionner pour un
  premier enrôlement, mais toute tentative de reconnexion par nom sur un nom déjà pris sera
  rejetée au lieu d'être silencieusement acceptée — comportement voulu (règle produit).
- **[FIX]** `engine.ReconnectOrCreateVirtualPlayer` ne supprime plus jamais de bumper. L'atomicité
  (verrou unique, corrige la course TOCTOU #109 d'origine) est conservée.
- **[CHANGED]** (suite, même jour) Purge des VJoueurs déplacée de `StartEnrollment` vers
  `InitGame`/`NEW_GAME`, et rendue **inconditionnelle** (tous les VJoueurs, connectés ou non —
  auparavant limitée aux déconnectés). Précision produit : une partie démarre toujours avec des
  données vierges, il n'existe pas de VJoueur « legacy » à nettoyer entre deux ouvertures
  d'enrôlement au sein d'une même partie ; `NEW_GAME` est la vraie limite de fraîcheur.
  `StartEnrollment` peut être rouvert en cours de partie (inviter plus de monde) sans jamais
  toucher au roster existant. Les buzzers physiques ne sont jamais purgés (matériel persistant),
  seul leur score est remis à zéro comme avant. Toujours une hygiène de confort — `NAME_TAKEN`
  seul suffit à éviter toute perte/fusion de données sur collision de nom.

---

## [20260725] — Badge de connexion 4 états (#109 Phase 2)

- **[NEW]** `MESSAGE_LOST`/`DELIVERY_CONFIRMED` câblés sur leurs sources réelles (voir
  `contracts/websocket-actions.md` §CONN_STATE pour le détail buzzer/VJoueur) + fenêtre minimale
  de 2s sur l'état `green` avant retour à `""` (D2/D3), sans borne max (D7).
- **[NEW]** Backend : `engine.ConfirmDelivery(bumperID)` — entrée gated pour `DELIVERY_CONFIRMED`
  qui respecte la fenêtre `green` ; `engine.ApplyVPlayerBroadcastConnEvents()` — évalue tous les
  VJoueurs participants à chaque broadcast GameState.
- **[NEW]** Backend : `WebSocketHub.GetClientPlayerID(clientID)` — getter symétrique de
  `SetClientPlayerID`, utilisé pour confirmer la livraison à réception de n'importe quel message
  d'un VJoueur identifié.

> Aucune breaking change — additif sur la Phase 1 (#109, v5.7.13). `engine.TransitionConn` (table
> pure) reste inchangé et non-gated ; seuls les nouveaux appels de production passent par
> `ConfirmDelivery`.

---

## [20260725] — Badge de connexion 4 états (#109 Phase 1)

- **[NEW]** `Bumper.CONN_STATE` (string `""`/`"orange"`/`"red"`/`"green"`, **sans omitempty**) —
  badge de connexion enrichi, propagé sur les 4 endpoints WebSocket (admin/tv/player/buzzer).
  Périmètre : uniquement les bumpers participants (`TEAM != ""`) ; `""` sinon.
- **[NEW]** Backend : `type ConnEvent string` + `engine.TransitionConn(bumperID string, event ConnEvent)`
  — table de transitions complète (voir `contracts/websocket-actions.md`). Câblé sur
  `DISCONNECT`/`RECONNECT` (Phase 1) ; `MESSAGE_LOST`/`DELIVERY_CONFIRMED` + fenêtre 2s sur
  `green` en Phase 2.
- **[FIX]** Bumper fantôme VJoueur (R1, root cause #109) : la reconnexion par nom
  (`handlePlayerConnect`) est désormais atomique côté moteur (`engine.ReconnectOrCreateVirtualPlayer`,
  matching trim + insensible à la casse) et consolide automatiquement les doublons existants —
  élimine la course qui pouvait laisser un second bumper bloqué en badge déconnecté.

> Aucune breaking change — `CONN_STATE` est additif, `CONNECTED` (bool) est conservé tel quel.

---

## [20260607] — Bugfix v5.7.2 (#100)

- **[BREAKING]** `POST /api/categories` — remplace le body JSON par **multipart/form-data** : champ `name` (string) + champ `file` (image PNG/JPG/JPEG/WebP, obligatoire)
- **[BREAKING]** `POST /api/categories` — `imageURL` dans la réponse est désormais toujours non-vide (ex: `"/files/categories/MA_CATEGORIE.png"`)
- **[CHANGED]** `GET /api/categories` — suppression du scan des fichiers `.json` ; seuls les fichiers image (`png/jpg/jpeg/webp`) dans `data/files/categories/` sont retournés comme catégories custom

> **Migration** : les clients qui appellent `POST /api/categories` avec un body JSON doivent migrer vers multipart/form-data avec le champ `file` (image obligatoire).

---

## [20260607] — Milestone v5.7.1 (#97, #98, #99)

- **[NEW]** `POST /api/categories` — créer une catégorie custom (body: `{ "name": "..." }`, response: `CategoryInfo`)
- **[BREAKING]** `/backup-select` — paramètre query `backgrounds` renommé `medias` (couvre backgrounds + categories)
- **[BREAKING]** `/reset-select` — paramètre query `backgrounds` renommé `medias`
- **[BREAKING]** `QuestionType "NORMAL"` → `"SPEEDY"` — la constante et la valeur JSON changent ; fallback en lecture (`"NORMAL"` lu comme `"SPEEDY"` pour rétrocompatibilité des fichiers existants)

> **Note rétrocompatibilité SPEEDY** : le serveur normalise `"NORMAL"` → `"SPEEDY"` à la lecture des fichiers disque et à la réception d'une requête POST /questions. Les anciens clients qui envoient TYPE=NORMAL continuent de fonctionner.

---

## [20260520] — Mode ARDOISE v5.6.0

- **[NEW]** `QuestionType "ARDOISE"` — nouveau type de question saisie libre via clavier virtuel
- **[NEW]** `KeyboardType "AZERTY" | "NUMPAD"` — layout clavier pour ARDOISE
- **[NEW]** `ArdoiseAnswer { TEXT: string, SUBMITTED_AT: number }` — structure réponse équipe
- **[NEW]** `Question.ARDOISE_KEYBOARD_TYPE?: KeyboardType` — layout clavier (omitempty, rétrocompatible)
- **[NEW]** `GameState.ARDOISE_ANSWERS: map[string]ArdoiseAnswer` — réponses par équipe (jamais null)
- **[NEW]** `ACTION: "ARDOISE_INPUT"` (VPlayer→Server) — mise à jour réponse texte (throttlé, fire-and-forget)

> Aucune breaking change — `ARDOISE_ANSWERS` est initialisé à `{}` et toujours sérialisé.

---

## [20260515] — MEMOTION Secret Mode v5.5.0

- **[NEW]** `Question.MOTION_MEMORIZE_DURATION` int — durée phase MEMORIZE en secondes. 0 = mode standard (omitempty, rétrocompatible)
- **[CHANGED]** `GameState.MEMOTION_SUBPHASE` — nouvelle valeur `"MEMORIZE"` ajoutée (additive, pas de breaking change)

---

## [20260503] — v5.0.0 : Nouveau type de jeu MEMOTION

### Contrats créés

- **[NEW]** `contracts/memotion-game.md` — Type de jeu MEMOTION : structure MotionCard, subphases, modes équipe (v5.0.0)

### Changements de l'API WebSocket

- **[NEW]** `ACTION: "MEMOTION_SELECT"` — sélectionner une carte en phase GRID
- **[NEW]** `ACTION: "MEMOTION_REVEAL"` — révéler la réponse (passer QUESTION → REVEAL)
- **[NEW]** `ACTION: "MEMOTION_DONE"` — terminer la carte (passer REVEAL → DONE, attribuer points)
- **[NEW]** `ACTION: "MEMOTION_SET_TEAMS"` — configurer équipes participantes

### Changements de GameState

- **[NEW]** `GameState.MEMOTION_SUBPHASE` (string) — sous-phase du jeu MEMOTION (GRID|QUESTION|REVEAL|DONE)
- **[NEW]** `GameState.MEMOTION_SELECTED` (string) — ID de la carte sélectionnée
- **[NEW]** `GameState.MEMOTION_CARD_STATES` (map[string]CardState) — états cartes (AVAILABLE|SELECTED|PLAYING|DONE)
- **[NEW]** `GameState.MEMOTION_CARD_TEAMS` (map[string]string) — assignation équipes par carte
- **[NEW]** `GameState.MEMOTION_CURRENT_TEAM` (string) — équipe actuelle (mode CHACUN_SON_TOUR/TANT_QUE_JE_GAGNE)
- **[NEW]** `GameState.MEMOTION_PARTICIPATING_TEAMS` ([]string) — liste équipes
- **[NEW]** `GameState.MEMOTION_CURRENT_TEAM_COLOR` ([3]int) — couleur RGB équipe actuelle

### Changements de structures Question

- **[NEW]** Question type `"MEMOTION"`
- **[NEW]** Champ `MEMOTION_CARDS` — tableau struct `MotionCard` avec RECTO/VERSO/REVEAL + DIFFICULTY
- **[NEW]** Champ `MEMOTION_MODE` — mode de jeu (SOLO|CHACUN_SON_TOUR|TANT_QUE_JE_GAGNE)
- **[NEW]** Champ `TIME` — timer per-carte (secondes)

### Changements de l'API REST

- **[NEW]** `POST /api/memotion/questions` — créer set MEMOTION
- **[NEW]** `GET /api/memotion/questions` — lister sets MEMOTION
- **[NEW]** `GET /api/memotion/questions/{setId}` — récupérer set détail
- **[NEW]** `PUT /api/memotion/questions/{setId}` — mettre à jour set
- **[NEW]** `DELETE /api/memotion/questions/{setId}` — supprimer set
- **[NEW]** `POST /api/memotion/questions/{setId}/cards` — ajouter carte au set
- **[NEW]** `PUT /api/memotion/questions/{setId}/cards/{cardId}` — mettre à jour carte
- **[NEW]** `DELETE /api/memotion/questions/{setId}/cards/{cardId}` — supprimer carte

### Notes de compatibilité

- **Rétrocompatibilité WebSocket** : Actions MEMOTION_* n'affectent que les jeux type MEMOTION — pas de breaking pour questions NORMAL/QCM/MEMORY existantes
- **Rétrocompatibilité GameState** : Nouveaux champs MEMOTION_* posés à nil/empty quand phase ≠ MEMORY (MEMOTION est une spécialisation de MEMORY)
- **Timer per-carte** : Structure identique à MEMORY mais appliquée à chaque carte individuellement, pas au jeu global

---

## [20260428] — v3.8.0 : WebSocket endpoints dédiés + ACK buzzer + payload buzzer

### Contrats créés

- **[NEW]** `contracts/websocket-endpoints.md` — Endpoints WS dédiés `/ws/admin`, `/ws/tv`, `/ws/player` avec table de filtrage des messages
- **[NEW]** `contracts/buzzer-ack-protocol.md` — Protocole `MSG_ID` / `ACK` / retry pour buzzers physiques
- **[NEW]** `contracts/buzzer-payload-filter.md` — Whitelist des actions autorisées vers buzzers

### Changements de l'API WebSocket

- **[NEW]** `/ws/admin` — nouvel endpoint WebSocket pour l'interface admin
- **[NEW]** `/ws/tv` — nouvel endpoint WebSocket pour l'affichage TV
- **[NEW]** `/ws/player` — nouvel endpoint WebSocket pour les VJoueurs
- **[CHANGED]** `/ws` — conservé comme alias vers `/ws/admin` (rétrocompatible, non BREAKING)

### Changements de protocole buzzer

- **[NEW]** `Message.MSG_ID` (string, optionnel, omitempty) — identifiant ACK sur LED_SET, OTA_UPDATE, WIFI_CONFIG
- **[NEW]** `ACTION: "ACK"` — nouvelle action buzzer→serveur pour accusé de réception
- **[NEW]** `Bumper.ACK_PENDING` (bool, omitempty) — champ frontend pour badge ⚠

### Changements de configuration

- **[NEW]** `ServerConfig.ack_timeout_ms` (int, défaut 2000) — timeout avant retry ACK
- **[NEW]** `ServerConfig.ack_max_retries` (int, défaut 3) — max retentatives ACK

### Notes de compatibilité

- **Rétrocompatibilité frontend** : `/ws` reste fonctionnel — pas de BREAKING pour les déploiements existants
- **Rétrocompatibilité firmware** : `MSG_ID` est optionnel — les firmwares < v3.8.0 sans support ACK fonctionnent normalement (retry côté serveur puis abandon sans ACK)
- **Rétrocompatibilité protocole TCP** : aucun changement sur le protocole TCP v1 (port 1234)
- **Filtrage payload** : suppression de `UPDATE` vers `buzzerHub` est transparent côté firmware (n'utilisait pas ce message depuis v3.4.0)
