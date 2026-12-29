# Contrat — Types de question, hôtes et cartes polymorphes

> **Statut** : contrat créé en phase Plan du milestone `v7.0.0 — MEMOTION+ : cœur` (#183, #184, #185),
> étendu en phase Plan de `v7.1.0 — MEMOTION+ : carte MEMORY` (#187).
> **Référence v7.0.0** : `_work/reports/plan-memotion-v700-20260821.md`.
> **Référence v7.1.0** : `_work/reports/plan-memotion-v710-memory-20260824-154844.md`,
> `-v2-20260824-161449.md`, `-value-20260824-163512.md`.
> **#186 (ARDOISE en carte) est fermée « not planned »** le 2026-08-24 — voir §7.2.
> Ce fichier est la **référence unique** pour le discriminant de type porté par une carte MEMOTION,
> la portée carte de l'état et des actions, le contexte d'hôte normalisé et le barème de points.
> Les fichiers `models.md`, `game-state.md` et `websocket-actions.md` y renvoient sans le dupliquer.

---

## 1. Vocabulaire

| Terme | Définition |
|---|---|
| **Type de jeu** | `SPEEDY` \| `QCM` \| `MEMORY` \| `MEMOTION` \| `ARDOISE` — l'énumération existante, inchangée |
| **Hôte** | Ce qui fait tourner une manche d'un type. Deux hôtes existent : l'hôte **question** (le cycle `GamePhase` classique) et l'hôte **carte MEMOTION** (la sous-machine `MEMOTION_SUBPHASE`) |
| **Contenu typé** | Les champs de données propres à un type (`QCM_ANSWERS`, `MEMORY_PAIRS`, `ARDOISE_KEYBOARD_TYPE`…) — portés indifféremment par une `Question` ou par une `MotionCard` |
| **Emplacement actif** | L'unique carte MEMOTION en cours de jeu. Il n'y en a jamais deux |

**Profondeur d'imbrication plafonnée à 1** : une carte MEMOTION ne peut pas porter le type
`MEMOTION`. Contrainte structurelle, validée à l'enregistrement et à la sélection.

---

## 2. Contenu typé partagé (`TypedContent`)

Les champs de contenu propres à un type sont regroupés dans une structure **partagée entre
`Question` et `MotionCard`**, embarquée à plat dans le JSON des deux (aucun niveau
d'imbrication supplémentaire).

```go
// internal/game/models.go
type TypedContent struct {
    // SPEEDY / ARDOISE
    Answer      string `json:"ANSWER,omitempty"`
    // QCM
    QCMAnswers        *QCMAnswers `json:"QCM_ANSWERS,omitempty"`
    QCMCorrect        string      `json:"QCM_CORRECT,omitempty"`
    QCMHintsEnabled   bool        `json:"QCM_HINTS_ENABLED,omitempty"`
    QCMHintThreshold1 float64     `json:"QCM_HINT_THRESHOLD_1,omitempty"`
    QCMHintThreshold2 float64     `json:"QCM_HINT_THRESHOLD_2,omitempty"`
    QCMPenalty1       float64     `json:"QCM_PENALTY_1,omitempty"`
    QCMPenalty2       float64     `json:"QCM_PENALTY_2,omitempty"`
    // ARDOISE
    ArdoiseKeyboardType KeyboardType `json:"ARDOISE_KEYBOARD_TYPE,omitempty"`
    // MEMORY
    MemoryPairs  []MemoryPair  `json:"MEMORY_PAIRS,omitempty"`
    MemoryConfig *MemoryConfig `json:"MEMORY_CONFIG,omitempty"`
    MemoryMode   string        `json:"MEMORY_MODE,omitempty"`
}
```

> ⚠️ **Invariant de non-régression, à garantir par test** : l'embarquement ne change **aucun** nom
> de champ JSON. Les 85 `question.json` existants doivent se relire et se réécrire **octet pour
> octet à l'identique**. C'est la condition d'acceptation la plus stricte du lot — voir §9.

> ⚠️ **Déviation d'implémentation (#184, B-B1) — asymétrie `omitempty` sur `Answer`.** Le snippet
> ci-dessus montre un unique champ `Answer` avec `omitempty` ; en pratique, `Question` **garde son
> propre champ `Answer` déclaré explicitement** (`json:"ANSWER"`, **sans** `omitempty`), à côté de
> l'embarquement de `TypedContent`. Raison : 26/85 `question.json` persistent `"ANSWER":""`
> explicitement (question sans réponse), et `Question.Answer` n'a jamais eu `omitempty` — lui en
> ajouter un via l'embarquement aurait fait disparaître la clé au premier réenregistrement,
> violant l'invariant octet-pour-octet ci-dessus. À l'inverse, `TypedContent.Answer` **garde**
> `omitempty` : aucune carte MEMOTION existante ne porte `ANSWER` (le SPEEDY de carte utilise
> `ANSWER_TEXT`/`ANSWER_IMAGE`), et sans `omitempty` chacune en gagnerait une vide. La règle de
> précédence JSON de Go sur les champs embarqués (le champ le moins imbriqué gagne en cas de
> collision de nom) fait que le `Answer` explicite de `Question` reste seul déterminant pour l'hôte
> question ; `TypedContent.Answer` ne s'applique qu'à `MotionCard`, qui n'a pas de champ `Answer`
> propre pour entrer en collision. Vérifié par test dédié avant implémentation et par le round-trip
> des 85 fixtures (§10.3).
>
> ⚠️ **Mise à jour v7.1.0 — le motif a changé, le tag doit rester.** Ce `omitempty` était justifié
> par le seul usage futur « ARDOISE-en-carte » (#186). **#186 est fermée « not planned »**
> (2026-08-24) : `TypedContent.Answer` n'a plus aucun consommateur prévu. **Le retirer casserait
> néanmoins la suite de tests** — chaque carte MEMOTION existante gagnerait une clé `"ANSWER":""`
> qu'elle n'a jamais eue, violant l'invariant de round-trip octet-pour-octet. Le tag reste donc en
> place **pour préserver l'invariant**, et non plus en prévision d'un usage. Ne pas le « nettoyer »
> au motif que #186 est abandonnée.

**Pourquoi partager plutôt que dupliquer sur `MotionCard`** : c'est ce qui rend l'adaptateur
« carte → question synthétique » (déjà présent dans `AnimPage.jsx`) trivial — une copie de champs
de même nom — et ce qui permet à `AnimQcmOptions`, aux sous-éditeurs et aux vues TV de servir les
deux hôtes sans variante. Un futur type n'ajoute ses champs **qu'une seule fois**.

---

## 3. `MotionCard` — discriminant de type

```go
type MotionCard struct {
    ID         string       `json:"ID"`
    Type       QuestionType `json:"TYPE,omitempty"`   // absent ou "" ⇒ SPEEDY
    RectoTheme string       `json:"RECTO_THEME"`
    RectoImage string       `json:"RECTO_IMAGE,omitempty"`
    Difficulty int          `json:"DIFFICULTY"`
    PointsRule *PointsRule  `json:"POINTS_RULE,omitempty"`  // §6

    // Contenu SPEEDY historique — conservé tel quel
    QuestionText  string `json:"QUESTION_TEXT,omitempty"`
    QuestionImage string `json:"QUESTION_IMAGE,omitempty"`
    AnswerText    string `json:"ANSWER_TEXT,omitempty"`
    AnswerImage   string `json:"ANSWER_IMAGE,omitempty"`

    TypedContent  // embarqué à plat — §2
}
```

**Rétrocompatibilité** : une carte sans `TYPE` vaut `SPEEDY` et se comporte exactement comme
aujourd'hui. Aucune migration de fichier. Les 9 questions MEMOTION existantes sont inchangées.

**Validation à l'enregistrement** : `TYPE` doit appartenir à l'énumération **et** avoir
`NestableInMotionCard = true` dans le registre (§7). `MEMOTION` est refusé (profondeur 1).

### 3.1 Champs propres au type (`OwnedFields`) vs champs de la carte

Le registre (§7) déclare, pour chaque type, les champs de `TypedContent` qui **lui appartiennent**
(`OwnedFields`). Tout le reste appartient à la **carte**, pas au type.

| Portée | Champs | Change avec le type ? |
|---|---|---|
| **Carte** — face de grille, énoncé, barème | `RECTO_THEME`, `RECTO_IMAGE`, `DIFFICULTY`, `POINTS_RULE`, `QUESTION_TEXT`, `QUESTION_IMAGE` | ❌ jamais — conservés tels quels quel que soit le `TYPE` |
| **Carte — son** ✨ v11.6.0 (#235) | `SOUND`, `SOUND_TIMER_DELAYED`, `SOUND_LOOP` (`sound.md` §14.4) | ❌ jamais — champs **communs de carte**, conservés quel que soit le `TYPE` ; **préservés côté serveur par `ID` de carte** à chaque ré-édition (jamais par le frontend) |
| **`SPEEDY`** | `ANSWER_TEXT`, `ANSWER_IMAGE` | ✅ |
| **`QCM`** | `QCM_ANSWERS`, `QCM_CORRECT`, `QCM_HINTS_ENABLED`, `QCM_HINT_THRESHOLD_1/2`, `QCM_PENALTY_1/2` | ✅ |
| **`ARDOISE`** *(hôte question uniquement)* | `ANSWER`, `ARDOISE_KEYBOARD_TYPE` | ✅ |
| **`MEMORY`** *(v7.1.0, imbricable)* | `MEMORY_PAIRS`, `MEMORY_CONFIG`, `MEMORY_MODE` | ✅ |

> *(v11.2.2, #279, LOT-6 — décision utilisateur du 2026-10-15)* Les cinq champs d'indices QCM
> (`QCM_HINTS_ENABLED`, `QCM_HINT_THRESHOLD_1/2`, `QCM_PENALTY_1/2`) restent des `OwnedFields` QCM
> (cohérence serveur, hôte question), mais **n'existent plus sur une carte MEMOTION** : ignorés et
> retirés à l'enregistrement, jamais déclenchés au jeu — voir §7.1.

`OwnedFields` sert à trois choses : le **verrou de type** (§3.2), la **cohérence serveur** (§3.2),
et le **montage du sous-éditeur** dans l'éditeur de carte.

### 3.2 Verrouillage du type d'une carte — décision utilisateur du 2026-08-21

**Le type d'une carte ne peut plus changer dès qu'elle porte du contenu propre à son type.**
Ni avertissement, ni perte silencieuse : c'est **interdit**.

Le thème, la difficulté, l'énoncé et le barème **ne verrouillent jamais** : ils appartiennent à la
carte, pas au type, et survivent intacts à toute bascule. Les compter reviendrait à verrouiller une
carte avant qu'il y ait quoi que ce soit à perdre.

Le verrou n'est pas définitif — il **oblige à vider explicitement** le contenu propre au type avant
de basculer. C'est tout l'objet de la décision : la destruction devient un geste délibéré de
l'utilisateur au lieu d'un effet de bord de l'enregistrement.

#### Prédicat exact

> **Une carte est déverrouillée tant qu'aucun de ses `OwnedFields` ne s'écarte de sa valeur de
> création.**

Le prédicat porte sur l'**écart à la valeur de création**, et non sur la non-nullité. La distinction
n'est pas théorique : plusieurs `OwnedFields` ont une valeur par défaut non vide dès la création
d'une carte, relevée dans `QuestionsPage.jsx` (`formData` initial et `handleAddMotionCard`).

| Type | `OwnedField` | Valeur de création | Verrouille quand |
|---|---|---|---|
| `SPEEDY` | `ANSWER_TEXT` / `ANSWER_IMAGE` | `""` / absente | non vide |
| `QCM` | `QCM_ANSWERS` / `QCM_CORRECT` | `{"","","",""}` / `""` | une réponse ou la désignation est saisie |
| ~~`QCM`~~ | ~~`QCM_HINTS_ENABLED`~~ | — | **sans objet en carte** *(v11.2.2, #279, LOT-6)* : une carte n'a pas d'indices, le champ n'est plus ni proposé ni persisté sur une carte (§7.1) |
| ~~`QCM`~~ | ~~`QCM_HINT_THRESHOLD_1/2`~~ | — | **sans objet en carte** *(#279)* — idem |
| ~~`QCM`~~ | ~~`QCM_PENALTY_1/2`~~ | — | **sans objet en carte** *(#279)* — idem ; la valeur de création QCM d'une carte se réduit à `QCM_ANSWERS` vides + `QCM_CORRECT` vide |

> *(v11.2, #254)* `QCM_WRONG_PENALTY` est un champ de **question hôte QCM seulement** : il n'est **pas** dans `OwnedFields`, n'existe pas sur une carte MEMOTION et n'intervient dans aucun verrou de sélecteur de type. **Les indices n'ont aucun effet sur la pénalité d'une mauvaise réponse** *(décision utilisateur, option A)* : même pénalité que la réponse ait été donnée avant ou après la révélation d'indices, y compris pour une réponse éliminée par un indice ; la régie peut décocher une équipe ou modifier le champ « Points » avant le clic.
| `MEMORY` *(v7.1.0)* | `MEMORY_PAIRS` | **liste de paires vides** | **au moins une paire porte du contenu** — un `TEXT` ou une `IMAGE` sur l'une de ses deux faces |
| `MEMORY` *(v7.1.0)* | `MEMORY_MODE` | **`"SOLO"`** | s'écarte de cette valeur |
| `MEMORY` *(v7.1.0)* | `MEMORY_CONFIG` | **8 réglages non vides** | l'un d'eux s'écarte de son défaut |
| ~~`ARDOISE`~~ | ~~`ARDOISE_KEYBOARD_TYPE`~~ | — | **sans objet** : ARDOISE n'est pas imbricable (§7.2), aucune carte ne porte ses `OwnedFields` |

> ⚠️ **Un prédicat écrit « au moins un `OwnedField` non vide » verrouillerait une carte QCM dès sa
> création** (`QCM_HINT_THRESHOLD_1` vaut `0.25`, jamais vide), et de même une carte MEMORY
> (`MEMORY_MODE` vaut `"SOLO"`). Le sélecteur serait grisé en permanence sur ces types : la
> fonctionnalité serait morte à la livraison. `SPEEDY` seul y échappe, car ses deux `OwnedFields`
> naissent vides — d'où un piège qui ne se voit pas en testant le cas par défaut.

> **`MEMORY_PAIRS` — ajouté au tableau en v7.1.0 (#187), sur signalement de `code-reviewer`.**
> Il figurait dans les `OwnedFields` MEMORY (§3.1) mais avait été **omis de ce tableau** ;
> `dev-frontend` l'avait déjà traité comme un `OwnedField` à part entière dans
> `utils/motionCardLock.js`, en documentant l'écart. Le tableau est aligné sur l'implémentation, qui
> était la bonne : sans cette ligne, on pourrait renseigner huit paires illustrées puis basculer
> librement la carte vers `SPEEDY` — c'est-à-dire exactement la destruction silencieuse que le
> verrou existe pour empêcher (§3.2). Le motif est le même que `QCM_ANSWERS` : la valeur de création
> est une **structure vide mais présente**, donc le verrou porte sur la présence de **contenu**, pas
> sur celle de la liste.

#### Deux niveaux d'application

| Niveau | Règle | Ce que cela garantit |
|---|---|---|
| **UI** (`QuestionsPage.jsx`) | Sélecteur **désactivé** dès qu'un `OwnedField` s'écarte de sa valeur de création, raison affichée à côté | La discipline de saisie |
| **Serveur** (`handleUploadQuestion`) | Une carte ne doit **jamais porter de contenu appartenant à un autre type que son `TYPE` déclaré** → **HTTP 400 `CARD_TYPE_CONTENT_MISMATCH`** | L'intégrité des données : aucune donnée orpheline |

> ⚠️ **La règle serveur porte sur la cohérence de la charge utile reçue, pas sur une comparaison
> avec la version stockée.** C'est délibéré :
> - elle reste **sans état** — `handleUploadQuestion` reconstruit la question de zéro et n'a jamais
>   eu besoin de relire l'ancienne version, il ne commence pas ici ;
> - elle autorise le parcours **« vider le contenu → le sélecteur se débloque → changer de type →
>   enregistrer »** en **un seul** enregistrement ;
> - elle ferme le contournement par appel direct à l'API : une carte `TYPE=QCM` porteuse d'un
>   `ANSWER_TEXT` est rejetée, au lieu de conserver une donnée orpheline.
>
> Le serveur **ne réplique pas** le verrou d'interface : une charge utile internement cohérente
> issue d'un appel hors interface est acceptée. Écart connu, borné, et sans effet sur l'intégrité
> des données.

**Cas limites :**

| Situation | Verdict |
|---|---|
| Carte neuve, `SPEEDY` ou `QCM`, aucun `OwnedField` écarté de son défaut | Type librement modifiable |
| Thème, difficulté, énoncé ou barème renseignés — rien d'autre | **Modifiable** — ces champs appartiennent à la carte |
| Un texte de réponse SPEEDY saisi | **Verrouillée** |
| Une réponse QCM saisie, ou la bonne réponse désignée | **Verrouillée** *(les seuils d'indices ne verrouillent plus : sans objet en carte depuis #279)* |
| `OwnedFields` ramenés à leurs valeurs de création | Redevient modifiable — le verrou est réactif |
| `TYPE` inchangé, contenu quelconque | Toujours accepté |
| Charge utile portant du contenu de deux types à la fois | **HTTP 400**, quelle que soit son origine |

**Rétrocompatibilité** : les cartes des 9 questions MEMOTION existantes valent `SPEEDY` et portent
un `ANSWER_TEXT` renseigné — elles s'ouvrent donc **verrouillées sur `SPEEDY`**. Sans effet : leur
type implicite est déjà le bon, rien ne cherche à le changer, et elles ne portent que du contenu
`SPEEDY`, donc cohérentes au sens de la règle serveur. Elles se rouvrent, se modifient et se
réenregistrent exactement comme aujourd'hui.

---

## 4. Contexte d'hôte normalisé

Une implémentation de type ne lit **jamais** `GamePhase` ni `MEMOTION_SUBPHASE` directement. Elle
reçoit de son hôte un triplet normalisé :

```go
type HostContext struct {
    Playable     bool   // les entrées sont acceptées, le contenu est en jeu
    Revealed     bool   // la réponse est montrée
    TimerRunning bool   // un chronomètre décompte pour cette manche
    CardID       string // "" pour l'hôte question ; ID de carte pour l'hôte carte MEMOTION
}
```

**Table de dérivation — spécification unique, implémentée des deux côtés :**

| Hôte | `Playable` | `Revealed` | `TimerRunning` |
|---|---|---|---|
| **Question** | `PHASE == STARTED` | `PHASE == REVEALED` | `PHASE == STARTED` **et** `CURRENT_TIME > 0` |
| **Carte MEMOTION** | `MEMOTION_SUBPHASE == QUESTION` | `MEMOTION_SUBPHASE == REVEAL` | `MEMOTION_SUBPHASE == QUESTION` **et** `CURRENT_TIME > 0` |
| **Aucun** (GRID, MEMORIZE, SELECTED, PREPARE, READY…) | `false` | `false` | `false` |

#### `TimerRunning` — toujours dérivé de `CURRENT_TIME`, jamais du ticker

> **`TimerRunning` vaut « l'hôte est dans son état courant **et** `CURRENT_TIME > 0` ». Il ne doit
> jamais être dérivé de l'existence d'un objet ticker côté serveur.**

Le motif est structurel, pas esthétique : `Engine.timer` est un `*time.Ticker`, **champ privé jamais
sérialisé**. Un client ne peut pas l'observer, donc **aucune implémentation JS ne pourra jamais s'y
conformer**. Une clause qu'un des deux côtés est structurellement incapable d'implémenter n'est pas
une spécification partagée. `CURRENT_TIME` est en revanche diffusé (tag JSON `CURRENT_TIME`, exposé
côté client sous `gameState.timer`) : c'est la seule base sur laquelle les deux côtés peuvent
converger.

S'y ajoute une **convention déjà en production** : `AnimPage.jsx` alimente
`motion.timerRunning = gameState.timer > 0` depuis #160, valeur consommée par `AnimConductPanel` →
`AnimMotionActions` → la matrice de gestes de `utils/motionRules.js`. Dériver `HostContext.TimerRunning`
autrement donnerait à `/anim` **deux notions contradictoires de « le chrono tourne » dans le même
panneau**.

> ⚠️ **La même expression dans les deux lignes, délibérément.** Un composant de type reçoit ce
> triplet sans savoir quel hôte le lui fournit : si `TimerRunning` signifiait « la phase est
> STARTED » chez l'un et « un décompte reste » chez l'autre, le même composant se comporterait
> différemment selon son hôte — exactement la classe de défaut que `HostContext` existe pour
> empêcher.

> 📌 **Ce que le contrat garantit, et ce qu'il ne garantit pas** : les deux côtés appliquent la
> **même expression au même état**. Ils ne sont pas tenus à l'égalité instantanée à travers le
> réseau — le serveur lit `CURRENT_TIME` à l'instant de l'appel, le client la dernière valeur
> diffusée, d'où un écart possible d'un tick. C'est de la latence, inhérente à toute valeur dérivée
> non sérialisée, et c'est exactement le même régime que `Playable` et `Revealed`. Ce n'est **pas**
> un motif pour sérialiser le triplet (§4, « Non sérialisé »).

#### `CardID` — règle unique, sans cas particulier

> **`CardID` vaut toujours `MEMOTION_SELECTED`. Sans condition, sans branchement, quelle que soit
> la sous-phase et quel que soit le type de la question.**

Cette formulation n'a **aucune** exception à énumérer, parce que `MEMOTION_SELECTED` est déjà exactement
l'identité de la carte en jeu à tout instant :

| Situation | `MEMOTION_SELECTED` | Donc `CardID` |
|---|---|---|
| Question non-MEMOTION | `""` (remis à zéro dans `Ready()` et `InitGame()`) | `""` — hôte question |
| MEMOTION en `MEMORIZE` ou `GRID` | `""` (posé par `initMotionStateUnsafe`, par l'expiration du timer de mémorisation et par chaque retour en `GRID`) | `""` — aucune carte en jeu |
| MEMOTION en `SELECTED`, `QUESTION` ou `REVEAL` | ID de la carte (posé par `SelectMotionCard`) | **l'ID de la carte** |

> ⚠️ **`CardID` est un discriminant d'hôte, pas un indicateur d'activité.** Il répond à « quel
> emplacement porte l'état typé ? », pas à « le contenu est-il jouable ? » — ce à quoi répondent
> `Playable` et `Revealed`. En sous-phase `SELECTED`, une carte **est** l'hôte (elle est choisie, son
> emplacement actif est peuplé) même si rien n'y est encore jouable. Renvoyer `""` y ferait router
> `getTypeState` (§5.3) vers les champs plats de l'hôte **question** — l'hôte inverse.

> **Cohérence interne exigée** : `CardID` doit valoir `MEMOTION_ACTIVE.CARD_ID` (§5.2) à tout
> instant, et l'invariant de portée des actions (§9.2) doit s'appuyer sur **la même** expression
> `MEMOTION_SELECTED`. Ces trois mécanismes désignent la même chose ; les faire diverger est un
> défaut, jamais un choix d'implémentation.

> 📌 **Historique** — cette cellule disait « selon le cas » dans la première version du contrat. Go
> et JS ont chacun tranché différemment, tous deux verts de leur côté (risque R5 du plan, matérialisé
> et détecté par `test-writer`). L'ambiguïté est levée ici : plus aucune cellule de cette table ne
> laisse de choix à l'implémentation.

**Non sérialisé.** Le contexte est **recalculé de part et d'autre** à partir de `PHASE` et
`MEMOTION_SUBPHASE`, tous deux déjà présents dans `GameState`. Motif : le sérialiser coûterait de
la charge utile pour une information intégralement dérivable. Contrepartie assumée : deux
implémentations d'une même règle — **cette table est la spécification, et chaque côté porte un test
dont les cas sont nommés à l'identique** (voir §9).

Côté JS : un unique `utils/hostContext.js` exposant `resolveHostContext(gameState)`. Aucun
composant de type ne reçoit plus `phase` en prop : il reçoit `playable` / `revealed`.

> **Conséquence directe** : `AnimMemoryGrid`, qui révèle tout sur `phase === 'REVEALED'`, et
> `AnimQcmOptions`, qui reçoit `revealed`, deviennent montables dans les deux hôtes sans variante.
> C'est le point qui débloque #185 et #187. *(#186 — ARDOISE en carte — a été fermée « not
> planned » le 2026-08-24 ; le bénéfice pour `AnimMemoryGrid` reste entier.)*

---

## 5. État vivant par type — l'emplacement actif

### 5.1 Principe

Une seule carte MEMOTION est jouable à la fois. L'état vivant du type imbriqué n'est donc **pas**
une carte indexée par identifiant de carte, mais **un emplacement unique** décrivant la carte
active. Il est remis à zéro à chaque `MEMOTION_SELECT` et vidé au retour en `GRID`.

> **Décision de conception** : ce choix borne l'inflation de la charge utile `GAME` (déjà ~11 Ko en
> MEMOTION, voir `vplayer-payload-filter.md` §5) au coût **d'un seul** état de type, et non de N.
> Les *résultats* par carte, eux, restent dans les cartes existantes `MEMOTION_CARD_STATES` et
> `MEMOTION_CARD_TEAMS`, inchangées.

### 5.2 Champ `GameState`

```jsonc
"MEMOTION_ACTIVE": {
  "CARD_ID": "mc-3",          // "" hors SELECTED/QUESTION/REVEAL
  "TYPE": "QCM",              // "" hors emplacement actif ; "SPEEDY" pour une carte historique
  "STATE": {                  // état vivant du type — forme libre, propre au type
    "QCM_INVALIDATED": ["RED", "YELLOW"]
  }
}
```

**Jamais `omitempty`** — règle projet : toujours sérialisé, y compris vide
(`{"CARD_ID":"","TYPE":"","STATE":{}}`), pour éviter les réinitialisations manquées côté frontend.

**Non persisté** — rejoint `Motion*` dans les champs exclus de `state_persistence.go`.

### 5.3 Résolution de l'état par type — côté client

Les champs question-scopés existants (`QCM_INVALIDATED`, `ARDOISE_ANSWERS`,
`MEMORY_FLIPPED_CARDS`…) **restent inchangés** pour l'hôte question. Un seul accesseur partagé
tranche selon l'hôte :

```js
// utils/typeState.js
getTypeState(gameState, hostContext)
//  hostContext.CardID === ""  → les champs plats de gameState (hôte question)
//  hostContext.CardID !== ""  → gameState.MEMOTION_ACTIVE.STATE (hôte carte)
```

**Périmètre v7.1.0 (#187)** : l'accesseur expose désormais, en plus de `qcmInvalidated`, l'état
MEMORY (cartes retournées, paires trouvées, compteurs — §5.4). Le garde-fou existant reste
obligatoire : ne servir l'état carte que si `MEMOTION_ACTIVE.CARD_ID === hostContext.cardId`, pour
éviter la trame où `STATE` porte encore les données de la carte précédente.

`ARDOISE_ANSWERS` **n'y entre pas** et reste lu à son emplacement question-scopé : ARDOISE n'est pas
imbricable (§7, #186 fermée « not planned »).

> *(v11.2.2, #279, LOT-6)* Pour un **hôte carte**, `qcmInvalidated` est désormais **toujours vide** :
> le moteur n'alimente plus `MEMOTION_ACTIVE.STATE.QCM_INVALIDATED` (une carte QCM n'a pas d'indices,
> §7.1). L'accesseur est conservé tel quel (tolérant) ; l'hôte question est inchangé.

> **Duplication assumée et délibérée** : la même notion (ex. les réponses QCM invalidées) existe à
> deux emplacements selon l'hôte. L'alternative — faire lire au QCM classique un emplacement
> hôte-scopé — serait un changement **BREAKING** pour `/tv`, `/anim` et `/admin`, pour un bénéfice
> purement esthétique. La duplication est confinée à un seul accesseur, et c'est le prix explicite
> du « aucun changement BREAKING » de ce lot.

### 5.4 État vivant d'une carte MEMORY (v7.1.0, #187)

Une carte `TYPE=MEMORY` porte son état de grille dans `MEMOTION_ACTIVE.STATE`, **jamais** dans les
champs `MEMORY_*` question-scopés, qui restent réservés à l'hôte question :

```jsonc
"MEMOTION_ACTIVE": {
  "CARD_ID": "card_3",
  "TYPE": "MEMORY",
  "STATE": {
    "MEMORY_FLIPPED_CARDS": ["2-1"],
    "MEMORY_MATCHED_PAIRS": [1, 4],
    "MEMORY_ERRORS": 3
  }
}
```

**Ce que l'état de carte ne porte pas, et pourquoi** : `MEMORY_TEAM_PAIRS`, `MEMORY_TEAM_ERRORS`,
`MEMORY_PAIR_OWNERS`, `MEMORY_CURRENT_TEAM` et `MEMORY_PARTICIPATING_TEAMS` **n'ont pas de sens en
carte** — une carte MEMORY est jouée par **une seule équipe** (§6.3). Les omettre borne aussi la
charge utile (§5.1) : ces cinq champs croissent avec le nombre d'équipes.

**Cycle de vie** : acquis gratuitement — `MOTION_ACTIVE` est remis à zéro à chaque
`MEMOTION_SELECT` et vidé au retour en `GRID`. Aucun reset spécifique à écrire, à condition que
l'état ne vive nulle part ailleurs.

**Diffusion** : aucun de ces champs n'est confidentiel — la grille MEMORY est déjà publique et
affichée sur `/tv`. Aucune entrée à ajouter dans `AdminOnlyGameFields` ni
`VPlayerOnlyGameFields`.

> ⚠️ **Piège pour un futur type** : `serializeFiltered` (`internal/protocol/messages.go`) supprime
> les champs filtrés **à plat** sur le nœud `GAME` — il **ne descend pas** dans un objet imbriqué.
> Un type imbriqué qui porterait un champ **confidentiel** dans `MEMOTION_ACTIVE.STATE`
> échapperait donc au filtrage et rouvrirait la fuite traitée en #128. Sans objet pour MEMORY ;
> à traiter le jour où le cas se présente.

---

## 6. Barème de points

### 6.1 Autorité

Le barème appartient **toujours à l'hôte**, jamais au type imbriqué. Un type ne rend qu'un
**résultat**. C'est la décision utilisateur du 2026-08-21.

```go
type TypeOutcome struct {
    WinnerTeam string // "" = personne
    Units      int    // réalisé. 1 = gagné, 0 = perdu pour un type binaire
    UnitsTotal int    // réalisable au maximum. 0 pour un type binaire (v7.1.0, #187)
}
```

**`UnitsTotal` — pourquoi le type fournit le dénominateur (v7.1.0, #187).** Le mode
`STARS_PRORATA` (§6.2) répartit les points de la carte au prorata du réalisé. Pour diviser, l'hôte
a besoin du total réalisable. **Il ne doit jamais aller le chercher lui-même** : lire
`len(card.MEMORY_PAIRS)` dans le code de barème introduirait de la connaissance MEMORY **à
l'intérieur de l'hôte** — exactement la fuite que §10 interdit. C'est donc le **type** qui rend le
couple `Units / UnitsTotal`, et l'hôte ne sait rien des paires.

Le mécanisme reste ainsi générique : un futur type à N sous-unités (une carte RAFALE de N
questions, une carte Roue de N lettres) l'utilise sans une ligne supplémentaire dans l'hôte.

### 6.2 Règle de points d'une carte

```jsonc
"POINTS_RULE": { "MODE": "STARS" | "FIXED" | "PER_UNIT" | "STARS_PRORATA", "VALUE": 10 }
```

| `MODE` | Points attribués | `VALUE` | Usage |
|---|---|---|---|
| absent / `STARS` | Barème par étoiles : `MOTION_CONFIG.POINTS_<n>_STAR` si `> 0`, sinon `DIFFICULTY → 1/3/5` | ignorée | **Défaut** — comportement actuel, inchangé |
| `FIXED` | `VALUE` si `Units > 0`, sinon 0 | requise | Carte dont la valeur ne dépend pas de sa difficulté |
| `PER_UNIT` | `VALUE × Units` | requise | Valeur **absolue** par unité, indépendante du barème étoiles |
| **`STARS_PRORATA`** *(v7.1.0, #187)* | **`points_étoiles × Units / UnitsTotal`** | **ignorée — aucune à saisir** | **Défaut d'une carte MEMORY.** Répartit les points de la carte au prorata du réalisé |

`Units` vaut 1 par défaut pour tout type binaire (gagné/perdu). Un type à progression rapporte son
propre décompte, **et son total** (`UnitsTotal`, §6.1).

#### `STARS_PRORATA` — pourquoi ce mode plutôt que `PER_UNIT`

`PER_UNIT` exige une `VALUE` **statique, saisie dans l'éditeur**. Or la valeur par unité voulue
dépend de deux grandeurs qu'on ne peut pas figer : le barème d'étoiles de la carte (lui-même
dynamique via `MOTION_CONFIG.POINTS_<n>_STAR`) et le nombre d'unités de la carte. Une `VALUE`
statique **périmerait silencieusement** dès qu'on ajoute une paire, change la difficulté de la
carte, ou modifie `MOTION_CONFIG` globalement.

`STARS_PRORATA` n'introduit donc **aucun réglage de points indépendant** : la carte vaut ses
étoiles, comme toute autre carte de la grille, et le type ne fait qu'en distribuer une fraction.

#### 🔴 Ordre des opérations — normatif, pas une préférence d'implémentation

> **La multiplication précède la division. Il est interdit de précalculer une « valeur par unité ».**

```
points = (points_étoiles × Units) / UnitsTotal      // division entière, en DERNIER
```

Précalculer `points_étoiles / UnitsTotal` en arithmétique entière donne **0** dès que le total
d'unités dépasse le nombre de points, et **la carte vaut alors 0 quoi qu'il arrive** :

| Carte 5 points, 8 paires | par-unité d'abord (**faux**) | multiplication d'abord (**correct**) |
|---|---|---|
| 4 paires trouvées | 0 | **2** |
| 8 paires trouvées (complète) | 0 | **5** |

**Conséquence garantie par cet ordre** : `(points × UnitsTotal) / UnitsTotal = points`
**exactement**. Une grille entièrement réalisée rapporte **toujours** la valeur nominale de la
carte, sans perte d'arrondi cumulée et sans rattrapage à prévoir sur la dernière unité.

**Non-uniformité assumée** : les unités n'ont pas toutes la même valeur marginale (5 pts / 8 paires :
la 4ᵉ paire ne rapporte rien, la 5ᵉ rapporte 1). C'est inhérent à l'arrondi entier. **À documenter,
pas à corriger** — seul le total exact importe.

**Gardes obligatoires** :
- `UnitsTotal <= 0` → **0 point** (carte sans unité, ou contenu incomplet en cours d'édition) ;
- `Units` est borné à `UnitsTotal` par le type, jamais par l'hôte.

**Parité Go/JS** : le front affiche le gain prévisionnel, donc la **même** formule entière y est
écrite (`Math.floor(points * units / unitsTotal)`). C'est une cellule dérivable des deux côtés
(classe de risque R5) : **cas de test nommés à l'identique des deux côtés**, avec
**`5 points / 8 paires`** comme cas nommé obligatoire — il attrape à lui seul les deux erreurs
d'ordre d'opérations.

#### Applicabilité par type et validation à l'enregistrement (v11.2.2, #190) — décision utilisateur du 2026-10-13

L'éditeur de carte expose `POINTS_RULE` (contrôle « Points », face RECTO, replié sur le défaut). Les modes
proposés dépendent du **type effectif** de la carte, et le serveur **refuse** à l'enregistrement
(`POST /questions`, HTTP 400, requête entière rejetée comme pour `CARD_TYPE_CONTENT_MISMATCH`) ce que
l'éditeur ne propose pas :

| Type effectif | Modes acceptés | Défaut (⇒ `POINTS_RULE` **absent**) |
|---|---|---|
| Binaire (`Units` ∈ {0,1}, `UnitsTotal` = 0) : `SPEEDY`, `QCM` | `STARS`, `FIXED` | `STARS` |
| Progression (`UnitsTotal` > 0) : `MEMORY`, `RAFALE` | `STARS_PRORATA`, `STARS`, `FIXED`, `PER_UNIT` | `STARS_PRORATA` (défaut du type, §7) |

- `POINTS_RULE_INVALID_MODE` : `MODE` hors des quatre valeurs du contrat.
- `POINTS_RULE_MODE_NOT_APPLICABLE` : `STARS_PRORATA` ou `PER_UNIT` sur un type binaire (`STARS_PRORATA` y vaudrait toujours 0 — garde `UnitsTotal <= 0` ; `PER_UNIT` y est indiscernable de `FIXED`).
- `POINTS_RULE_VALUE_REQUIRED` : `FIXED` ou `PER_UNIT` sans `VALUE` entier compris entre 1 et 999. `VALUE` est ignorée (et peut être omise) pour `STARS` / `STARS_PRORATA`.
- **Défaut explicite = champ absent.** Choisir le mode par défaut dans l'éditeur **n'écrit jamais** `POINTS_RULE` sur la carte : la règle suit alors le type si celui-ci change (résolution par le registre à la lecture, §7). Une règle explicite est un champ **de carte** (§3.1) : elle survit à un changement de type ; si elle devient inapplicable, l'éditeur la remet au défaut avant l'envoi (le serveur la refuserait).
- Les cartes **déjà enregistrées** ne sont jamais refusées à la lecture ni au jeu : la validation ne porte que sur l'enregistrement.
- **Parité d'affichage** — *périmètre précisé par décision utilisateur du 2026-10-15* : toutes les surfaces **qui affichent déjà un montant** — l'aide « → N pts » de l'éditeur, le zoom de carte anim (`AnimMotionCard`, SELECTED), le bandeau de contexte `/anim` (SELECTED), le gain prévisionnel du bouton de crédit anim (`AnimConductPanel`, REVEAL) et le panneau admin de `GamePage` — utilisent une seule fonction JS miroir de `motionCardPointsForOutcome` (`FIXED` → `VALUE`, `PER_UNIT` → `VALUE × Units`, `STARS` → étoiles, `STARS_PRORATA` → formule ci-dessus) — cas de test nommés à l'identique des deux côtés (classe R5). Les **grilles** anim (`AnimMotionGrid`) et TV (`PlayerDisplay`) n'affichent **que les ★** de la carte, sans montant : elles restent inchangées et **hors périmètre** de cette parité (la TV est statique ; aucune densification).

### 6.3 Barème d'une carte MEMORY (v7.1.0, #187) — décisions utilisateur du 2026-08-24

| Point | Décision |
|---|---|
| **Nombre d'équipes** | **Une seule** — l'équipe MEMOTION courante. `MEMORY_MODE` (`SOLO`/`CHACUN_SON_TOUR`/`TANT_QUE_JE_GAGNE`) est **ignoré en carte**, et la rotation d'équipe MEMORY (`rotateToNextTeam`) **n'est jamais déclenchée** : la rotation appartient à MEMOTION. |
| **Barème par défaut** | **`STARS_PRORATA`** — *« on compte les points en fonction du nombre de paires trouvées dans le temps imparti »*. Une carte MEMORY est créée avec `POINTS_RULE = {"MODE": "STARS_PRORATA"}`, **sans `VALUE`**. *Précision v11.2.2 (#190) : depuis #187 cycle 5 ce défaut est résolu par le registre (`DefaultPointsRule`, §7) — la carte créée par l'éditeur ne porte **aucun** `POINTS_RULE` ; seul un choix non défaut est écrit (§6.2). |
| **`Units` / `UnitsTotal`** | `Units` = paires trouvées sur la carte ; `UnitsTotal` = nombre de paires de la carte. |
| **Autorité** | 🔴 **Le serveur dérive `Units` et `UnitsTotal` de son propre état et ignore tout `UNITS` reçu du client** pour une carte MEMORY (voir §9.3). |
| **Tout-ou-rien** | Reste possible en surcharge explicite (`STARS` ou `FIXED`) : le type ne rend alors `Units = 1` que si toutes les paires sont trouvées. |

**Pourquoi une seule équipe.** `TypeOutcome` est **mono-gagnant**, alors que MEMORY est nativement
multi-équipes (`MEMORY_TEAM_PAIRS`, `MEMORY_PAIR_OWNERS`) et porte **sa propre rotation** — laquelle
entrerait en collision avec celle de MEMOTION (`MOTION_MODE`, `MotionCurrentTeam`). Une grille
multi-équipes dans une carte serait donc **inexprimable sans modifier le cœur**, ce que §10
interdit. C'est aussi cohérent avec le motif de fermeture de #186 : une carte MEMOTION n'active
qu'une équipe à la fois.

**`MEMORY_CONFIG` en contexte carte** : ses trois réglages de points — `POINTS_PER_PAIR`,
`ERROR_PENALTY`, `COMPLETION_BONUS` — sont **sans aucune autorité** (§6.1) et doivent être **masqués
ou visiblement neutralisés** dans l'éditeur de carte, sinon l'utilisateur réglera des valeurs sans
effet. Le moteur ne doit **jamais** les lire au moment de créditer. *(En hôte question, ils sont
inchangés.)* Les réglages **non liés aux points** (`FLIP_DELAY`, `MEMORIZE_TIME`,
`SHOW_DURING_MEMORIZE`, `REVEAL_DELAY`, `USE_TIMER`) restent actifs.

---

## 7. Registre des types

Source unique côté Go — `internal/game/question_types.go` :

```go
type TypeDescriptor struct {
    Type                 QuestionType
    OwnedFields          []string // champs de TypedContent propres à ce type — §3.1.
                                  // Sert au verrou de type, a la coherence serveur
                                  // et au montage du sous-editeur.
    MediaSlots           []string // §8
    NestableInMotionCard bool
    HasPlayerInput       bool     // documente le besoin d'élargissement de liste blanche
}
```

| Type | `MediaSlots` (hôte carte) | `NestableInMotionCard` | `HasPlayerInput` |
|---|---|---|---|
| `SPEEDY` | `recto`, `question`, `answer` | ✅ | ❌ |
| `QCM` | `recto`, `question` | ✅ **(#185)** | ❌ — voir §7.1 |
| `ARDOISE` | `recto`, `question` | ❌ — **abandonné**, voir §7.2 | ✅ |
| `MEMORY` | `recto` + N paires | ✅ **(#187, v7.1.0)** | ✅ — voir §7.3 |
| `MEMOTION` | — | ❌ **jamais** (profondeur 1) | ❌ |
| `RAFALE` | — (texte seul, `contracts/rafale.md` §2.4/D3, exemption déclarée §7.6) | ✅ **(#217, v9.0.0)** — voir §7.6 | ❌ — jugé par admin/anim |
| `ENTRACTE` | — | ❌ — décision utilisateur, voir §7.4 | ❌ — aucune interaction |
| `ROUE` **(#144/#145, v12.0.0)** | — (texte seul, `contracts/roue.md` §3) | ❌ — hors périmètre v12.0 | ❌ — arrêt de la roue par l'action `BUTTON` existante ; lettres et réponse jugées par l'admin |
| `PICTO` **(#191, v13.0.0, LOT-1)** | — (texte seul, `contracts/picto.md` §4 ; `OwnedFields` = `PICTO_WORDS`) | ❌ — une manche demande un dessinateur et un relais | ✅ — `PICTO_STROKES` (VJoueur dessinateur) |
| `INTRUS` **(#332, v14.0.0)** | — (`MediaSlots = nil` : image facultative **par proposition**, en nombre variable, comme les paires MEMORY — `contracts/intrus.md` §3.3) | ❌ — une grille de propositions dans une carte de grille n'a pas de sens (profondeur) | ✅ — `INTRUS_SELECT` (VJoueur de l'équipe qui a la main) |

Un registre **en dur et exhaustif**. Pas de DSL, pas d'architecture à plugins — décision explicite
de #184 (hors portée : « toute abstraction spéculative pour des types qui n'existent pas encore »).

### 7.1 Carte QCM : affichage et désignation, sans entrée joueur

Une carte MEMOTION de type `QCM` **n'ouvre aucune action entrante nouvelle**. Les quatre réponses
sont **affichées** (`/tv` et `/anim`) et l'animateur **désigne** l'équipe gagnante par le
`MEMOTION_DONE` existant — exactement comme une carte SPEEDY aujourd'hui.

#### Une carte QCM n'a pas d'indices *(v11.2.2, #279, LOT-6 — décision utilisateur du 2026-10-15)*

Principe retenu : **pas d'indice sans effet sur les points**. Le barème d'une carte (`POINTS_RULE`,
§6.2) ne tient pas compte des indices, et l'option « prise en compte au crédit » a été écartée ; les
indices sont donc **retirés des cartes** (ils restent inchangés pour une **question hôte** QCM).

- **Éditeur** : le bloc « indices progressifs » (activation, seuils, pénalités) n'est plus proposé
  pour une carte ; une carte enregistrée avant #279 avec des indices se charge **sans** indices, avec
  une ligne d'information, et se ré-enregistre proprement.
- **Enregistrement (`POST /questions`)** : sur une carte de type effectif `QCM`, `QCM_HINTS_ENABLED`,
  `QCM_HINT_THRESHOLD_1/2` et `QCM_PENALTY_1/2` sont **ignorés et retirés** de la carte, quelle que
  soit leur valeur — **aucune erreur, aucun code de refus** (option « ignorer silencieusement »,
  non BREAKING). Sur une carte d'un autre type, un champ d'indices non nul reste un
  `CARD_TYPE_CONTENT_MISMATCH` (§3.2), comme avant.
- **Moteur** : pendant une carte, aucun `QCM_HINT` n'est déclenché ni diffusé et
  `MEMOTION_ACTIVE.STATE` d'une carte QCM reste `{}`, **y compris pour une carte stockée qui
  porterait encore ces champs** (lecture et jeu jamais refusés). Le mécanisme d'indices de l'hôte
  question (`QcmInvalidated`, `HINTS_AT_BUZZ`, commutateur « Tenir compte des indices » #254) est
  strictement inchangé.
- **Verrou de type** (§3.2) : les champs d'indices n'interviennent plus dans le verrou d'une carte.

> ⚠️ Il n'y a **ni buzz, ni `VPLAYER_QCM_ANSWER`, ni modification de la liste blanche entrante**
> pour #185. `engine.go` ignore les buzz en MEMOTION et cela reste vrai. C'est ce qui fait de QCM
> le premier type imbriqué le moins coûteux (aucune frontière franchie), et c'est le périmètre
> exact validé au GATE. L'entrée joueur en carte est le sujet de #187, milestone v7.1.0.

### 7.2 ARDOISE n'est pas imbricable — abandon, pas report (2026-08-24)

`NestableInMotionCard` reste **`false`** pour `ARDOISE`, **sans échéance**. #186 est fermée
« not planned » avant tout début de développement.

**Motif** : la seule différenciation d'ARDOISE par rapport à SPEEDY est la saisie **multi-équipe
simultanée et secrète**. Une carte MEMOTION n'active **qu'une seule équipe** à la fois — ce
différenciateur disparaît donc entièrement une fois ARDOISE nichée dans une carte. Il ne resterait
qu'un canal de saisie différent (clavier au lieu de l'oral), sans gain de jeu, pour un coût élevé.

Toute mention antérieure d'« ARDOISE-en-carte, v7.1.0 » dans ce contrat ou dans le code est
**caduque**. Si une variante avec un vrai gain de jeu émerge plus tard (par exemple une réponse
multi-équipe simultanée sur une carte MEMOTION), elle repartira d'une issue neuve.

### 7.3 Carte MEMORY : entrée joueur en carte (v7.1.0, #187)

`MEMORY` est le **premier** type imbriqué à accepter un geste de joueur sur une carte MEMOTION
active — le joueur retourne des cartes.

> ⚠️ **Aucune nouvelle entrée de liste blanche n'est requise.** `FLIP_MEMORY_CARD` est **déjà**
> autorisée pour `tv`, `vplayer` et `anim`. Ce qui est nouveau, c'est la **portée** (`MOTION_CARD_ID`,
> §9) et la **vérification du tour** (`contracts/websocket-actions.md`, fiche `FLIP_MEMORY_CARD`) —
> pas le droit d'émettre.

### 7.4 `ENTRACTE` n'est pas imbricable — décision utilisateur (#214, 2026-09-04)

`NestableInMotionCard` reste **`false`** pour `ENTRACTE`. Une pause programmée est une entrée du
déroulé au même niveau qu'une question — elle n'a pas de sens comme face d'une carte MEMOTION (un
« mini-entracte » à l'intérieur d'une grille de jeu n'a été demandé par personne, et casserait la
règle « la pause engage toute la salle », `contracts/websocket-actions.md` §`ENTRACTE_SET`).

Détail complet du type (déclencheur, configuration par occurrence, restauration à la sortie) :
`contracts/game-state.md` §"Second déclencheur — entracte programmée (#214)".

### 7.5 `RAFALE` devient nestable — réouverture assumée, mode SOLO forcé (#217, v9.0.0)

Réouverture assumée : `RAFALE` était `NestableInMotionCard: false` (« pas de notion de carte
unique », table ci-dessus) — devient `true`. Ce n'est **pas** un changement de nature de la manche
classique (`contracts/rafale.md` §1-§13, inchangés) : une carte RAFALE est une **mini-manche**
distincte, en **mode SOLO forcé** (217-Q3, même motif que le refus d'ARDOISE §7.2 — une carte
n'active qu'une équipe — mais SOLO lève ici le blocage plutôt que de fermer l'issue).

`DefaultPointsRule: STARS_PRORATA` (§6.2), même barème que MEMORY (217-Q4) — `Units`/`UnitsTotal`
dérivés serveur exactement comme §9.3 l'exige pour MEMORY, jamais du `UNITS` client.

Détail complet (état vivant, bornes durée+nombre de questions, cycle FLIP→VALIDATE/INVALIDATE→DONE,
réservoir partagé, modifications d'hôte déclarées) : `contracts/rafale.md` §14 "RAFALE en carte
MEMOTION" — référence unique pour ce type, comme pour la manche classique (`contracts/rafale.md`
en-tête).

### 7.6 `RAFALE` — exemption `MediaSlots` (#217)

`RAFALE` est le **second** type nestable sans `MediaSlots` (`MEMOTION` est le premier, mais n'est
jamais nestable — un cas différent). Texte seul par conception, comme la manche classique
(`contracts/rafale.md` §2.4/D3) — aucun emplacement média n'a de sens pour un énoncé tiré du
réservoir. L'invariant « tout type nestable déclare ≥1 `MediaSlot` »
(`question_types_test.go:TestQuestionTypeRegistry_NestableTypesDeclareMediaSlots`) gagne une
**exemption nommée et testée** plutôt qu'un affaiblissement silencieux — décision retenue au
cadrage (217-Q6, non bloquante) : assouplir l'invariant plutôt que doter RAFALE d'un slot
d'illustration sans usage.

---

## 8. Pipeline média piloté par emplacements

Aujourd'hui, `handleUploadQuestion` code en dur trois emplacements par carte :
`motion_card_<cardID>_recto`, `_question`, `_answer` → écrits dans `RECTO_IMAGE`,
`QUESTION_IMAGE`, `ANSWER_IMAGE`.

Nouvelle règle : le nom du champ de formulaire reste `motion_card_<cardID>_<slot>`, mais **la liste
des `<slot>` est fournie par le descripteur du type de la carte** (§7), au lieu d'être écrite en
dur.

**Rétrocompatibilité totale** : `SPEEDY` déclare exactement `recto`, `question`, `answer` — les
charges utiles d'éditeur existantes restent valides sans changement, octet pour octet.

---

## 9. Portée des actions et invariant de scope

### 9.1 Champ de portée partagé

```go
type CardScope struct {
    MotionCardID string `json:"MOTION_CARD_ID,omitempty"`
}
```

Embarqué dans les charges utiles des actions par type. **Aucune action existante ne devient
obligatoirement porteuse de ce champ** — il est optionnel et son absence conserve le comportement
actuel.

### 9.2 Invariant, vérifié côté serveur

| Situation | `MOTION_CARD_ID` | Verdict |
|---|---|---|
| Aucune manche MEMOTION en cours (`MEMOTION_SUBPHASE == ""`) | absent | ✅ accepté |
| Aucune manche MEMOTION en cours | présent | ❌ refusé — `CARD_SCOPE_UNEXPECTED` |
| Manche MEMOTION, emplacement actif | `== MEMOTION_SELECTED` | ✅ accepté |
| Manche MEMOTION, emplacement actif | absent ou `!= MEMOTION_SELECTED` | ❌ refusé — `CARD_SCOPE_MISMATCH` |

C'est une **frontière d'autorisation** : elle empêche une action typée de s'appliquer à une carte
qui n'est pas celle en jeu. Refus silencieux interdit — l'erreur est renvoyée comme les
`MotionError` existants.

> Pour v7.0.0 (#185, QCM sans entrée joueur), aucune action typée n'est effectivement portée par une
> carte : l'invariant est **posé et testé**, mais son premier consommateur réel est **#187**
> (`FLIP_MEMORY_CARD`, v7.1.0). Il est livré dès v7.0.0 parce qu'il fait partie du contrat que les
> types imbriqués doivent pouvoir supposer acquis — et parce que le poser après coup obligerait à
> rouvrir le cœur, ce que le test d'agnosticité de #184 interdit.
>
> **#217 (v9.0.0, deuxième consommateur)** : `RAFALE_VALIDATE`/`RAFALE_INVALIDATE` gagnent
> `CardScope` (`MOTION_CARD_ID` optionnel) — même mécanisme, même invariant `ValidateCardScope`,
> vérifié par `cmd/server/main.go` avant de router vers le sous-cycle de carte plutôt que la manche
> classique. Détail : `contracts/rafale.md` §14.5/§14.6.

#### ⚠️ Dérogation à « refus silencieux interdit » — vérification du tour (v7.1.0, #187)

La règle ci-dessus vaut pour la **portée de carte**. Elle **ne s'applique pas** à la vérification
d'appartenance à l'équipe active introduite en #187 sur `FLIP_MEMORY_CARD`. Deux vérifications
coexistent donc sur la même action, avec **deux comportements d'échec opposés** — c'est délibéré :

| Vérification | Échec | Statut |
|---|---|---|
| **Portée de carte** — `MOTION_CARD_ID` ≠ carte active (`ValidateCardScope`) | **Refus explicite** (`CARD_SCOPE_MISMATCH` / `CARD_SCOPE_UNEXPECTED`) | Règle générale, inchangée |
| **Tour de l'équipe** — émetteur `vplayer` hors de l'équipe active | **Ignore silencieux** : aucune mutation, **aucun broadcast**, aucun message d'erreur | **Dérogation assumée** — décision utilisateur du 2026-08-24 |

**Motif de la dérogation** : dans l'usage normal, un tap hors tour est un geste de curiosité ou de
réflexe, pas une tentative malveillante. Y répondre par une erreur polluerait l'interface sans rien
protéger — la grille MEMORY est **publique** (elle est déjà affichée sur `/tv`) et le serveur reste
**seule autorité** sur l'effet du geste.

> 🚫 **Ne pas « corriger » cet ignore en refus explicite en revue.** C'est une dérogation
> documentée, pas un oubli. Le détail complet (client-types concernés, absence de broadcast,
> journalisation) est dans `contracts/websocket-actions.md`, fiche `FLIP_MEMORY_CARD`.

### 9.3 `MEMOTION_DONE` — champ `UNITS`

```jsonc
{ "ACTION": "MEMOTION_DONE", "MSG": { "CARD_ID": "mc-1", "WINNER_TEAM": "team_A", "UNITS": 1 } }
```

`UNITS` est **optionnel**, défaut `1`. Absent ⇒ comportement actuel strictement identique.
Consommé par `POINTS_RULE.MODE == "PER_UNIT"` (§6.2).

#### 🔴 `UNITS` reçu du client est ignoré pour une carte MEMORY (v7.1.0, #187)

> **Pour une carte `TYPE=MEMORY`, le serveur dérive `Units` ET `UnitsTotal` de son propre état
> (paires trouvées et nombre de paires de la carte active) et ignore tout `UNITS` reçu.**

Tant que `UNITS` valait toujours `1`, sa provenance était sans conséquence. Avec `STARS_PRORATA`
(§6.2), **`Units` *est* le score** : laisser le navigateur de l'animateur l'annoncer reviendrait à
reproduire, dans le mécanisme neuf, la dette que le milestone `Scoring Avancé MEMORY` (#12) doit
précisément résorber — le score MEMORY y est aujourd'hui calculé côté JS puis envoyé au serveur
déjà chiffré.

C'est aussi la fermeture par conception d'une **cellule dérivable des deux côtés** (classe de
risque R5, matérialisée deux fois pendant #184) : une seule autorité, le serveur, donc aucune
divergence Go/JS possible.

`UNITS` reste utilisé tel quel pour **tous les autres types** — comportement inchangé.

---

## 10. Test d'agnosticité — critère de recette du cœur

> Ajouter un type à une carte doit toucher **uniquement** : son entrée de registre (§7), ses propres
> composants et handlers, et ses propres lignes de liste blanche. **Zéro ligne à l'intérieur de
> l'hôte MEMOTION.**

Vérification outillée, à livrer avec #184 :

1. **Test d'exhaustivité** — énumère les types du registre et vérifie que chacun possède : un
   descripteur, une liste d'emplacements média, une entrée dans `questionTypeMeta.js`, et une
   décision de liste blanche explicite. Un type ajouté sans l'une de ces entrées **casse la
   compilation ou un test**, au lieu de retomber silencieusement sur `SPEEDY`.
2. **Test de dérivation d'hôte** — les cas de la table §4 sont nommés à l'identique côté Go et
   côté JS.
3. **Test de non-régression des fixtures** — les 85 `question.json` se relisent et se réécrivent
   octet pour octet (§2).
4. **Test de charge utile** — la taille du nœud `GAME` d'une manche MEMOTION reste dans une borne
   explicite par rapport à la référence v6.5.2.

#187 doit **rapporter dans son DONE** toute ligne d'hôte qu'elle a dû modifier, et pourquoi. C'est
la boucle « de plus en plus agnostique » demandée, rendue observable.

### 10.1 🔴 Le test de charge utile doit porter sur l'état réel (v7.1.0, #187)

`Test184_GamePayload_MotionActiveAbsoluteBound` borne `MEMOTION_ACTIVE` à 200 octets — mais il
mesure un `MotionActive` **construit à la main avec un contenu QCM**, jamais l'état produit par le
moteur. Un état MEMORY en carte (§5.4) dépasse cette borne **sans faire échouer le test**, qui ne
l'évalue jamais : **le garde-fou cesserait silencieusement de garder.**

**Exigence** : la borne doit être évaluée sur l'état **réellement produit par le moteur** pour
**chaque** type imbriquable, avec une **borne déclarée par type** plutôt qu'un nombre unique — une
grille MEMORY coûte légitimement plus qu'une liste de réponses QCM invalidées, et écraser la borne
commune jusqu'à l'englober la viderait de son sens.

### 10.2 Modification d'hôte déclarée par #187

`STARS_PRORATA` (§6.2) impose d'étendre la signature de `motionCardPointsForOutcome(card, units)`
en `(card, units, unitsTotal)` et d'y ajouter un `case`. **C'est du code d'hôte**, et le
commentaire actuel de cette fonction annonce l'inverse (« the one place #187 needs to reach — via
`PER_UNIT` — without touching anything else in this file »).

**Écart assumé et déclaré ici** : #184 avait anticipé `PER_UNIT`, pas un prorata **du total de la
carte**. Le changement reste petit et contenu (une signature, un `case`, un champ de `TypeOutcome`)
et **n'introduit aucune logique MEMORY dans l'hôte** — il enrichit le *vocabulaire de barème* de
l'hôte, qui lui appartient de plein droit (§6.1). Le commentaire de la fonction doit être mis à
jour en conséquence.

---

## 11. Bilan de compatibilité

**Aucun changement BREAKING dans ce lot.**

| Élément | Nature | Justification |
|---|---|---|
| `MotionCard.TYPE` | **NEW**, optionnel | absent ⇒ `SPEEDY` ⇒ comportement actuel |
| `TypedContent` embarqué | **CHANGED**, interne Go | JSON strictement inchangé — garanti par test de round-trip |
| `MotionCard.POINTS_RULE` | **NEW**, optionnel | absent ⇒ barème par étoiles actuel |
| `GameState.MEMOTION_ACTIVE` | **NEW**, jamais `omitempty` | champ ajouté ; aucun client existant ne le lit |
| `MEMOTION_DONE.UNITS` | **NEW**, optionnel | absent ⇒ 1 ⇒ comportement actuel |
| `MOTION_CARD_ID` (`CardScope`) | **NEW**, optionnel | absent hors manche MEMOTION ⇒ comportement actuel |
| Emplacements média par descripteur | **CHANGED**, interne | `SPEEDY` déclare les 3 noms actuels ⇒ charges utiles d'éditeur inchangées |
| Champs question-scopés (`QCM_INVALIDATED`…) | **inchangés** | volontairement non migrés — voir §5.3 |
| Liste blanche entrante | **inchangée** | aucun élargissement en v7.0.0 — voir §7.1 |
| Verrouillage du type sur contenu propre au type | **NEW**, comportement | UI : sélecteur désactivé dès qu'un `OwnedField` s'écarte de sa valeur de création (§3.2). Thème, difficulté, énoncé et barème ne verrouillent jamais. Serveur : **HTTP 400** `CARD_TYPE_CONTENT_MISMATCH` sur charge utile incohérente. Les 9 questions MEMOTION existantes s'ouvrent verrouillées sur `SPEEDY` — sans effet, leur type est déjà le bon |

### 11.1 Ajouts v7.1.0 (#187) — toujours aucun changement BREAKING

| Élément | Nature | Justification |
|---|---|---|
| `MEMORY` imbricable (`NestableInMotionCard`) | **NEW**, additif | aucune carte existante n'est `TYPE=MEMORY` |
| `POINTS_RULE.MODE = "STARS_PRORATA"` | **NEW**, optionnel | nouveau mode ; les trois modes existants sont inchangés |
| `TypeOutcome.UnitsTotal` | **NEW**, interne Go | `0` pour tout type binaire ⇒ modes existants inchangés |
| `motionCardPointsForOutcome(card, units, unitsTotal)` | **CHANGED**, interne Go | signature étendue — modification d'hôte déclarée, §10.2 |
| `MEMOTION_ACTIVE.STATE` pour `TYPE=MEMORY` | **NEW**, additif | `STATE` est déjà de forme libre (§5.2) |
| `FLIP_MEMORY_CARD.MOTION_CARD_ID` | **NEW**, optionnel | absent hors manche MEMOTION ⇒ comportement actuel |
| Vérification du tour sur `FLIP_MEMORY_CARD` | **CHANGED**, comportement | **Correction d'un défaut préexistant** : le serveur ne vérifiait rien, seul le client masquait le geste. Le geste devient possible pour tous côté client, mais **sans effet** hors tour côté serveur. Aucun client légitime n'y perd une capacité — `tv` et `anim` ne sont pas concernés (§ fiche `FLIP_MEMORY_CARD`) |
| `ARDOISE` imbricable | **abandonné** | #186 fermée « not planned » — §7.2 |

### 11.2 Ajouts v9.0.0 (#217) — toujours aucun changement BREAKING

| Élément | Nature | Justification |
|---|---|---|
| `RAFALE` imbricable (`NestableInMotionCard`) | **NEW**, additif | aucune carte existante n'est `TYPE=RAFALE` (le type n'existait pas encore comme type de carte) |
| Exemption `MediaSlots` pour `RAFALE` | **NEW**, carve-out testé | `TestQuestionTypeRegistry_NestableTypesDeclareMediaSlots` — deuxième exception nommée, voir §7.6 |
| `TypedContent.RAFALE_ROUND_TIME` | **NEW**, optionnel | durée propre d'une carte — sans effet pour une manche classique (`contracts/rafale.md` §14.2) |
| `MEMOTION_ACTIVE.STATE` pour `TYPE=RAFALE` | **NEW**, additif | `STATE` est déjà de forme libre (§5.2) |
| `RAFALE_VALIDATE`/`RAFALE_INVALIDATE.MOTION_CARD_ID` | **NEW**, optionnel | absent ⇒ manche classique, comportement actuel inchangé |
| `RafaleAnswerPayload.MOTION_CARD_ID` | **NEW**, optionnel | absent ⇒ manche classique, comportement actuel inchangé |
| `newRafaleDrawStateUnsafe`/`rafaleMaxQuestionsUnsafe` | **CHANGED**, interne Go | signatures généralisées (`*Question` → valeurs déjà résolues) — modification déclarée, `contracts/rafale.md` §14.7, même discipline que §10.2 |
| `motionCardPointsForOutcome`/`DoneMotionCard` | **CHANGED**, interne Go | second `case` RAFALE à côté du `case` MEMORY existant — modification d'hôte déclarée, §10.2/§14.7 |
| `POINTS_RULE.MODE = "STARS_PRORATA"` pour `RAFALE` | **NEW**, réutilise un mode existant | introduit par #187 (§11.1), aucune extension du mode lui-même |
| Génération IA | **inchangé** | `RAFALE` reste hors `GENERABLE_TYPES`/`generableQuestionTypes` — décision du 2026-08-28 non rouverte |

### 11.3 Ajouts v11.2.2 (#190) — toujours aucun changement BREAKING

| Élément | Nature | Justification |
|---|---|---|
| Validation de `POINTS_RULE` à l'enregistrement (3 refus HTTP 400) | **CHANGED**, additif | une carte stockée reste lue et jouée telle quelle ; seul un enregistrement invalide est refusé — aucune carte produite par l'éditeur avant #190 ne portait `POINTS_RULE` |
| Applicabilité des modes par type (binaire / progression) | **CHANGED**, précision | restreint ce que l'éditeur propose ; aucun mode ni champ nouveau |
| « Défaut explicite = champ absent » | **CHANGED**, précision de §6.3 | aligne le contrat sur la résolution par registre de #187 cycle 5 |

### 11.4 Ajouts v11.2.2 (#279, LOT-6) — toujours aucun changement BREAKING

| Élément | Nature | Justification |
|---|---|---|
| Champs d'indices ignorés et retirés d'une carte QCM à l'enregistrement (§7.1) | **CHANGED**, non BREAKING | aucune requête acceptée aujourd'hui ne devient refusée ; aucune donnée persistée sans effet ; l'éditeur ne produit plus ces champs pour une carte |
| Plus aucun `QCM_HINT` ni `MEMOTION_ACTIVE.STATE.QCM_INVALIDATED` pendant une carte (§5.3, §7.1) | **CHANGED**, comportement | une carte stockée avec indices est lue et jouée sans erreur, simplement sans indice ; accesseur client conservé (liste vide) |
| Champs d'indices retirés du verrou de type d'une carte (§3.2) | **CHANGED**, précision | sans objet en carte ; `QCM_ANSWERS` / `QCM_CORRECT` verrouillent toujours |

### 11.5 Ajouts v11.6.0 (#235, LOT-2) — toujours aucun changement BREAKING

| Élément | Changement | Preuve |
|---|---|---|
| `MotionCard.SOUND`, `SOUND_TIMER_DELAYED`, `SOUND_LOOP` | **NEW**, `omitempty`, champs communs de carte (§3.1) | fixtures `models_roundtrip_test.go` octet pour octet sans ces clés |
| Upload `motion_card_<cardID>_sound[_cleared|_timer_delayed|_loop]` | **NEW** (`http-endpoints.md` §POST /questions v11.6.0) — pipeline §8 : le slot `sound` **n'est pas** un `MediaSlot` (`*_IMAGE`) ; traité comme `SOUND` hôte, hors `TypeDescriptor.MediaSlots` | `TestQuestionTypeRegistry_NestableTypesDeclareMediaSlots` inchangé |
| Préservation par `ID` de carte à la ré-édition | **NEW**, serveur (`handleUploadQuestion`) | test « édition du titre hôte ⇒ sons de cartes intacts » |
| Lecture au retournement, différé sur le chrono de carte, voix unique D9 | **NEW** (`sound.md` §14.4) | `question_sound_235_test.go` |

