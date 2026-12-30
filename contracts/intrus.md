# Contrat — Type de jeu INTRUS « trouver les bonnes réponses sans tomber sur les intrus » (v14.0.0, milestone #50)

**Issue** : #332 (LOT-2) ; génération IA : nouvelle issue (LOT-3). Plan : `_work/reports/plan-20261229-111041-v14.0.0-r5.md`.

**Statut** : contrat de référence, écrit avant l'implémentation (contract-first). **Révision 9** (2026-12-30) : démarrage du LOT-3 (#334, génération IA) — §11 aligné sur le code livré au LOT-2
(`ValidateIntrusContent`, `AssignIntrusItemIDs`) et sur la rév. 8 (aucun champ de jeu généré) : chronomètre, motifs
d'écart, répartition par défaut, consigne. Révision 8 (2026-12-30) : modification demandée par l'utilisateur au test QUALIF 14.0.0.3 du LOT-2
(`_work/tasks/lot2-change-c4.md`) — **plus d'étape « Continuer »** : la désignation applique verdict, points, élimination,
passage de main, RAZ et fin de manche dans la même action, la désignation suivante est possible aussitôt
(`INTRUS_CONTINUE`, la sous-phase `REVEAL` et `INTRUS_SELECTED` sont retirés) ; **plus d'animation de gain par
réponse** : chaque réponse alimente un **compteur de manche par équipe** (`INTRUS_ROUND_POINTS`), sans toucher au score ;
en fin de manche, le serveur **propose** la gagnante (plus grand compteur, ex æquo possibles) et **l'admin ou
l'animateur confirme et attribue les points par le flux habituel** (présélection #321 + « Attribuer les points » →
`TEAM_POINTS_BATCH` → animation `TvPointsAward`), comme MEMORY, RAFALE et Rafale Picto **[U1]** ; bruitages
`gagne` / `perdu` conservés à chaque désignation **[U2]** (§4, §5.3, §5.4, §5.6, §5.7, §6, §7, §9 ; `award-preselect.md`
rév. 4).
Révision 7 (2026-12-30) : décision utilisateur au test du LOT-2 (scénario A4) — en face cachée, une durée de
mémorisation de **0** est acceptée et supprime la phase `MEMORIZE` (§3.1, §5.2, §5.3, §5.6). Révision 6 (2026-12-29) : amendement issu de la revue du LOT-2 (`_work/reports/code-review-20261229-210000.md`) —
forme de l'`ID` d'une proposition et code `INTRUS_ITEM_ID_INVALID` (§3.1, §11.3), démarrage direct du chronomètre en
face cachée sans son différé en lecture (§5.6). Révision 5, après les corrections du GATE 2 : P2 (RAZ totale), P3 (modes d'affichage face visible / face cachée), P3b (verdict immédiat),
P5 (chronomètre global, qui continue pendant le verdict — P9), P6 (image facultative), P8 (génération IA, essai réel
manuel — P10), P11 (avec RAZ : série, MAX, équipe gagnante), **P11bis (RAZ réservée à Tant que je gagne)**, **P12 (pas de
pénalité avec la RAZ)** ; maquettes retenues M1 = B (révélation sur place), M2 = A (liste à bascule). **Aucun point
ouvert.**

Les choix techniques du planner sont marqués **[planner]**. Décisions utilisateur du GATE 2 : **[GATE 2]** ; décisions de la rév. 8 : **[rév. 8]** ; réponses de l'utilisateur à la rév. 8 : **[U1]** (gagnante proposée, crédit confirmé par l'admin / l'animateur), **[U2]** (bruitages conservés).

> Ce fichier est la **référence unique** pour `dev-backend` et `dev-frontend` sur le type INTRUS.
> En cas de divergence entre backend et frontend, ce document tranche.
> Le backend PEUT modifier le contrat sous contrainte technique, à condition de documenter la raison ici.

> **Nom** : identifiant `INTRUS`, libellé « Intrus », icône 🕵️, couleur `#0f766e`.

---

## 1. Principe

Une question INTRUS pose un **thème** et présente une grille de **propositions** (un texte, et une image facultative).
X propositions sont liées au thème (bonnes réponses) et Y ne le sont pas (intrus), avec **X ≥ 1 et Y ≥ 1**. Selon le
mode d'affichage de la question, les propositions sont **face visible** (lisibles en permanence) ou **face cachée**
(montrées pendant une phase de mémorisation, puis retournées ; une card se retourne quand on la désigne). L'équipe qui
a la main désigne une proposition, et le verdict tombe aussitôt : une bonne réponse rapporte des points, un intrus
coûte une pénalité et, avec l'option mort subite, élimine l'équipe. Il n'y a aucune étape entre deux désignations : la
main passe et la désignation suivante est possible tout de suite ; les points s'ajoutent au compteur sans animation, et
l'animation de points salue la ou les équipes gagnantes en fin de manche **[rév. 8]**. Avec l'option RAZ, la grille est remise en jeu à
chaque changement d'équipe et chaque équipe joue pour sa meilleure série (MAX) : celle qui sélectionne toutes les bonnes
réponses gagne. La manche se joue dans le temps du chronomètre global.

## 2. Décisions d'architecture

| # | Décision |
|---|----------|
| D1 | **Nouveau `QuestionType` `INTRUS`**, avec ses propres champs `GameState` préfixés `INTRUS_` (même patron que RAFALE, ROUE et PICTO). Les champs `MEMOTION_*` ne sont **pas** réutilisés : les handlers LED, ambiance, sons et persistance qui les lisent se déclencheraient à tort **[planner]** |
| D2 | **La machine d'états principale est inchangée** : `PREPARE → READY → COUNTDOWN → STARTED → STOPPED → REVEALED`. Le jeu se déroule en sous-phases internes `INTRUS_SUBPHASE` pendant `STARTED`, sur le modèle de `MEMOTION_SUBPHASE`. Une fin de manche automatique fait **l'arrêt puis la révélation dans la même action** (`STARTED → STOPPED → REVEALED` sous le même verrou, patron `PICTO_FOUND`, `GAME_STATE_MACHINE.md`) |
| D3 | **Les modes réutilisent la logique de MEMOTION** : constantes `SOLO` / `CHACUN_SON_TOUR` / `TANT_QUE_JE_GAGNE` (`MemoryMode*`), règle de conformité des participants `participantsCountConform`, helper de rotation `rotateTeam` (`team_rotation.go`) |
| D4 | **L'affichage réutilise le système de cards de MEMOTION**, factorisé au LOT-1 du plan : grille TV / VPlayer / aperçu régie (`MotionCardGrid` + `MotionCardTile`, retournement **sur place** — maquette M1 retenue B, pas de zoom plein écran pour INTRUS), grille anim (`AnimMotionGrid` paramétrée), formule de colonnes `utils/motionGrid.js`. **Aucun nouveau composant de grille** (consigne utilisateur). La card MEMOTION garde son découpage entête 1/6 · média 4/6 · pied 1/6 |
| D5 | **Confidentialité de la clé** : la liste des intrus `INTRUS_WRONG` rejoint `SecretQuestionFields` : elle n'est jamais envoyée à la TV ni aux tablettes, quelle que soit la phase. Le verdict d'une proposition n'est publié qu'à sa désignation, dans `INTRUS_CARD_STATES` |
| D6 | **Le serveur est seule autorité** sur le verdict, les points, la rotation, l'élimination, le chronomètre et la fin de manche. Les clients n'envoient que des intentions (désigner) |
| D7 | **Ordre de la grille mélangé à chaque `START`** **[planner]** : `INTRUS_ORDER` (des identifiants seulement, sans fuite). Toutes les surfaces rendent la grille dans cet ordre, ce qui garantit la même position partout (même motif que `motionGrid.js`) |
| D8 | Fichiers dédiés **[planner]** : `internal/game/intrus.go` (moteur), `cmd/server/intrus.go` (handlers), `internal/server/http_intrus.go` (upload), `internal/server/ai_generator_intrus.go` (génération IA, LOT-3). `engine.go` n'est pas alourdi |
| D9 | **Chronomètre global de manche** **[GATE 2 P5]** : le timer global existant (`startTimer`, `CURRENT_TIME`, composant `Timer` commun) ; INTRUS n'est **pas** ajouté à la liste des types sans chronomètre global (MEMOTION, ENTRACTE, ROUE) |
| D10 | **Deux modes d'affichage de la grille** **[GATE 2 P3]**, réglage de la question `INTRUS_DISPLAY` : `VISIBLE` (face visible) ou `HIDDEN` (face cachée, patron MEMOTION : sous-phase `MEMORIZE` puis cards retournées, coordonnées au dos). Portée **par question** **[planner]** : comme `MOTION_MEMORIZE_DURATION` de MEMOTION, le mode dépend du contenu (une grille de 12 images ne se mémorise pas comme 4 mots) |

## 3. Modèle de données — question de type `INTRUS`

```jsonc
{
  "ID": "q-123",
  "TYPE": "INTRUS",
  "QUESTION": "Capitales européennes",        // le thème (champ générique réutilisé)
  "CATEGORY": "GEOGRAPHIE",                   // générique, réutilisé
  "POINTS": "2",                              // points par bonne réponse (générique, réutilisé ; défaut éditeur "1")
  "TIME": "120",                              // chronomètre global de manche, en secondes ; "0" ou absent = sans chronomètre (§5.6) [GATE 2 P5]
  "INTRUS_ITEMS": [                           // 4 à 12 propositions [GATE 2 P7]
    { "ID": "i1", "TEXT": "Paris", "IMAGE": "/question/q-123/intrus_i1_4821.jpg" },  // IMAGE facultative [GATE 2 P6]
    { "ID": "i6", "TEXT": "Sydney" }
  ],
  "INTRUS_WRONG": ["i6"],                     // identifiants des intrus — SECRET (§8)
  "INTRUS_MODE": "TANT_QUE_JE_GAGNE",         // SOLO | CHACUN_SON_TOUR | TANT_QUE_JE_GAGNE ; absent = SOLO
  "INTRUS_DISPLAY": "HIDDEN",                 // VISIBLE (face visible) | HIDDEN (face cachée) ; absent = VISIBLE [GATE 2 P3]
  "INTRUS_MEMORIZE_DURATION": 10,             // secondes de mémorisation, HIDDEN seulement : 0 (pas de mémorisation) ou 3 à 120 ; ignoré en VISIBLE
  "INTRUS_SUDDEN_DEATH": true,                // mort subite ; absent = false
  "INTRUS_RESET": false,                      // RAZ ; absent = false ; TANT_QUE_JE_GAGNE seulement (§6.4)
  "INTRUS_WRONG_PENALTY": -1                  // −100..0, 0 = aucune pénalité (défaut) ; type WrongPenalty réutilisé (#254)
}
```

Champs de question : `omitempty` autorisé, comme pour tous les champs de question (la règle « jamais `omitempty` » ne
vaut que pour `GameState`). Registre (`question_types.go`) :
`OwnedFields = INTRUS_ITEMS, INTRUS_WRONG, INTRUS_MODE, INTRUS_DISPLAY, INTRUS_MEMORIZE_DURATION, INTRUS_SUDDEN_DEATH,
INTRUS_RESET, INTRUS_WRONG_PENALTY`, `MediaSlots = nil` (les images sont **par proposition**, en nombre variable : elles ne se
décrivent pas par une liste fixe d'emplacements, exactement comme les images des paires MEMORY, #187 — §3.3),
`NestableInMotionCard = false`, `HasPlayerInput = true` (désignation depuis un VPlayer).

### 3.1 Règles de validation — une seule implémentation, côté serveur

L'éditeur affiche le refus du serveur sur la ligne fautive, comme pour PICTO. Il peut contrôler en amont, mais ne fait
jamais foi.

| Règle | Code de refus (HTTP 400, texte `CODE: message`) |
|-------|-------------------------------------|
| 4 ≤ nombre de propositions ≤ 12 | `INTRUS_ITEM_COUNT` |
| `TEXT` après `trim` : 1 à 40 caractères (le texte reste **obligatoire**, même avec une image) | `INTRUS_ITEM_LENGTH` |
| Aucun doublon de `TEXT` (comparaison sans casse ni accents, après `trim`) | `INTRUS_ITEM_DUPLICATE` |
| `ID` d'une proposition, s'il est fourni : `^[A-Za-z0-9_-]{1,32}$` et unique dans la question ; contrôlé **avant toute écriture** (refus = rien sur disque, aucune image écrite) **[rév. 6]** | `INTRUS_ITEM_ID_INVALID` |
| `INTRUS_WRONG` non vide, chaque ID existant, au moins une bonne réponse | `INTRUS_WRONG_COUNT` |
| `INTRUS_MODE` dans les 3 valeurs, ou absent | `INTRUS_MODE_INVALID` |
| `INTRUS_DISPLAY` dans `VISIBLE` / `HIDDEN`, ou absent | `INTRUS_DISPLAY_INVALID` |
| En `HIDDEN` : `INTRUS_MEMORIZE_DURATION` entier égal à **0** (pas de phase de mémorisation) **ou** de 3 à 120 (l'éditeur propose 10) ; 1, 2, négatif, > 120 ou non entier → refus **[rév. 7]** | `INTRUS_MEMORIZE_INVALID` |
| Image d'une proposition : extension dans `defaultQuestionImageExts` (png, jpg, jpeg, gif, webp, svg), 2 Mo au plus par fichier **[planner]** ; un `IMAGE` conservé doit désigner un fichier de **cette** question (`/question/<id>/…`, sans `..`) | `INTRUS_IMAGE_INVALID` |
| `TIME` : entier de 0 à 3600 ; une valeur invalide est lue comme 0 (sans chronomètre), sans erreur | — |
| `INTRUS_WRONG_PENALTY` entier de −100 à 0 ; une valeur invalide est lue comme 0, sans erreur (même tolérance que `QCM_WRONG_PENALTY`) ; ignorée avec la RAZ (§6.4) **[GATE 2 P12]** | — |
| `INTRUS_RESET = true` seulement avec `INTRUS_MODE = TANT_QUE_JE_GAGNE` **[GATE 2 P11bis]** | `INTRUS_RESET_MODE` |

Les `ID` des propositions sont attribués par le serveur à l'enregistrement s'ils sont absents (`i1`, `i2`…), et
conservés ensuite (stabilité des clés de maps et des noms de fichiers image). Un `ID` fourni par le client n'est jamais
utilisé tel quel avant d'avoir passé la règle `INTRUS_ITEM_ID_INVALID`.

**Contrôle de chemin des images** **[rév. 6]** : le nom d'un fichier image écrit est construit uniquement à partir d'un
`ID` validé (`intrus_<ID>_<aléa>.<ext>`), et le chemin final, une fois nettoyé (`filepath.Clean`), doit rester dans le
dossier de la question (`questions/<id>/`) ; sinon refus `INTRUS_IMAGE_INVALID`, rien sur disque. Un `IMAGE` conservé
suit la même règle (préfixe `/question/<id>/`, sans `..`).

### 3.2 HTTP — `POST /questions` (multipart, existant)

Champs ajoutés pour `type=INTRUS` : `intrus_items` (JSON `[{ "ID"?, "TEXT", "IMAGE"? }]`), `intrus_wrong` (JSON des
**index de ligne** des intrus dans `intrus_items` **[planner]** : le serveur les convertit en ID), `intrus_mode`,
`intrus_display`, `intrus_memorize_duration`, `intrus_sudden_death` (`true`/`false`), `intrus_reset` (`true`/`false`), `intrus_wrong_penalty`, et
les fichiers `intrus_item_image_<index>` (§3.3). `TIME` passe par le champ générique existant. Ces champs sont ignorés
pour tout autre type. Le format exact est fixé par `dev-backend` et documenté ici s'il diffère.

### 3.3 Images des propositions **[GATE 2 P6]**

- **Envoi** : un fichier par proposition illustrée, champ multipart `intrus_item_image_<index>` (`<index>` = position
  0-based dans `intrus_items`, car l'`ID` n'existe pas encore à la création). Fichier enregistré sous
  `data/files/questions/<id>/intrus_<itemID>_<aléa>.<ext>`, `IMAGE` = `/question/<id>/<fichier>` (même convention que
  `memory_card_<pairID>_1`).
- **Conservation** : un `IMAGE` déjà présent dans le JSON `intrus_items` est conservé (après le contrôle de préfixe du
  §3.1). **Retrait** : une proposition envoyée sans `IMAGE` ni fichier perd son image.
- **Redimensionnement côté éditeur** **[planner]** : avant l'envoi, l'éditeur réduit les images matricielles (png, jpg,
  webp) à 1280 px au plus grand côté (JPEG ou WebP, qualité 0,85). 12 images restent ainsi loin de la limite de
  32 Mo du formulaire multipart (`ParseMultipartForm(32 << 20)`). SVG et GIF sont envoyés tels quels (2 Mo au plus).
- **Affichage** : face de la card avec image = image dans la zone média 4/6, `TEXT` dans le pied 1/6 ; sans image =
  `TEXT` centré (comme aujourd'hui). Une même grille peut mélanger les deux. En `HIDDEN`, le dos de la card ne montre
  que ses coordonnées (§5.7). Les images sont publiques (TV, tablettes, anim) :
  elles ne doivent pas trahir le verdict, ce qui relève du contenu saisi (avertissement dans l'éditeur).

## 4. Champs `GameState`

Tous les champs sont présents et **jamais `omitempty`**, initialisés non nil dans `NewEngine()`, remis à vide par
`Ready()` / `InitGame()` / `NEW_GAME`, et **non persistés** (exclus dans `state_persistence.go` avec les `Motion*`).
Le chronomètre utilise les champs génériques existants (`CURRENT_TIME`, `DELAY`…), sans champ propre.

| Champ JSON | Type | Valeur hors INTRUS | Description |
|------------|------|--------------------|-------------|
| `INTRUS_SUBPHASE` | string | `""` | `""` \| `MEMORIZE` (HIDDEN, mémorisation > 0) \| `GRID`. La valeur `REVEAL` est **retirée** **[rév. 8]** : il n'y a plus de sous-phase bloquante après un verdict |
| `INTRUS_ORDER` | []string | `[]` | Ordre d'affichage des ID, mélangé au `START` (D7) |
| `INTRUS_CARD_STATES` | map[string]string | `{}` | Grille **en jeu** : ID → `UNPLAYED` \| `GOOD` \| `WRONG`. `UNPLAYED` = pas encore désignée dans la grille en jeu (face visible ou dos, selon `INTRUS_DISPLAY`, §5.7). Avec RAZ, toute la grille repasse `UNPLAYED` à chaque changement d'équipe (§6.4) |
| `INTRUS_CARD_TEAMS` | map[string]string | `{}` | ID → équipe qui l'a désigné dans la grille en jeu ; `""` pour une proposition dévoilée en fin de manche sans avoir été désignée |
| `INTRUS_CURRENT_TEAM` | string | `""` | Équipe qui a la main |
| `INTRUS_CURRENT_TEAM_COLOR` | []int | `[]` | RGB de l'équipe qui a la main |
| `INTRUS_PARTICIPATING_TEAMS` | []string | `[]` | Équipes participantes, dans l'ordre de passage |
| `INTRUS_ELIMINATED_TEAMS` | []string | `[]` | Équipes éliminées (mort subite) |
| `INTRUS_LAST_RESULT` | object | `{"SEQ":0,"ID":"","TEAM":"","RESULT":"","POINTS":0,"SERIES_LOST":false}` | Dernier verdict (`RESULT` : `GOOD` \| `WRONG` \| `""`), `POINTS` signé ajouté au compteur de manche de l'équipe (+POINTS, pénalité, différence de MAX avec RAZ, ou 0), `SERIES_LOST` = la série vient de revenir à 0. **`SEQ`** **[rév. 8]** : numéro du verdict, +1 à chaque désignation acceptée, 0 au `START` / `Ready()` ; il identifie un verdict même quand la même proposition est redésignée après une RAZ, sert au contrôle de concurrence de `INTRUS_SELECT` (§5.3) et à l'affichage minimal du verdict (§5.7). Remplace `INTRUS_SELECTED` (retiré, redondant avec `ID`) |
| `INTRUS_COUNTS` | object | `{"GOOD_FOUND":0,"GOOD_TOTAL":0,"WRONG_FOUND":0,"WRONG_TOTAL":0}` | Sans RAZ : compteurs de la grille (base de la fin, §6.3). Avec RAZ : propositions distinctes trouvées au moins une fois, pour information (la fin se juge sur les séries, §6.4). Les totaux X et Y sont publics |
| `INTRUS_TEAM_SERIES` | map[string]object | `{}` | Avec RAZ : équipe → `{"GOOD":n,"POINTS":p,"MAX":m}` (série en cours — non nulle seulement pour l'équipe qui a la main — : nombre de bonnes réponses et points ; meilleure série en points). Vide sans RAZ |
| `INTRUS_ROUND_POINTS` | map[string]int | `{}` | **[rév. 8, U1]** Compteur de manche : équipe participante → points gagnés dans la manche, **non crédités** au score (sans RAZ : somme des +POINTS et des pénalités, peut être négative ; avec RAZ : MAX). Toutes les équipes participantes y figurent dès `INTRUS_SET_TEAMS` / `START` (0). Base de la gagnante proposée et du montant pré-rempli au crédit de fin de manche (§5.4) |
| `INTRUS_WINNERS` | []string | `[]` | En `REVEALED` : **gagnante(s) proposée(s)** — la ou les équipes au plus grand `INTRUS_ROUND_POINTS`, s'il est > 0 (ex æquo possibles), dans les deux familles de règles (§6.3, §6.4) **[rév. 8, U1]** ; vide si aucune. C'est une proposition : rien n'est crédité tant que l'admin ou l'animateur n'a pas validé |
| `INTRUS_END_REASON` | string | `""` | En `REVEALED` : `ALL_GOOD_FOUND` \| `ALL_WRONG_FOUND` (sans RAZ) \| `TEAM_COMPLETED` (avec RAZ) \| `ALL_ELIMINATED` \| `TIME_UP` \| `ADMIN` |

État interne du moteur, **non sérialisé** : `intrusFound map[id]{result, team}` (première désignation de chaque
proposition, toutes équipes confondues — base des compteurs et, sans RAZ, de la grille dévoilée en `REVEALED`) et, avec RAZ,
les bonnes réponses de la série en cours (celles de la grille en jeu de l'équipe qui a la main).

Bilan des champs `GameState` **[rév. 8]** : `INTRUS_SELECTED` **disparaît**, `INTRUS_ROUND_POINTS` **apparaît** (toujours
14 champs) ; `INTRUS_SUBPHASE` perd la valeur `REVEAL` ; `INTRUS_LAST_RESULT` gagne `SEQ` ; `INTRUS_WINNERS` devient la
gagnante proposée, aussi sans RAZ (U1) ; les 9 autres sont inchangés. Les champs contenant un nom d'équipe — à traiter au renommage et à la purge d'équipe — restent
`INTRUS_CURRENT_TEAM`, `INTRUS_PARTICIPATING_TEAMS`, `INTRUS_ELIMINATED_TEAMS`, `INTRUS_CARD_TEAMS`,
`INTRUS_LAST_RESULT.TEAM`, `INTRUS_TEAM_SERIES`, `INTRUS_WINNERS`, **`INTRUS_ROUND_POINTS`** (nouveau : clé renommée,
entrée purgée) et `intrusFound` côté moteur ; `INTRUS_SELECTED` n'en contenait pas. Tout test qui énumère les champs
`INTRUS_*` (taille du nœud `GAME`, exhaustivité de la sérialisation) remplace `INTRUS_SELECTED` par
`INTRUS_ROUND_POINTS` (le nombre reste 14).

## 5. Déroulé d'une manche

### 5.1 Préparation — `PREPARE` / `READY`

- `INTRUS_SET_TEAMS { TEAMS: [...] }` (admin) : choix et ordre des équipes, même patron que `MEMOTION_SET_TEAMS`.
  La première équipe devient `INTRUS_CURRENT_TEAM`.
- `participantsConform` : cas INTRUS = `participantsCountConform(INTRUS_MODE, len(INTRUS_PARTICIPATING_TEAMS))` (SOLO :
  exactement 1 équipe ; multi : au moins 2), réévalué après `INTRUS_SET_TEAMS` (`reevaluatePrepareReadyUnsafe`).

### 5.2 Lancement — `COUNTDOWN` → `STARTED`

À l'entrée en `STARTED` : mélange de `INTRUS_ORDER`, toutes les propositions `UNPLAYED`, compteurs initialisés,
`intrusFound` vidé. Puis, selon `INTRUS_DISPLAY` :
- `VISIBLE` : `INTRUS_SUBPHASE = GRID` et démarrage du chronomètre global si `TIME > 0` (§5.6) ;
- `HIDDEN` : `INTRUS_SUBPHASE = MEMORIZE` (toutes les faces montrées) pendant `INTRUS_MEMORIZE_DURATION` secondes,
  puis passage automatique en `GRID` (cards retournées) et démarrage du chronomètre de manche si `TIME > 0` (§5.6,
  §5.7) ;
- `HIDDEN` avec `INTRUS_MEMORIZE_DURATION = 0` **[rév. 7]** : **pas de sous-phase `MEMORIZE`** ni de minuterie de
  mémorisation ; `INTRUS_SUBPHASE = GRID` dès le `STARTED`, cards **face cachée** (dos à coordonnées), et chronomètre
  global démarré comme en `VISIBLE` (§5.6).

### 5.3 Sous-phases pendant `STARTED`

Le verdict est **immédiat**, dans les deux modes d'affichage **[GATE 2 P3b]**, et **rien ne sépare deux désignations**
**[rév. 8]** : une désignation acceptée applique, dans la même action et sous le même verrou, le verdict (en `HIDDEN`, la
card se retourne), les points ou la pénalité **au compteur de manche** (§6.2, rien n'est crédité au score), la série et le MAX (§6.4), l'élimination (§6.5), le
test de fin de manche (§6.3 / §6.4), puis — si la manche continue — le passage de main (§6.1) et la RAZ éventuelle
(§6.4). La sous-phase reste `GRID` : la désignation suivante est acceptée aussitôt. Il n'y a ni « Révéler », ni
« Annuler », ni « Continuer ».

| Depuis | Action | Émetteurs | Vers | Effet |
|--------|--------|-----------|------|-------|
| `MEMORIZE` (absente si durée 0) | fin de la minuterie de mémorisation (serveur) | — | `GRID` | Cards retournées (dos), chronomètre de manche démarré si `TIME > 0`. Toute action INTRUS pendant `MEMORIZE` : `WRONG_SUBPHASE` |
| `GRID` | `INTRUS_SELECT { ID, SEQ }` | VPlayer **de l'équipe qui a la main** (non éliminée), anim, TV (aperçu régie) | `GRID`, ou fin de manche (`REVEALED`) | Verdict via `INTRUS_WRONG` (`GOOD` / `WRONG`), `INTRUS_LAST_RESULT` (`SEQ` + 1), points et série selon §6.2 / §6.4, élimination en mort subite (§6.5), compteurs et séries mis à jour ; puis fin de manche si une condition §6.3 / §6.4 est remplie (arrêt + révélation dans la même action, §5.4), sinon passage de main (§6.1) et RAZ éventuelle (§6.4). Bruitage : `gagne` (bonne réponse) ou `perdu` (intrus) **[U2]** |
| toute | `REVEAL` (action existante de la régie, « Terminer la manche ») | admin, anim (conduite existante) | `REVEALED` | `INTRUS_END_REASON = ADMIN` |

**Refus** (`ACTION_REFUSED { ACTION, REASON }`, ciblé vers l'émetteur, même mécanisme que #248/#253), dans cet ordre :
`NOT_STARTED`, `WRONG_SUBPHASE` (désignation pendant `MEMORIZE`), `STALE_SELECTION` **[rév. 8]**, `ITEM_NOT_FOUND`,
`TEAM_ELIMINATED` (VPlayer dont l'équipe est éliminée — testé **avant** `NOT_YOUR_TURN`, conformément à §6.5),
`NOT_YOUR_TURN` (VPlayer d'une autre équipe active, ou non lié), `ITEM_ALREADY_PLAYED` (proposition déjà
désignée dans la grille en jeu, c'est-à-dire depuis la dernière RAZ avec l'option, depuis le début sans elle).

**Concurrence** **[rév. 8]** : sans étape entre deux désignations, deux désignations quasi simultanées (tablette +
anim, ou deux tablettes de la même équipe) sont **sérialisées** sous `e.mu` et chacune est jugée sur l'état laissé par
la précédente. Pour qu'une désignation ne s'applique jamais à un état qu'elle n'a pas vu (ex. l'anim désigne pour
Rouge, mais un intrus de Rouge vient de donner la main à Bleu et de remettre la grille à zéro), `INTRUS_SELECT` porte
`SEQ` = la valeur de `INTRUS_LAST_RESULT.SEQ` affichée par le client au moment du toucher : **obligatoire** pour les
trois émetteurs ; si elle est absente ou différente de la valeur courante, refus `STALE_SELECTION` (le client se
resynchronise sur l'`UPDATE` déjà reçu ; l'anim et la tablette peuvent afficher « la grille a changé, touchez à
nouveau » ou rien). Conséquence : de deux touchers simultanés, le premier traité l'emporte et le second reçoit
`STALE_SELECTION` ; un double toucher rapide de la même équipe n'applique que le premier.

Pendant `PAUSED`, toute action INTRUS est refusée (`NOT_STARTED`) ; le chronomètre (ou la minuterie de mémorisation)
est suspendu par la pause existante. Un appui sur un buzzer physique est **ignoré** (`ProcessButtonPress`, cas INTRUS).

### 5.4 Fin de manche et révélation — `REVEALED`

Une fin automatique (§6.3, §6.4) est déclenchée **par la désignation qui la provoque** (désignation fatale : dernier
intrus en mort subite, dernière bonne réponse, dernier intrus, série complète) et fait l'arrêt puis la révélation **dans
la même action** (D2) ; l'expiration du chronomètre (§5.6) aussi. La régie peut aussi terminer (STOP puis RÉPONSE, ou
« Terminer la manche ») : `ADMIN`. `INTRUS_WINNERS` est fixé à ce moment (§6.3 sans RAZ, §6.4 avec) ; la TV l'annonce
dans le bandeau (« Bleu gagne ! »).

**Crédit de fin de manche — flux habituel** **[rév. 8, U1]** — aucun mécanisme nouveau ; INTRUS rejoint les types à
compteur de manche (MEMORY multi, RAFALE, Rafale Picto) :
- le moteur ne crédite **rien** pendant la manche ni à la révélation (aucun `SCORE_CHANGE`, aucun `POINTS_AWARDED`
  émis par le moteur INTRUS) ;
- à l'entrée en `REVEALED`, la page Jeu admin **présélectionne** les équipes de `INTRUS_WINNERS` (règle unique
  `utils/awardPreselect.js`, `award-preselect.md` §2, ligne INTRUS) et pré-remplit le montant de **chaque** équipe à son
  `INTRUS_ROUND_POINTS` (`defaultTeamAward`, comme `RAFALE_TEAM_COUNTERS` / `PICTO_ROUND_POINTS`) ; l'anim affiche le
  même montant par équipe (`getTeamAward`, crédit générique `AnimCreditControl`) ;
- l'admin ou l'animateur **confirme** (peut décocher, cocher une autre équipe, modifier le montant), puis « Attribuer
  les points » → `TEAM_POINTS_BATCH` existant (`DISPLAY = true`) : score d'équipe, `SCORE_CHANGE`, animation
  `TvPointsAward`, historique / palmarès `POINTS_AWARDED`, verrou `AWARDED_TEAMS` — tout est l'existant ;
- règles communes de la présélection : jamais une équipe déjà créditée, jamais un montant ≤ 0 (une équipe à compteur
  négatif n'est pas proposée ; l'admin peut toujours saisir une pénalité à la main).

À l'entrée en `REVEALED`, toutes les cards passent **face visible** (dans les deux modes) :
- **sans RAZ**, la grille dévoilée est la **grille globale** (`intrusFound`) : chaque proposition trouvée garde son
  verdict et l'équipe qui l'a désignée ;
- **avec RAZ**, c'est la **grille en jeu au moment de la fin** (celle de l'équipe qui avait la main — la gagnante en
  cas de `TEAM_COMPLETED`) **[planner]** ;
- dans les deux cas, les propositions non jouées sont dévoilées (`GOOD` / `WRONG`, `INTRUS_CARD_TEAMS = ""`, faces
  « non trouvée »).
Bruitage : `reveal`, sauf après `TIME_UP` où le `temps-ecoule` de `OnTimeUp` suffit **[planner]**. Aucun crédit automatique à la
révélation : le crédit, l'historique et le palmarès passent par l'attribution de fin de manche ci-dessus.

### 5.5 Relance

`Ready()` sur la même question : remise à zéro complète (§4), comme MEMOTION.

### 5.6 Chronomètre global de manche **[GATE 2 P5]**

- `TIME > 0` : le chronomètre global démarre à l'entrée en `GRID` — au `STARTED` en `VISIBLE` et en `HIDDEN` avec
  mémorisation 0 **[rév. 7]**, **à la fin de la mémorisation** en `HIDDEN` avec mémorisation > 0 **[planner]** (la mémorisation ne consomme pas le temps de jeu). Il passe par
  `maybeStartDeferredTimerUnsafe` (son de question à démarrage différé compris), s'affiche dans `zone-timer`
  (composant `Timer` commun, `DECISIONS.md` « tv ») et déclenche le décompte sonore existant (#287). En `HIDDEN` avec
  mémorisation > 0, si le son de question différé **n'est pas en lecture** à l'entrée en `GRID` (déjà terminé pendant la mémorisation, ou
  absent), le chronomètre démarre **directement** (`startTimer`), sans attendre un `ReleaseDeferredTimer` déjà passé
  **[rév. 6]**. `TIME = 0` ou
  absent : aucun chronomètre, la manche ne finit que par §6.3 / §6.4 ou la régie **[planner]** (permis aussi avec la RAZ,
  §6.4).
- **Minuterie de mémorisation** (`HIDDEN`) : même patron que `StartMotionMemorizeTimer` (démarrée hors verrou après le
  broadcast du `STARTED`, affichée par le `Timer` commun) ; son expiration fait passer en `GRID` et démarre le
  chronomètre de manche, **jamais** `OnTimeUp` ni `Stop`.
- Le chronomètre tourne sans interruption entre deux désignations (il n'y a plus d'étape de verdict, rév. 8 ; P9
  sans objet) ; la régie dispose de la PAUSE existante.
- **Expiration** : `OnTimeUp` (bruitage `temps-ecoule`, pulsation lumineuse existante), puis, dans `stopIfCurrent`, cas
  INTRUS : `INTRUS_END_REASON = TIME_UP`, arrêt puis révélation dans la même action (§5.4). Un verdict déjà donné
  reste acquis (le verdict étant immédiat, aucune désignation n'est jamais « en attente »).
- **Concurrence** : l'expiration et les actions INTRUS passent sous `e.mu` ; `stopIfCurrent` revérifie le ticker et la
  phase `STARTED`. Une action INTRUS arrivée après l'expiration reçoit `NOT_STARTED`.

### 5.7 Modes d'affichage — ce que voit chaque surface **[GATE 2 P3]**

| Sous-phase / état | `VISIBLE` (face visible) | `HIDDEN` (face cachée) |
|-------------------|--------------------------|------------------------|
| `MEMORIZE` | — (n'existe pas) | Absente si durée 0 (les cards apparaissent directement de dos) **[rév. 7]**. Sinon : toutes les faces (texte, image) ; TV : bandeau « Mémorisez ! » et minuterie de mémorisation dans `zone-timer` (patron MEMOTION) ; aucune card touchable |
| `UNPLAYED` en `GRID` | Face : texte (+ image) lisible, nature inconnue | **Dos** : coordonnées seulement (`A1`…`C4`, patron du mode Secret MEMOTION) |
| Désignation → `GOOD` / `WRONG` | La card prend aussitôt sa face de verdict **sur place**, message dans le bandeau haut | La card **se retourne sur place** et montre en même temps la proposition et son verdict, message dans le bandeau haut |
| `GOOD` / `WRONG` (grille en jeu) | Face de verdict (couleur d'équipe / intrus hachuré), qui reste affichée | Idem, face visible (une card jouée reste ouverte tant que la RAZ ne la referme pas) |
| `REVEALED` | Grille globale dévoilée | Idem, toutes les cards face visible |

- **TV, aperçu régie, VPlayer** : la même grille, au même endroit (D7). Les tablettes de l'équipe qui a la main peuvent
  toucher les cards `UNPLAYED` en `GRID` (une face en `VISIBLE`, un dos en `HIDDEN`).
- **Anim et régie** : voient toujours les textes et la clé (petit ✗ discret), même en `HIDDEN` ; les cards encore
  retournées sur la TV y sont marquées « dos » (🂠), pour que l'animateur sache ce que voit le public.
- **Mémorisation** : une seule fois, au lancement ; la RAZ ne la rejoue pas **[planner]** (l'enjeu est la mémoire).
- **Affichage minimal du verdict** **[rév. 8]** (purement visuel, côté client, ne bloque **aucune** saisie) : quand un
  nouveau `INTRUS_LAST_RESULT.SEQ` arrive et que la card désignée n'est plus dans l'état de son verdict (cas de la RAZ :
  l'intrus fait passer la main et remet la grille à `UNPLAYED` dans la même action), la TV, l'aperçu régie et les
  tablettes gardent la face de verdict de cette card (`ID`, `RESULT`, couleur de `TEAM`) **1,5 s** **[planner]**, puis
  appliquent l'état reçu (retour face visible sans verdict, ou dos en `HIDDEN`). Un nouveau `SEQ` pendant ce délai
  l'interrompt et affiche le nouveau verdict. Sans RAZ, la card jouée garde son verdict et ce délai n'a pas d'effet.
- **Compteurs** **[rév. 8]** : à chaque désignation, seul le **compteur de manche** de l'équipe
  (`INTRUS_ROUND_POINTS`) change, sans animation ; il s'affiche sur la chip d'équipe (TV, tablettes, anim, régie) à la
  place du score. Le bandeau du verdict et le bruitage signalent la désignation. Le score d'équipe ne bouge qu'au
  crédit de fin de manche (§5.4).
- **Avec RAZ**, toutes les surfaces affichent la série de l'équipe qui a la main (« Série 3/7 · 6 pts ») et le MAX de
  chaque équipe (sur sa chip d'équipe) ; l'anim et la régie, en plus, un tableau série / MAX par équipe.

## 6. Règles de jeu

Deux familles de règles, selon l'option RAZ :
- **Sans RAZ** (seule règle en SOLO et en Chacun son tour) : règle d'origine de #332 — chaque proposition se joue une fois, points et pénalité
  au fil de l'eau, fin quand il n'y a plus de bonne réponse ou plus d'intrus à trouver (§6.3).
- **Avec RAZ** (Tant que je gagne seulement) : règle **série / MAX** de l'utilisateur **[GATE 2 P11]** — chaque équipe construit une
  série, la perd quand elle se trompe, ne garde que sa meilleure série ; une équipe qui sélectionne toutes les bonnes
  réponses gagne (§6.4).

### 6.1 Passage de main — immédiat, dans l'action `INTRUS_SELECT` **[rév. 8]**

| Mode | Après une bonne réponse | Après un intrus |
|------|------------------------|-----------------|
| `SOLO` | garde la main | garde la main (si elle n'est pas éliminée) |
| `CHACUN_SON_TOUR` | équipe suivante | équipe suivante |
| `TANT_QUE_JE_GAGNE` | garde la main | équipe suivante |

Le passage de main a lieu dans la même action que le verdict, après le test de fin de manche : en Chacun son tour,
l'équipe suivante a la main dès l'`UPDATE` du verdict (après une bonne réponse comme après un intrus), et peut désigner
aussitôt. « Équipe suivante » = la suivante dans `INTRUS_PARTICIPATING_TEAMS` en **sautant les équipes éliminées**, à partir de la
position de l'équipe courante, **même si celle-ci vient d'être éliminée**. ⚠️ `rotateTeam` appelé sur une liste filtrée
renverrait `list[0]` quand l'équipe courante en est absente : il faut un helper dédié `nextActiveTeam` (tests de rotation
dédiés).

### 6.2 Points — sans RAZ

- Bonne réponse : `+POINTS` (entier tiré de `POINTS`) **ajouté au compteur de manche** de l'équipe
  (`INTRUS_ROUND_POINTS`) dès la désignation **[rév. 8]**.
- Intrus : `INTRUS_WRONG_PENALTY` (≤ 0) ajouté au compteur de manche, qui **peut devenir négatif** **[planner]**.
- Rien n'est crédité au score d'équipe pendant la manche : ni `SCORE_CHANGE`, ni animation, ni flash d'ambiance, ni
  événement d'historique. Le crédit (niveau `TEAM`) a lieu en fin de manche, confirmé par l'admin ou l'animateur (§5.4).

### 6.3 Fin de manche — sans RAZ (testée à chaque désignation, juste après le verdict) **[rév. 8]**

Dans cet ordre :
1. Plus aucune équipe active (toutes éliminées) → `ALL_ELIMINATED`. En SOLO avec mort subite : dès le premier intrus.
2. Plus de bonne réponse à trouver (`GOOD_FOUND = GOOD_TOTAL`) → `ALL_GOOD_FOUND`.
3. Plus d'intrus à trouver (`WRONG_FOUND = WRONG_TOTAL`) → `ALL_WRONG_FOUND`.

Sans RAZ, rien n'est remis en jeu : une proposition jouée le reste, et les compteurs sont ceux de la grille. En multi
avec mort subite, s'il ne reste qu'une équipe active, elle **continue seule** jusqu'à une autre condition de fin
**[GATE 2 P4]**. Le chronomètre (§5.6) ou la régie peuvent aussi terminer la manche.

**Gagnante(s) proposée(s) sans RAZ** **[rév. 8, U1]** : à la fin de manche (quel qu'en soit le motif), `INTRUS_WINNERS` =
la ou les équipes au **plus grand `INTRUS_ROUND_POINTS`** (« l'équipe avec le plus de points actifs »), s'il est > 0 ;
égalité : ex æquo ; aucun compteur positif : aucune proposition. En SOLO, la seule équipe est proposée si son compteur
est > 0. L'admin ou l'animateur confirme et attribue (§5.4).

### 6.4 Option RAZ — série, MAX et équipe gagnante (Tant que je gagne seulement) **[GATE 2 P2 + P11 + P11bis + P12]**

**Portée** — la RAZ n'existe qu'en `TANT_QUE_JE_GAGNE` **[GATE 2 P11bis]** : elle n'a pas de sens en Chacun son tour
(la main passe après chaque désignation) ni en SOLO (une seule équipe). Le serveur refuse `INTRUS_RESET = true` avec
un autre mode (`INTRUS_RESET_MODE`, §3.1) ; l'éditeur grise la case hors Tant que je gagne et la décoche si le mode
change.

**Grille** — à chaque changement d'équipe (désignation qui donne la main à une autre équipe, élimination comprise ;
**sans étape intermédiaire**, dans la même action que le verdict **[rév. 8]** — l'affichage minimal §5.7 garde le
verdict lisible), toute la grille en jeu repasse `UNPLAYED` et `INTRUS_CARD_TEAMS` est vidé, **trouvailles comprises** : en
`VISIBLE`, les faces de verdict disparaissent (les textes restent lisibles) ; en `HIDDEN`, toutes les cards se referment.
Tant qu'une équipe garde la main, sa grille reste ouverte, et une proposition ne s'y désigne qu'une fois
(`ITEM_ALREADY_PLAYED`).

**Série** — la **série en cours** est celle de l'équipe qui a la main : les bonnes réponses qu'elle a sélectionnées
depuis sa prise de main, et les points qui vont avec (`nombre × POINTS`). En Tant que je gagne, une série = une prise
de main :
- bonne réponse : elle rejoint la série, et l'équipe garde la main (qu'elle ait été trouvée ou non par une autre équipe
  avant la RAZ — c'est le sens des points regagnés de P2bis) ;
- **intrus** : la série revient à 0 (« les points reviennent à 0 quand l'équipe perd »), la main passe à l'équipe
  suivante (§6.1) et, en mort subite, l'équipe est éliminée. Une équipe qui reprend la main repart d'une série à 0.

**MAX et score** — le **MAX** d'une équipe est sa meilleure série de la manche, en points ; **seul le MAX compte**.
À chaque nouveau MAX, le compteur de manche de l'équipe prend la valeur du MAX (`INTRUS_ROUND_POINTS[équipe] = MAX`,
la différence est ajoutée) **[rév. 8]** : il évolue en direct, sans animation ; une erreur ne retire rien ; le montant
proposé au crédit de fin de manche est exactement le MAX (§5.4). **Pas de pénalité** avec la RAZ **[GATE 2 P12]** : la perte de la série en tient lieu ;
`INTRUS_WRONG_PENALTY` est ignorée par le serveur et le champ est grisé dans l'éditeur quand la RAZ est cochée.

**Fin de manche** (remplace la fin sur le cumul de r3) :
1. L'équipe qui a la main sélectionne **toutes les bonnes réponses** (X) dans sa série → fin immédiate, à la
   désignation (avant tout passage de main), `INTRUS_END_REASON = TEAM_COMPLETED`, cette équipe est **gagnante** (`INTRUS_WINNERS = [équipe]`).
   Pas de bonus **[planner]** : son MAX (X × POINTS) est de toute façon le plus haut possible.
2. Plus aucune équipe active (mort subite) → `ALL_ELIMINATED` ; gagnante(s) = plus grand MAX.
3. Chronomètre écoulé → `TIME_UP` ; gagnante(s) = **plus grand MAX** (« l'équipe avec le plus grand MAX gagne »).
4. Régie (« Terminer la manche ») → `ADMIN` ; gagnante(s) = plus grand MAX.

Avec RAZ, `INTRUS_ROUND_POINTS` = MAX, donc la règle « plus grand compteur de manche » de §6.3 donne la même gagnante
(celle de `TEAM_COMPLETED` a le MAX le plus haut possible). Comme sans RAZ, c'est une **proposition** : l'admin ou
l'animateur confirme et attribue les points (§5.4) **[rév. 8, U1]**.

Égalité de MAX : **toutes les équipes à égalité sont gagnantes** (ex æquo, plusieurs noms dans `INTRUS_WINNERS`)
**[planner]**. MAX nul pour toutes : aucune gagnante. « Plus d'intrus à trouver » ne termine pas la manche avec RAZ (les
intrus sont remis en jeu).

**Chronomètre non obligatoire** **[planner]** : une série ne compte que des propositions distinctes (grille ouverte
pendant la prise de main), elle est donc bornée à X bonnes réponses ; aucune accumulation infinie n'est possible ; la
manche finit dès qu'une équipe complète sa série, et la régie peut toujours terminer.

### 6.5 Option mort subite

L'équipe qui désigne un intrus est ajoutée à `INTRUS_ELIMINATED_TEAMS` au verdict. Une équipe éliminée ne peut plus
avoir la main, et ses VPlayer reçoivent `TEAM_ELIMINATED` ; avec RAZ, son MAX reste acquis et compte pour désigner la
gagnante.

### 6.6 Combinaisons mode d'affichage × RAZ × modes de jeu

| | Sans RAZ | Avec RAZ (Tant que je gagne seulement) |
|---|---|---|
| `VISIBLE` | Jeu de connaissance : verdicts affichés, chaque proposition se joue une fois, fin quand plus de bonne réponse ou plus d'intrus | Course à la série complète : les verdicts s'effacent à chaque changement d'équipe ; il faut se souvenir des intrus |
| `HIDDEN` | Mémoire de position + connaissance : on mémorise la grille, les cards jouées restent ouvertes | Mémoire maximale : tout se referme à chaque changement d'équipe (sens de l'option voulu par #332) |

| Mode de jeu | RAZ |
|-------------|-----|
| `SOLO` | Interdite (`INTRUS_RESET_MODE`) — règle sans RAZ |
| `CHACUN_SON_TOUR` | Interdite (`INTRUS_RESET_MODE`) — règle sans RAZ |
| `TANT_QUE_JE_GAGNE` | Permise : une série = une prise de main (elle s'arrête au premier intrus, qui fait aussi passer la main) ; la grille reste ouverte pendant la série ; victoire si l'équipe enchaîne les X bonnes réponses |

## 7. Actions WebSocket

### 7.1 Client → serveur

| Action | Payload | Liste blanche (`inbound_allowlist.go`) | Pendant `LAUNCH_LOCK` |
|--------|---------|----------------------------------------|-----------------------|
| `INTRUS_SET_TEAMS` | `{ "TEAMS": ["Rouge","Bleu"] }` | admin | refusée (conduite) |
| `INTRUS_SELECT` | `{ "ID": "i3", "SEQ": 4 }` (`SEQ` obligatoire, §5.3) | TV, VPlayer, anim | refusée, **sauf VPlayer** (action de joueur, même exemption que `FLIP_MEMORY_CARD`) |

`INTRUS_CONTINUE` est **retirée** **[rév. 8]** (constante, payload, liste blanche, dispatch, boutons « Continuer » de
l'anim, de la régie et de l'aperçu). Les actions INTRUS sont donc **2**. Pendant un **ENTRACTE** (`GameState.ENTRACTE =
true`, liste réduite de `inbound_allowlist.go`), les deux sont refusées comme toute action de jeu (aucune n'est ajoutée à
la liste réduite).

`INTRUS_SELECT` d'un VPlayer est une action liée (`isBoundPlayerAction`) : l'équipe est celle du joueur lié par jeton
de session (`vplayer-session.md`), jamais une valeur du payload. Aucune action existante n'est ouverte à un nouveau type
de client.

### 7.2 Serveur → client

Aucune nouvelle action sortante : tout passe par le `GameState` des broadcasts existants (`UPDATE`, `TIMER` du
chronomètre, etc.), et les refus par `ACTION_REFUSED`. Accusé côté VPlayer : il suit le patron #248 du retournement
MEMOTION (pas de pastille « reçu » : la card désignée, qui prend sa face de verdict, suffit).

## 8. Confidentialité — règle non négociable

- `QUESTION.INTRUS_WRONG` est ajouté à `SecretQuestionFields` (`internal/protocol/messages.go`). Il est retiré **sur les
  trois sites de sérialisation** de la TV et des tablettes : `serializeFilteredFor` (chemin TV), chemin VPlayer
  individualisé (`messages.go`, bloc `SecretQuestionFields` du VPlayer), état initial `HELLO` / reconnexion. Il est
  **conservé** pour l'admin et l'anim (l'anim affiche la clé discrètement, maquette M1).
- Aucun autre champ ne doit permettre de déduire un verdict non révélé : `INTRUS_CARD_STATES` ne contient `GOOD` /
  `WRONG` qu'après révélation (en `VISIBLE`, la nature d'une card lisible n'est jamais publiée avant sa désignation), `INTRUS_ORDER` / `INTRUS_ITEMS` ne portent aucun indice (le mélange n'est pas
  corrélé à la clé ; le nom des fichiers image ne contient que l'ID de la proposition), et `INTRUS_COUNTS` ne compte
  que des verdicts déjà révélés.
- **Textes en `HIDDEN`** **[planner]** : comme pour MEMOTION (`MOTION_CARDS`), `INTRUS_ITEMS` reste dans `QUESTION` pour
  la TV et les tablettes ; un joueur qui inspecterait le trafic pourrait retrouver le texte d'une card retournée. Seule
  la **nature** (`INTRUS_WRONG`) est protégée, l'affichage face cachée relève du jeu, pas de la sécurité (même niveau
  que MEMOTION).
- Tests exigés : présence de la clé absente de **chaque** chemin TV et VPlayer (UPDATE, START, STOP, PAUSE, CONTINUE,
  TIMER, fan-out chaud, HELLO, payload individualisé), et présente pour admin et anim.

## 9. Périphériques, ambiance, sons

| Élément | Comportement |
|---------|--------------|
| Buzzers (LED) | Pendant la manche : buzzers de l'équipe qui a la main en `SOLID` à la couleur d'équipe, ceux des autres équipes (éliminées comprises) en `DIM` — helper actif / participants de `led.go`, déjà partagé par MEMORY, RAFALE, ROUE et PICTO. Rafraîchis à chaque passage de main. Appui ignoré. **Aucun changement firmware** |
| Éclairage d'ambiance | `ambiance.ActiveTeam` = `INTRUS_CURRENT_TEAM` (scène « tour d'équipe » existante) ; pulsation « temps écoulé » existante à l'expiration ; **aucun flash de gain par réponse** (aucun `SCORE_CHANGE` pendant la manche) ; le comportement existant lié au crédit ne joue qu'à l'attribution de fin de manche par l'admin / l'animateur (§5.4) **[rév. 8]** |
| Sons | Bruitages globaux existants seulement : `gagne` (bonne réponse ; avec RAZ, à chaque bonne réponse, même sans nouveau MAX), `perdu` (intrus) — signal du verdict, conservé à chaque désignation (décision utilisateur **[U2]**) —, `reveal` (fin de manche hors `TIME_UP`), `temps-ecoule` et décompte (#287) du chronomètre global. **Aucun nouveau bruitage.** Le sous-titre de `perdu` (`soundCues.js`) devient « Paire ratée en MEMORY, intrus en INTRUS » |
| TV | Structure commune (`DECISIONS.md` « tv ») : `zone-timer` = composant `Timer` commun (mm:ss + barre) ; `zone-question` = thème + équipe qui a la main + compteurs (sans RAZ) ou série de l'équipe au tour (avec RAZ) ; `zone-media` = grille de cards MEMOTION (image facultative en 4/6, dos à coordonnées en `HIDDEN`) ; en `MEMORIZE`, `zone-timer` porte la minuterie de mémorisation ; `zone-answers` = bandeau des équipes (compteur de manche `INTRUS_ROUND_POINTS` sur chaque chip **[rév. 8]** ; éliminées barrées ; avec RAZ, MAX de chaque équipe sur sa chip, gagnante(s) proposée(s) mises en avant en `REVEALED`). Écran statique : `overflow: hidden`, unités viewport, `min-height: 0` |

## 10. Non-régression exigée

| Zone | Vérification |
|------|--------------|
| MEMOTION (affichage factorisé au LOT-1) | TV, VPlayer, aperçu régie et anim : rendu, sélection, zoom, faces DONE, mode Secret et cartes imbriquées inchangés (suites vitest et Go existantes au vert + tests de non-régression écrits avant la factorisation) |
| Chronomètre global | Types existants : démarrage, expiration (`OnTimeUp`, `STOPPED`), PICTO `TIMEOUT`, minuteur différé (#219) inchangés ; MEMOTION / ENTRACTE / ROUE toujours sans chronomètre global ; mémorisation MEMOTION (`MOTION_MEMORIZE_DURATION`) inchangée |
| Upload multipart | Images MEMORY / MEMOTION / cartes inchangées ; champs `intrus_*` ignorés pour les autres types |
| Registre de types | `TestQuestionTypeRegistry_Exhaustive` ; un type inconnu ne retombe pas sur `SPEEDY` (#183) |
| Fixtures | Round-trip octet pour octet des fixtures `testdata/questions/*.json` et des `question.json` de `data/files/questions` (`models_roundtrip_test.go`) |
| Liste blanche entrante | Seules les 2 actions INTRUS (`INTRUS_SET_TEAMS`, `INTRUS_SELECT`) sont ajoutées, aucune action existante n'est élargie ; liste réduite de l'ENTRACTE inchangée **[rév. 8]** |
| Filtres de sérialisation | Retrait de `ROUE_PHRASE` / `PICTO_WORDS` / `RAFALE_PICTO_WORDS` inchangé ; seul `INTRUS_WRONG` est ajouté |
| LED MEMORY / RAFALE / ROUE / PICTO | Inchangées |
| Génération IA (LOT-3) | Schémas, validation et mapping des types déjà générables (SPEEDY, QCM, MEMORY, MEMOTION, MEMOTION_PLUS, ARDOISE) inchangés ; un job sans INTRUS ne paie pas son schéma (filtrage #1710.7) |
| Types existants | Suites complètes au vert |

## 11. Génération IA des questions INTRUS — LOT-3 (#334) **[GATE 2 P8, rév. 9]**

Amendement de `contracts/ai-generation.md` (renvoi ajouté par `doc-updater`) ; fournisseurs : `ai-multi-provider.md`.
La génération ne produit que le **contenu** d'une question (thème, propositions, clé, chronomètre, catégorie,
difficulté) : aucun champ `GameState`, aucune action, aucun réglage de jeu de la rév. 8 n'est concerné.

### 11.1 Requête

`POST /api/generate-questions` : la clé `"INTRUS"` est acceptée dans `distribution` (`generableQuestionTypes` +
validation `validateGenerateRequest`). Côté client, `INTRUS` **sort du filtre d'exclusion** de `GENERABLE_TYPES`
(`questionTypeMeta.js`, miroir de `generableQuestionTypes`) et apparaît dans la répartition de `AIGenerateModal`, avec
le libellé « Intrus » et l'icône 🕵️ de `QUESTION_TYPES`. **Par défaut : 0 % et décoché** (`DEFAULT_DISTRIBUTION` /
`DEFAULT_TYPE_ENABLED`, comme MEMOTION et ARDOISE) **[planner]** : un job existant n'en génère pas sans le demander.

### 11.2 Variante du schéma de sortie

Ajoutée à `buildQuestionSchema` **seulement si** `INTRUS` est actif dans la répartition (`activeGenerableTypes`).
Compatible avec le mode strict de Groq (`ai-multi-provider.md` §6, leçon #142) : racine non-`anyOf`, toutes les
propriétés dans `required`, `additionalProperties: false` à chaque niveau objet (y compris les items), aucun identifiant,
aucune contrainte `minItems` / `maxItems` / `maxLength` (inapplicables en strict : les bornes sont vérifiées au §11.3).

| Champ | Type schéma | Note |
|-------|-------------|------|
| `TYPE` | `enum` `["INTRUS"]` | discriminant de la variante |
| `CATEGORY`, `QUESTION`, `TIME`, `DIFFICULTY` | communs (§5 de `ai-generation.md`) | `QUESTION` = le thème ; `TIME` = chronomètre de manche choisi par le LLM |
| `INTRUS_ITEMS` | array de `{ "TEXT": string, "WRONG": boolean }` | propositions et clé dans une seule liste (le LLM ne manipule pas d'ID) |

Mode, mode d'affichage, mémorisation, options, pénalité et images ne sont **pas** générés : défauts appliqués au
mapping (§11.4).

### 11.3 Validation serveur (`validateGeneratedQuestions`, cas INTRUS)

Contrôles communs inchangés (`CATEGORY`, `DIFFICULTY`, `QUESTION` non vide, `TIME` clampé). Puis, pour INTRUS, la
question est convertie en `IntrusContent` (textes **trimés**, ID `i1…iN` par `AssignIntrusItemIDs`, `Wrong` = ID des
items `WRONG: true`, mode / affichage absents) et passée à **`ValidateIntrusContent`** — la fonction partagée avec
l'upload, livrée au LOT-2 (`internal/game/intrus_validate.go`) ; aucune règle n'est réécrite côté IA. Premier refus →
question écartée, comptée dans `skipped_count`, motif ajouté à `reasons` sous la forme
`INTRUS: <CODE>: <message>` (ex. `INTRUS: INTRUS_WRONG_COUNT: au moins un intrus est exigé`), jamais d'erreur globale.
Couvre : nombre (4 à 12, `INTRUS_ITEM_COUNT`), longueur (1 à 40 après trim, `INTRUS_ITEM_LENGTH`), doublon (sans casse
ni accents, `IntrusTextKey`, `INTRUS_ITEM_DUPLICATE`), X = 0 ou Y = 0 (`INTRUS_WRONG_COUNT`). `INTRUS_ITEM_ID_INVALID`
ne peut pas se produire (ID attribués par le serveur).

**`TIME`** **[planner]** : le clamp commun `[5, 300]` de `ai-generation.md` §5.1 s'applique ; pour INTRUS seulement, le
plancher est relevé à **30 s** (clamp `[30, 300]`) — un chronomètre de manche de 5 s rendrait la grille injouable.
Une question générée a donc toujours un chronomètre (`TIME > 0`) ; l'admin peut le mettre à 0 dans l'éditeur.

### 11.4 Mapping vers `question.json`

`TYPE: "INTRUS"` ; `QUESTION` = thème ; `INTRUS_ITEMS` = `[{ID, TEXT}]` (textes trimés, `ID` `i1…iN` dans l'ordre reçu,
sans `IMAGE`) ; `INTRUS_WRONG` = ID des propositions `WRONG: true` ; `INTRUS_MODE`, `INTRUS_DISPLAY`,
`INTRUS_MEMORIZE_DURATION`, `INTRUS_SUDDEN_DEATH`, `INTRUS_RESET`, `INTRUS_WRONG_PENALTY` **absents** (SOLO, face
visible, sans option, pénalité 0) ; `TIME` = valeur clampée (§11.3, chaîne comme dans le modèle) ; `POINTS` selon la
difficulté (`speedyOrQCMPoints`, points **par bonne réponse**, versés au compteur de manche, rév. 8). La question écrite
est identique à une question saisie dans l'éditeur avec ces défauts et se recharge dans `IntrusEditor` sans
modification.

### 11.5 Consigne du prompt

Bloc conditionnel de `buildGenerationPrompt` (comme MEMOTION #137 et ARDOISE), **seulement si** `distribution["INTRUS"]
> 0` : un thème précis dans `QUESTION` ; 6 à 10 propositions de préférence (4 à 12 permis), dont au moins une bonne
réponse et au moins un intrus, environ un tiers d'intrus **[planner]** ; intrus plausibles mais **sans ambiguïté**
(aucune proposition ne doit pouvoir être défendue comme liée au thème, ni une bonne réponse comme étrangère) ; textes
courts (40 caractères au plus), sans doublon ; `WRONG: true` pour un intrus ; `TIME` de 60 à 180 s selon le nombre de
propositions et la difficulté.

### 11.6 Tests

- Schéma : la variante INTRUS respecte les règles du mode strict Groq (test structurel, comme
  `ai_generator_schema_filtering_1710_7_test.go`) ; absente quand INTRUS n'est pas demandé ; les variantes des types déjà
  générables sont inchangées octet pour octet.
- Validation et mapping : réponses enregistrées (fixtures `internal/server/testdata/ai/intrus_*.json`) **des deux
  fournisseurs** (`anthropic`, `groq`), cas valides et invalides (X = 0, Y = 0, doublon accentué, texte de 41
  caractères, 3 et 13 propositions, `TIME` 5 → 30 et 900 → 300), motif `INTRUS: <CODE>` ; la question mappée passe
  `ValidateIntrusContent` et se relit via le modèle (round-trip).
- Prompt : bloc INTRUS présent seulement si demandé.
- Front : `GENERABLE_TYPES` contient INTRUS (et toujours pas RAFALE, ENTRACTE, ROUE, PICTO, RAFALE_PICTO) ; ligne de
  répartition, défaut 0 % / décoché.
- Appel réel **[GATE 2 P10]** : procédure manuelle `tests/procedures/` en QUALIF, exécutée par l'utilisateur avec sa
  propre clé (aucune clé réelle ne passe par l'équipe) ; issue #334 marquée `VALID-HUMAINE`.
