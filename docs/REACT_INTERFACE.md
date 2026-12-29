# Interface React - BuzzControl

Ce document décrit l'interface web React de BuzzControl.

## Structure des Pages

**Architecture des routes :**
- Route `/` : Page d'inscription VJoueurs (EnrollPage)
- Route `/player` : Interface de jeu VJoueur (VPlayerPage)
- Route `/tv` : Affichage TV plein écran (PlayerDisplay)
- Routes `/admin/*` : Pages d'administration
- Route `/anim` : Interface animateur dédiée (AnimPage, tablette)

| Route | Page | Description |
|-------|------|-------------|
| `/` | EnrollPage | Page d'inscription VJoueurs |
| `/player` | VPlayerPage | Interface de jeu VJoueur (smartphone) |
| `/tv` | PlayerDisplay | Affichage TV (plein écran, statique) |
| `/admin` | GamePage | Interface admin principale (Jeu) |
| `/admin/scoreboard` | ScoresPage | Tableau des scores |
| `/admin/teams` | TeamsPage | Gestion des joueurs et équipes |
| `/admin/quiz` | QuestionsPage | Gestion des questions |
| `/admin/settings` | ConfigPage | Configuration |
| `/admin/ambiance` | AmbiancePage | Éclairage d'ambiance (Hue) et bruitages d'événement (v11.0, #230) — onglets Lumière/Son |
| `/admin/history` | HistoryPage | Historique des événements |
| `/admin/palmares` | CategoryPalmaresPage | Palmarès par catégorie |
| `/admin/logs` | LogsPage | Logs serveur temps réel |
| `/anim` | AnimPage | Interface animateur (tablette, nouvelle en v6.2.0 — refonte conduite permanente + zone réponse en v6.2.0.15, #166) |

### Alerte réseau admin — `NetworkLostOverlay` (v11.2.2, #267)

Fichiers : `web/src/components/NetworkLostOverlay.jsx` + `.css`, `NetworkWarningBanner.jsx` (bandeau replié, sans props). Source unique : `useGame().gameState.NETWORK` (aucune prop).

- **Montage** : `App.jsx`, sous `!hideNavbar`, à côté de `LaunchLockBanner`. Ne s'affiche que sur les routes `/admin/*` (jamais `/tv`, `/anim`, `/player`, `/`).
- **Overlay** : portail sur `document.body`, `div.network-overlay` (fixed, z-index 1200) > `[role="alertdialog"][aria-modal="true"]`, titre « Le serveur n'a pas de réseau disponible » (aucune mention de plateforme). Focus piégé, Échap = « Continuer quand même », focus restitué à la fermeture (au bouton « Détails » du bandeau si l'élément d'origine n'existe plus).
- **Bandeau replié** (`role="status"`) : reste sous la navbar jusqu'au retour du réseau, avec « Perte détectée il y a N s / N min » ; « Détails » rouvre l'overlay. L'ancien bandeau de `GamePage` (#96) et son animation ont été retirés.
- **Toast** « ✅ Réseau rétabli — <IP> » (le ✅ est en `aria-hidden`) : 6 s (`NETWORK_TOAST_MS`), z-index 1090, décalé sous `.launch-toast` quand celui-ci est affiché.
- **Transitions** : `false → true` rouvre l'overlay, même après un repli ; `true → false` retire overlay et bandeau et affiche le toast ; au chargement avec réseau absent, l'overlay s'ouvre sans toast.
- **Empilement (du plus bas au plus haut)** : popup « Lancer la partie » (`.lg-backdrop`, z-index 1000) < toast réseau (1090) < `.launch-toast` (1100) < overlay réseau (1200) < modale OTA de `TeamCard` (2000). La modale OTA reste au-dessus, volontairement : une mise à jour firmware en cours ne doit pas être masquée.

Hook : `useWebSocket.js` mappe `NETWORK` ; si le serveur est ancien et n'envoie que `NETWORK_ONLY_LOCALHOST`, le booléen sert de repli.

**Navbar (v2.48.0 — groupes #238, logo #239) :**
- Affiché uniquement sur les routes `/admin/*` et `/anim/*`
- Préfixe dynamique : détecte `/anim` ou `/admin` depuis l'URL et construit les liens en conséquence
- Fonction `getFullPath(path)` pour construire les chemins avec le bon préfixe
- **Groupe Préparation** (≥1685 px : inline dépliée + bouton « Interface ▾ » séparé ; <1685 px : menu unique « Préparation ▾ » avec INTERFACE en sous-section) :
  - Entrées : Joueurs, Quiz, Backstage, puis section INTERFACE (TV, Joueur, Animateur) avec `target=_blank`
  - Ouverture au survol (150 ms) ET au clic/tap ; Échap et clic extérieur ferment
  - Un seul menu ouvert à la fois (géré par `openMenu` global)
- **Bouton ENTRACTE** : État repos 🍿 « ENTRACTE », état actif 🎬 « REPRISE » (libellé protégé en largeur) ; libellé masqué <1095 px
- **Badge 👥 compteurs** (<955 px) : « connectés/participants » (VJoueurs + Buzzers), couleur de sévérité agrégée ; survol/clic déploie détail 5 compteurs
- **Pastille Connecté** : toujours visible (point), texte masqué <1275 px
- **Menu déroulant sur le logo BrandLogo** : Clic sur le logo typographique BrandLogo (« Buzz » / « Control » + ⚡, #239) ouvre le menu des Réglages (Réglages, Ambiance, Backup/Restaure, Mises à jour, Logs, Quitter)
  - Composant `BrandLogo.jsx` restitue le mot-symbole A1 en Fredoka 700 (indigo/rose)
  - Logo réduit ≤1274 px (`--brand-logo-size: 1.25rem`, depuis #238)
  - Accessibilité : aria-label="Menu de navigation", title="Menu"
- **Seuils responsifs** (mesurés sous Windows, Segoe UI Emoji) : À partir de ≥955 px compteurs en ligne ; ≥1095 px ENTRACTE/Éclairage avec libellé ; ≥1275 px espacements normaux, logo plein, texte « Connecte » visible ; ≥1495 px libellés Jeu affichés ; ≥1685 px mode Préparation en ligne (JS) sinon menu unique ; ≥1855 px libellés Préparation affichés ; ≥1945 px titre JEU + libellé Interface affichés

**RÈGLE DE MESURE (critique depuis #238)** : Toute vérification de non-débordement de la Navbar (maquette, test automatique, QA visuelle) **doit se faire sous Windows avec la police emoji Segoe UI Emoji** (Chrome/Edge sur Windows, ou Chrome headless avec Segoe installé). Chrome sur Linux/WSL remplace chaque emoji par un carré plus étroit (~100–140 px d'écart par palier) → sous-estime systématiquement les largeurs. Les seuils ci-dessus ont été mesurés sur build réel Windows (planner-verif-238, v11.1.0.13).

## Composants Clés

| Composant | Fichier | Description |
|-----------|---------|-------------|
| Podium | `components/Podium.jsx` | Podium 1-2-3 avec gestion égalités (variantes: default, compact) |
| QuestionPreview | `components/QuestionPreview.jsx` | Aperçu 16:9 de l'affichage TV (utilise Podium) |
| TeamCard | `components/TeamCard.jsx` | Carte équipe compacte (260px) |
| Timer | `components/Timer.jsx` | Chronomètre avec barre de progression |
| Navbar | `components/Navbar.jsx` | Navigation + versions + compteurs clients |
| CategoryBalance | `components/CategoryBalance.jsx` | Visualisation équilibre catégories |
| CategoryPicker | `components/CategoryPicker.jsx` | Sélecteur de catégorie unique (single), multiple (multi) ou filtre (filter) — v11.2.2, #221 |
| DifficultyPicker | `components/DifficultyPicker.jsx` | Sélecteur de difficulté ★ unique, unique ou aucune, multiple — v11.2.2, #221 |
| PointsRuleControl | `components/PointsRuleControl.jsx` | Ligne « Points » de l'éditeur de carte MEMOTION (barème `POINTS_RULE`) — v11.2.2, #190 |

### CategoryPicker et DifficultyPicker — sélecteurs partagés (v11.2.2, #221)

Les 15 sites de sélection de catégorie et de difficulté (éditeurs Quiz et RAFALE, filtres de liste, modales IA) passent par deux composants partagés. Ils remplacent `CategorySelector`, `CategoryFilterBar` et les chips inline de `RafalePage` / `GamePage` (supprimés). `QuizMetaForm` n'est pas concerné.

**`CategoryPicker`** — `mode` et `variant` :

| Mode | Usage | Sélection | Accessibilité |
|------|-------|-----------|---------------|
| `single` (défaut) | Catégorie d'une question | Une seule ; re-clic sur l'active → `onChange('')` | `role="radiogroup"` + `aria-checked` |
| `multi` | Manche RAFALE, carte RAFALE, modales IA | Plusieurs (`onToggle(key)`) | `aria-pressed` + ✓ |
| `variant="filter"` | Filtres de liste (Quiz, réservoir RAFALE, page Jeu) | Plusieurs, restreint à `availableCategories`, bouton « × » (`onClear`) | `aria-pressed` + ✓ (✓ absente en icônes seules) |

- `allowCreate` (mode `single` seulement) ajoute « + Créer » avec formulaire inline ; `onRefetchCategories` est appelé avant `onChange(created.key)`.
- `showLabel` (filter, défaut `true`) affiche le libellé à côté de l'icône ; `showLabel={false}` = icônes seules (page Jeu). `showModeBadge` affiche le mode en texte.
- `customCategories` accepte la réponse brute de `GET /api/categories`. La garde #197 est **interne** au composant : seule la liste `CATEGORIES` + customs `isCustom` est itérée, donc aucune clé React dupliquée, quel que soit l'appelant.

```jsx
<CategoryPicker
  mode="single"
  allowCreate
  value={form.category}
  onChange={(key) => setForm({ ...form, category: key })}
  customCategories={customCategories}
  onRefetchCategories={refetchCategories}
/>

<CategoryPicker
  variant="filter"
  value={selectedCategories}
  availableCategories={availableCategories}
  onToggle={toggleCategoryFilter}
  onClear={clearCategoryFilters}
  customCategories={customCategories}
  showLabel
/>
```

**`DifficultyPicker`** — trois modes, annoncés en texte (badge « une seule » / « plusieurs possibles » / « une seule ou aucune ») :

- `single` : une seule valeur ; re-clic sur l'active sans effet.
- `single` + `allowNone` : re-clic désélectionne → `onChange(null)`.
- `multi` : plusieurs valeurs via `onToggle(d)`.

Props : `levels` (défaut `DIFFICULTY_LEVELS`), `ghost` (affiche les étoiles vides ★☆☆), `chipTitle(d)` (infobulle ; à surcharger quand deux pickers cohabitent sur la même page, par exemple filtre et formulaire).

```jsx
<DifficultyPicker mode="single" allowNone value={filterDifficulty} onChange={setFilterDifficulty} />
<DifficultyPicker mode="multi" value={rafaleDifficulties} onToggle={toggleDifficulty} chipTitle={(d) => `Difficulté ${d} (manche)`} />
```

`DIFFICULTY_LEVELS` est exporté par `utils/categoryUtils.js` : `[1, 2, 3]`.

### PointsRuleControl — ligne « Points » de la carte MEMOTION (v11.2.2, #190)

Fichier : `components/PointsRuleControl.jsx`. Utilisé par l'éditeur de carte MEMOTION de `QuestionsPage.jsx` (face RECTO, replié sur le défaut). Il édite `POINTS_RULE` (contrat `question-types.md` §6.2).

| Prop | Rôle |
|------|------|
| `cardType` | `SPEEDY` / `QCM` / `MEMORY` / `RAFALE` : détermine les modes proposés |
| `value` | `{ mode, value }` ; `mode: ''` = défaut du type |
| `onChange` | Appelé avec `{ mode, value }` |
| `difficulty`, `motionConfig` | Valeur ★ de la carte et `MOTION_CONFIG`, pour l'aide |
| `unitsTotal` | MEMORY : nombre de paires de la carte |
| `notice`, `error` | Avertissement de remise au défaut ; erreur de saisie au submit |
| `idPrefix` | Préfixe des ids (ex. `motion-card-mc-1`) |

- Options filtrées par type, le défaut en premier : binaire (SPEEDY, QCM) : Étoiles (défaut) / Montant fixe ; progression (MEMORY, RAFALE) : Prorata des étoiles (défaut) / Étoiles pleines / Montant fixe / Par unité.
- Le champ montant (entier 1 à 999) n'apparaît que pour `FIXED` et `PER_UNIT`.
- L'aide « → … » est calculée par `describePointsRule` (même fonction que les affichages anim et admin).
- Garde client : à l'envoi, `pointsRuleValueError` signale un montant invalide sur la ligne de la carte concernée (`error`, `role="alert"`). L'avertissement de remise au défaut (`notice`) est annoncé avec `role="status"`.
- `QuestionsPage.jsx` pose `noValidate` sur le `<form>` seulement quand une carte MEMOTION a un montant invalide et un thème renseigné. Sans cela, la validation HTML5 (min/max) bloquerait l'envoi avant la garde ci-dessus.
- Le serveur refait la validation (HTTP 400, voir `docs/DATA_MODELS.md`). Pour les types sans section « Son » (MEMORY, MEMOTION, RAFALE, ENTRACTE), le corps de ce refus est affiché en `role="alert"` au-dessus du bouton d'enregistrement (`soundError`, `QuestionsPage.jsx`).

### Helpers du barème par carte — `utils/motionGrid.js` et `utils/pointsRuleEditor.js` (v11.2.2, #190)

Fonctions pures, partagées par l'éditeur, l'anim et le panneau admin. Elles reprennent la règle serveur `motionCardPointsForOutcome` (`engine.go`) : aucun autre calcul de montant côté client.

| Fonction | Fichier | Rôle |
|----------|---------|------|
| `allowedPointsRuleModes(type)` / `defaultPointsRuleMode(type)` | `motionGrid.js` | Modes acceptés et défaut d'un type (miroir de `AllowedPointsRuleModes`) |
| `resolvePointsRuleMode(card)` | `motionGrid.js` | Mode effectif : `POINTS_RULE.MODE` explicite, sinon défaut du type courant |
| `getMotionCardPointsForRule(card, motionConfig, { units, unitsTotal })` | `motionGrid.js` | Montant crédité pour un résultat donné (gain prévisionnel anim) |
| `getMotionCardPointsDisplay(card, motionConfig)` | `motionGrid.js` | Montant affichable avant jeu : `{ points, prefix, suffix }` — `prefix` = « jusqu'à » pour le prorata, `suffix` = unité (ex. « / bonne rép. ») |
| `describePointsRule(card, motionConfig, { unitsTotal, unitLabel })` | `motionGrid.js` | Libellé de l'aide « → … » de l'éditeur |
| `computeStarsProrataPoints(stars, units, unitsTotal)` | `motionGrid.js` | `Math.floor(stars × units / unitsTotal)`, 0 si `unitsTotal <= 0` |
| `loadMotionCardPointsRule(card)`, `adaptPointsRuleToType(rule, type)`, `pointsRuleValueError(rule)`, `serializePointsRule(rule)`, `editorMotionConfig(cfg)` | `pointsRuleEditor.js` | État client de l'éditeur : chargement, remise au défaut si le type change, validation du montant, sérialisation (`mode: ''` ⇒ champ absent) |

Consommateurs du montant : `AnimMotionCard` et `AnimPage` (zoom et sélection), `AnimConductPanel` (gain prévisionnel), `GamePage` (panneau admin). **La grille anim (`AnimMotionGrid`) et la grille TV (`PlayerDisplay`) n'appellent pas ces fonctions** : elles restent en ★ seules (décision utilisateur du 2026-10-15).

### QcmAnswersEditor — prop `showHints` et carte QCM sans indices (v11.2.2, #279)

Fichier : `components/QcmAnswersEditor.jsx`. Sous-éditeur QCM partagé par l'hôte question et la carte MEMOTION de `QuestionsPage.jsx`.

- Prop `showHints` (défaut `true`) : `false` masque tout le bloc « indices » (`qcm-hints-toggle`). L'hôte question garde le bloc (défaut) ; l'éditeur de carte passe `showHints={false}`.
- Une carte QCM n'a donc pas d'indices à l'écran, ni à l'enregistrement (`QuestionsPage.jsx` : état de carte et sérialisation sans les cinq champs `QCM_HINTS_ENABLED`, `QCM_HINT_THRESHOLD_1/2`, `QCM_PENALTY_1/2`). Côté serveur, voir `docs/DATA_MODELS.md`.
- **Carte héritée** : une carte chargée avec `QCM_HINTS_ENABLED` vrai (`legacyHintsRemoved`) affiche sous le sous-éditeur la ligne « Indices retirés : une carte MEMOTION n'a plus d'indices. » (classe `motion-card-lock-reason`, icône ℹ️, `role="status"`). Cette information est locale : elle n'est jamais envoyée au serveur, et elle disparaît au rechargement.
- Le message de verrou QCM d'une carte (`utils/motionCardLock.js`) ne mentionne plus les réglages d'indices.

### Podium Component (v2.4.0)

Shared component for displaying rankings with tie support:
- **Variants**: `default` (full size), `compact` (smaller for admin/preview)
- **Tie handling**: Multiple teams/players with same score share the same rank
- **Animation**: Framer-motion for entrance animations and score changes

```jsx
<Podium teams={sortedTeams} variant="compact" />
```

### QuestionPreview Component (v2.11.0)

TV preview as iframe - perfect sync with actual /tv display:
- **Implementation**: Simple iframe pointing to `/tv`
- **Benefits**: Zero maintenance, always in sync, ~15 lines of code
- **Trade-off**: Double WebSocket connection (acceptable for admin preview)

## Layout AnimPage (Interface Animateur) - v6.2.0, refonte v6.2.0.15 (#166)

> **#166 défait volontairement plusieurs choix de #163 et #165** au fil des retours visuels de
> QUALIF (puce "Suivante" supprimée, bouton "à suivre" déplacé, rendu conditionnel de la zone
> conduite remplacé par 5 lignes permanentes, bloc "Réponse" conditionnel remplacé par une zone
> permanente floutée) — ce ne sont **pas des régressions**, mais des itérations sur la même
> branche. La section ci-dessous décrit l'état **actuel** (v6.2.0.15) ; les mentions "#163"/"#165"
> qui suivent indiquent l'origine d'un élément **toujours en vigueur**, pas son état d'origine.

Page `/anim` (tablette paysage, `overflow: hidden`, pas de scroll), disposition en grille :

```
grid-template-areas: "context  teams"      colonnes : 2fr 1fr
                      "conduct  teams"      rangées  : auto 1fr auto
                      "regie    regie"
```

| Zone | Contenu |
|---|---|
| `anim-zone-context` (bandeau) | Ligne méta (`#ID` compris, v6.2.0.25) · énoncé · ligne réponse (badge de phase + zone réponse permanente, v6.2.0.25) · colonne chronomètre |
| `anim-zone-conduct` | 5 lignes permanentes : L1 (5 gestes globaux, haut fixe) → L2 (gestes du mode) → L3 (contenu question/QCM) → L4 (réservée, #168) → **L5 "à suivre", ancré en bas** (v6.2.0.25) |
| `anim-zone-teams` | Équipes, pleine hauteur — crédit universel depuis v6.2.0.25 (#171), médaille avant le nom |
| `anim-zone-regie` | Bande messagerie régie, réservée, vide (#167) |

### Zone contexte (`anim-zone-context`) — bandeau à 3 lignes + colonne chronomètre

Grid à 2 colonnes depuis #166 (E6 = option i) : les 3 lignes ci-dessous à gauche, le `Timer`
(composant existant, `size="lg"`) occupant toute la hauteur à droite — l'élément le plus regardé
de la partie garde une taille lisible à distance au lieu d'être un petit texte parmi d'autres.

1. **Ligne méta** (`anim-meta-row`) — **réordonnée et agrandie en v6.2.0.25 (#171, tâche F1)**,
   ordre fixe des chips (vérifié par `AnimPage.test.jsx`, T1) : statut de connexion (taille
   inchangée — ce n'est pas une information de jeu) → progression `n/total` → catégorie (chip
   icône + libellé) → type (icône via `questionTypeMeta.js`) → **`#ID`** (nouvelle classe
   `.anim-chip-title`, fond transparent + bordure, famille `.anim-chip`) → options conditionnelles
   (`POINTS_TARGET` → Individuel/Équipe, `QCM_HINTS_ENABLED` → Indices, `MEMORY_MODE`) → points
   (droite, ancrage inchangé depuis la retouche #163/v6.2.0.11). Toutes les chips (hors statut de
   connexion) sont désormais à la **taille du bouton "à suivre"**, pour la lisibilité "à bout de
   bras" demandée par #171.
   > **`#ID` est le "titre" de la question — un seul exemplaire sur la page.** Avant #171, `#ID`
   > apparaissait deux fois : discrètement en retrait sur cette ligne (depuis #166) et en toutes
   > lettres dans la puce "Suivante"/le bouton "à suivre" (#163/#165, format inchangé). #171
   > tranche : le numéro de question **est** le titre demandé, ni le nom du quiz ni l'énoncé — il
   > monte en évidence ici et **son ancien affichage en retrait disparaît**. `#ID` reste par
   > ailleurs affiché dans `AnimNextButton` (voir plus bas) : ce sont deux informations
   > différentes (question **courante** vs question **suivante**), pas un doublon.
2. **Énoncé** (`anim-question-statement`) : `question.QUESTION`, affiché dès qu'une question est
   chargée, sans garde de phase (dès `READY`, avant le lancement du chrono — écart assumé avec la
   TV, `PlayerDisplay.jsx`, qui n'affiche le contenu qu'à partir de `STARTED`). Tronqué à 2 lignes.
3. **Ligne réponse** (`anim-answer-row`, **nouveau wrapper v6.2.0.25, #171 tâche F2**) : badge de
   statut de partie (nouveau, voir ci-dessous) suivi de la **zone réponse permanente**
   (`AnimAnswerZone`, **nouveau composant #166, révélation par pression #169**) — voir ci-dessous
   pour le détail des deux.

Aucune donnée supplémentaire n'a été demandée au backend pour l'essentiel de la zone : la seule
addition protocole de #166 est `n/total` (`NEXT_QUESTION.CURRENT_POSITION`/`TOTAL_QUESTIONS`, voir
`docs/WEBSOCKET_PROTOCOL.md` §"Action NEXT_QUESTION") ; tout le reste (`QUESTION`, `QCM_ANSWERS`,
`QCM_CORRECT`, `ANSWER`) transitait déjà sur `/ws/anim` depuis #155. #169 et #171 sont 100%
interaction/présentation côté client, aucune donnée supplémentaire — #171 en particulier ne touche
**aucun fichier Go, aucun contrat** (plan §7).

### Statut de partie sur la ligne réponse (v6.2.0.25, #171) — dérogation documentée

Fichier : `web/src/utils/phaseBadge.js` (nouveau). Avant #171, la pastille de phase
(`phase-badge phase-*`) n'était visible sur `/anim` que dans le `Timer` de la colonne chronomètre.
#171 la déplace sur la ligne réponse, **juste avant** `AnimAnswerZone` — l'endroit où l'animateur
regarde au moment de créditer, plutôt que la colonne chrono qu'il ne consulte plus une fois la
question arrêtée.

**Contrainte** : `Timer.jsx` est **partagé** avec `/admin` et `/tv` — impossible de lui retirer sa
pastille sans régresser ces deux interfaces. Solution retenue : `Timer` porte déjà une prop de
rendu `showPhase` (défaut `true`, aucune retouche au composant n'a été nécessaire — la prop
existait avant même #171) ; `AnimPage.jsx` la désactive (`showPhase={false}`) **uniquement** sur
l'instance de la colonne chrono, et rend un badge indépendant sur la ligne réponse en réutilisant
les **mêmes classes CSS et libellés** que `Timer.css` (`phase-badge phase-*`, déjà chargées
globalement sur `/anim`).

**⚠️ Dérogation assumée à la règle anti-duplication** (documentée, pas silencieuse) : la table
phase → `{classe, libellé}` est dupliquée une fois dans `phaseBadge.js`, plutôt que de retoucher
l'intérieur de `Timer.jsx`. Justifiée et approuvée en revue (`code-review-20260816-194413.md`) —
l'alternative (exposer cette table depuis `Timer.jsx` pour un unique second consommateur) aurait
couplé un composant partagé avec `/admin`/`/tv` à un besoin propre à `/anim`, pour un gain
marginal. `/admin` et `/tv` non régressés : le `Timer` y garde sa pastille, comportement identique
à avant #171 (`showPhase` par défaut).

Couvre les 7 phases serveur : `STOPPED`/`PREPARE`/`READY`/`COUNTDOWN`/`STARTED`/`PAUSED`/
`REVEALED` — `COUNTDOWN` (compte à rebours avant le lancement, libellé "COMPTE A REBOURS", repris
du badge existant côté `/admin`) manquait initialement à `phaseBadge.js` (trou de couverture de
#171, révélé en pratique par MEMORY dont la phase de mémorisation traverse `COUNTDOWN` de façon
prolongée, mais générique à tous les modes), corrigé en v6.2.0.30.

### `AnimAnswerZone` Component (v6.2.0.15, #166 — révision v6.2.0.17, #169)

Fichiers : `components/AnimAnswerZone.{jsx,css}`.

- **Toujours rendue** dès qu'une question est chargée (`question` non nul) — pas une garde de
  phase comme en #163, une garde de **présence de question**. Absente/vide si aucune question
  n'est chargée (jamais un cadre sans contenu).
- Remplace le bloc conditionnel "Réponse" de #163 et **unifie** l'affichage pour tous les modes :
  hors QCM → `question.ANSWER` (tiret si vide — ARDOISE/MEMORY/MEMOTION) ; QCM → pastille de
  couleur (`QCM_CORRECT` via `QCM_COLORS`) + libellé (`QCM_ANSWERS[QCM_CORRECT]`).
- **Dimensions et position identiques dans les trois états** (masquée / révélée par pression /
  révélée par phase) — seuls le flou, l'opacité et le style de bordure changent, pour qu'aucune
  transition ne décale rien à l'écran (vérifié par `AnimAnswerZone.test.jsx`, comparaison
  avant/après `rerender`).

**Révélation (révisée #169 — remplace le flou passif permanent de #166, qui ne protégeait rien de
réel : une réponse floutée en continu reste lisible à qui insiste) :**

| État | Condition | Comportement |
|---|---|---|
| **Masquée** | `phase !== 'REVEALED'`, pas de pression en cours | Floutée + opacité réduite (défaut) |
| **Révélée par pression** | `phase !== 'REVEALED'`, pointeur maintenu sur la zone | Nette **tant que le pointeur reste appuyé** — relâché ou sorti de la zone → remasquée immédiatement |
| **Révélée par phase** | `phase === 'REVEALED'` | Nette **en permanence, sans interaction** — inchangé depuis #166, l'animateur n'a pas à garder le doigt appuyé pendant qu'il crédite les équipes |

Implémentation : état interne `peeking` (`useState`), réinitialisé au changement de
`question.ID` (garde-fou si un `pointerup` est manqué entre deux questions, ex. `STOP` puis
enchaînement pendant une pression). `visible = revealed || peeking` pilote la classe CSS
`revealed`/`masked` (réutilisée, sémantique élargie à l'état visuel). Handlers
`onPointerDown`/`onPointerUp`/`onPointerLeave`/`onPointerCancel` sur la racine — **Pointer Events
uniquement**, pas d'événements souris/touch séparés ; no-op une fois `revealed` vrai. Classe
`.anim-answer-zone-peekable` (présente uniquement si `!revealed`) ajoute `touch-action: none` pour
éviter qu'un scroll tactile parasite interrompe le geste.

`user-select: none` sur le contenu masqué — précaution d'usage, **pas un mécanisme de
confidentialité**, ni avec le flou (#166) ni avec la pression (#169) : la donnée transite déjà sur
`/ws/anim` dès le chargement de la question (constat #163, inchangé) ; ni l'un ni l'autre
n'empêche un regard appuyé ou les outils de développement du navigateur — la tablette animateur ne
doit pas être visible du public. Voir `contracts/ws-payload-serialization.md` §"Clarification
(#163 → révisée #166)".

La grille QCM (L3 de la conduite depuis #171, voir `AnimQcmOptions` ci-dessous) conserve en
parallèle son propre marquage de la bonne réponse en `REVEALED` — les deux lectures se confirment,
la zone réponse ne le remplace pas.

### Zone conduite (`AnimConductPanel`) — 5 lignes permanentes, mapping révisé et L5 ancré (v6.2.0.25, #171)

**Renversement de principe depuis #166** : le composant ne choisit plus *quels* boutons rendre
selon la phase (comme en #163/#165) — il rend **toujours les 5 mêmes emplacements** et calcule
l'**état** de chacun à partir d'`utils/phaseRules.js` (voir ci-dessous), jamais de condition
réécrite localement dans le composant.

**Mapping révisé par #171** (le contenu de L2 et L3 échange sa place par rapport à #166 ; le
bouton "à suivre" quitte sa position juste-après-L1 pour un ancrage en bas de zone) :

| Emplacement | Contenu | Position |
|---|---|---|
| **L1** | LANCER · PAUSE · CONTINUER · STOP · RÉPONSE — 5 emplacements fixes | **haut, fixe** — toujours montés, actifs ou éteints selon la phase |
| **L2** | Gestes spécifiques au mode — `AnimMotionActions` en MEMOTION (**v6.2.0+, #160**) ; `AnimSoundActions` en SPEEDY/QCM/ARDOISE si `showSoundRow(phase, question)` (visible STARTED/PAUSED + son attaché, 3 gestes ↻ Rejouer / ⏸ Pause-Reprendre / ⏹ Stop) (**v11.1.0, #219**) ; emplacement réservé sinon | bloc central — première occupation ; *ex-L3 de #166* |
| **L3** | Contenu de la question — `AnimQcmOptions` en QCM, `AnimMemoryGrid` en MEMORY (**v6.2.0.27, #159**), `AnimMotionGrid` / `AnimMotionCard` en MEMOTION (**v6.2.0+, #160**) ; emplacement réservé sinon | bloc central — *ex-L2 de #166*, branche à 4 voies depuis #160 |
| **L4** | Note d'explication | bloc central — réservée, vide, préparée pour #168, aucun contrat, **hauteur libre sans plafond** (voir §ancrage ci-dessous) |
| **L5** | `AnimNextButton` ("à suivre") | **bas, ancré** — dernier enfant de `.anim-conduct`, position fixe quelle que soit la hauteur de L2/L3/L4 |

Lecture résultante, de haut en bas : ce qu'on déclenche pour **tous** les jeux (L1) · ce qu'on
déclenche pour **celui-ci** (L2) · ce qu'on **lit** de la question (L3) · ce qu'on **commente**
(L4) · puis, toujours au même endroit quoi qu'il arrive, ce qui **vient après** (L5).

**Mécanisme d'ancrage (F3, v6.2.0.25)** : `.anim-conduct` est une colonne flex. L2, L3 et L4 sont
regroupés dans un bloc central unique `.anim-conduct-mid` (`flex: 1; min-height: 0; overflow-y:
auto`) ; `AnimNextButton` est le **dernier enfant** de `.anim-conduct`, donc naturellement ancré
en bas. ⚠️ **`min-height: 0` sur le bloc central n'est pas optionnel** — sans lui, un enfant flex
refuse par défaut de rétrécir sous la taille de son contenu : une L4 longue (texte de #168 futur)
pousserait L5 hors de l'écran, exactement le défaut que l'ancrage est censé empêcher. C'est le
seul piège CSS nouveau introduit par #171, couvert par un test dédié (`AnimConductPanel.test.jsx`,
T4) et un point de revue explicite. Avant #171 (flux simple, #166), la hauteur de la conduite
était la somme de ses lignes, sans plafond — le jour où L4 grandirait, elle aurait poussé le reste
hors de l'écran ; ancrée, la hauteur totale est désormais **fixée** par la rangée de grille, et
c'est le bloc central qui absorbe l'excédent par défilement **interne**, jamais la page. Un
plafond de hauteur avait été envisagé pour L4 dans une révision antérieure du plan : devenu
inutile avec l'ancrage, il n'a pas été implémenté.

Chaque bouton de L1 a un des 4 états suivants (convention de couleur posée par #165, étendue par
#166 à un état permanent) :

| État | Couleur | Signification |
|---|---|---|
| `go` | **Vert** | Action normale/attendue du flux courant |
| `optional` | **Bleu** | Action optionnelle, court-circuite le flux normal |
| `danger` | **Rouge** | Action destructive (STOP) |
| `off` | **Gris** | Éteint — **non cliquable, n'émet aucune action** ; libellé secondaire indiquant le motif ("attendu", "optionnel", "indispo.", "après arrêt"...) |

`AnimNextButton` (L5, voir ci-dessous) suit la même palette avec un 3ᵉ état dédié `inert` (fin de
quiz). La matrice complète (10 situations de phase × 5 boutons de L1 + L5) est dérivée à la
main de `phaseRules.js`, recoupée avec la maquette de référence, et couverte exhaustivement par
`AnimConductPanel.test.jsx` (T6, test central du lot — 50 combinaisons vérifiées : présence,
état, libellé secondaire, absence d'action émise par un bouton éteint) et
`AnimNextButton.test.jsx` (T5). La logique d'état elle-même (`phaseRules.js`) est **inchangée par
#171** — seule la position de L5 dans la page a changé. Un extrait vérifié en conditions réelles
serveur (voir `_work/reports/qa-20260815-165224.md`) :

| Phase | LANCER | PAUSE | CONTINUER | STOP | RÉPONSE | L5 "à suivre" |
|---|---|---|---|---|---|---|
| `PREPARE` | off ("indispo.") | off | off | off | off | **go** (seule action) |
| `STARTED` | go ("en cours") | **optional** (bleu) | off | **danger** (rouge, "arrête") | off ("après arrêt") | inert (pointillé) |
| `PAUSED` | — | off | **go** | **danger** | off | inert |
| `REVEALED` | — | — | — | — | off ("déjà révélée") | **go** |
| `READY` (avec `nextQuestion`) | go | — | — | — | — | **optional** (bleu, bypass) |

### `AnimNextButton` Component (v6.2.0.15, #166 — repositionné en L5 ancré v6.2.0.25, #171)

Fichiers : `components/AnimNextButton.{jsx,css}`. **Déplacement de position, composant non
modifié par #171** : le bouton existait déjà (bandeau contexte en #163, puis zone conduite
juste-après-L1 avec couleurs en #165) — #171 le sort du bloc central de la conduite pour en faire
le **dernier enfant** de `.anim-conduct` (L5, ancré en bas — voir §"Zone conduite" ci-dessus).
Format, trois états et règle de couleur strictement intacts.

- **Trois états** : `go` (vert, seule action disponible), `optional` (bleu, LANCER également
  disponible — bypass), `inert` (fin de quiz, pointillé, libellé "Fin du quiz" — override quand
  `!nextQuestion`, une donnée et non une règle de phase, donc volontairement absent de
  `phaseRules.js`).
- Alimenté par `phaseRules.nextButtonState(phase, question)` — la prop `question` distingue
  `STOPPED` "jouée" de "non jouée" (deux lignes différentes de la matrice).
- Depuis #166 : pointe la **première question jouable du quiz** quand aucune question n'est en
  cours (voir `docs/WEBSOCKET_PROTOCOL.md` §"Action NEXT_QUESTION", règle 1 révisée) — permet de
  démarrer une partie directement depuis la tablette.
- Format inchangé depuis #165 : `nextQuestionFormat.js` (`formatNextQuestionStatement`/
  `formatNextQuestionMeta`), toujours l'unique source de ce format — **seul consommateur restant**
  depuis la suppression de la puce "Suivante" du bandeau (#166/F4).

### `AnimQcmOptions` Component (v6.2.0.10, #163 — déplacé v6.2.0.15/#166 puis v6.2.0.25/#171)

Fichiers : `components/AnimQcmOptions.jsx`, `components/AnimQcmOptions.css`. **Composant non
modifié depuis #163** (ni props, ni logique, ni CSS interne) — seul son point de montage a bougé
deux fois : bandeau contexte (#163) → L2 de la zone conduite (#166, arbitrage GATE 2 E5) → **L3**
(#171, échange de place avec les gestes du mode — voir §"Zone conduite" ci-dessus).

- **Props** : `answers` (`question.QCM_ANSWERS`), `correct` (`question.QCM_CORRECT`),
  `invalidated` (`gameState.qcmInvalidated`), `revealed` (booléen, `phase === 'REVEALED'`), `type`
  (garde de robustesse au montage isolé).
- **Rendu** : grille 2×2, une carte par couleur dans l'ordre `RED, GREEN, YELLOW, BLUE` (lettres
  A/B/C/D), pastille + libellé tronqué sur une ligne. Réutilise **exclusivement** `QCM_COLORS`
  (`constants/colors.js`) — aucune table couleur→lettre dupliquée (même source que la zone équipes,
  #157).
- **Invalidée** (indice) : opacité réduite + texte barré — parité visuelle avec
  `PlayerDisplay.jsx` (`.qcm-answer-item.invalidated`).
- **Bonne réponse** : liseré vert + coche, **uniquement** si `revealed` est vrai — seule condition
  d'affichage, aucun autre chemin. Se confirme avec le marquage d'`AnimAnswerZone` (ci-dessus).
- Ne rend rien si `question.TYPE !== 'QCM'` ou si `QCM_ANSWERS` est absent (montage isolé sûr).

### `AnimMemoryGrid` Component (v6.2.0.27, #159) — grille MEMORY tactile en L3

Fichiers : `components/AnimMemoryGrid.{jsx,css}` (nouveaux). **Créé, pas repris** du rendu de
`PlayerDisplay.jsx` (dense, pensé souris, gardé par `isAdminPreview`) — mais **réutilise
obligatoirement sa règle de disposition** via `utils/memoryGrid.js` (voir ci-dessous). Composant
unique rendant à la fois le bandeau de compteurs (paires, erreurs, équipe active) et la grille de
cartes.

**Quatre états de carte** :

| État | Condition | Rendu |
|---|---|---|
| **Face cachée** | Ni retournée, ni appariée | Cliquable si `canClick` (`phase === 'STARTED' && !isMatched && !isFlipped`) |
| **Retournée** | Retournée par le serveur, pas encore appariée | Contenu visible (texte ou image), non cliquable |
| **Paire trouvée** | Appariée | Couleur du propriétaire (`--anim-memory-owner-color`), non cliquable |
| **Inerte** | Hors phase `STARTED` | Non cliquable quel que soit son état, quelle que soit la carte |

**Aucune logique de jeu côté client** : pas de détection de paire, pas de minuterie de retour
automatique — le serveur seul décide (`Engine.FlipMemoryCard`), la tablette se contente
d'afficher l'état reçu et d'émettre `FLIP_MEMORY_CARD` (identifiant `"pairID-cardNum"`, format
exact attendu par le moteur) sur clic d'une carte face cachée cliquable. Cartes texte
(`card.TEXT`) et image (`card.IS_IMAGE && card.IMAGE`), cible tactile ≥ 62 px.

**Aucune restriction par équipe côté `/anim`** (contrairement au VPlayer, qui ne peut retourner
que ses propres cartes en mode équipe active) — l'animateur joue pour la table entière, comme la
TV. Voir `docs/WEBSOCKET_PROTOCOL.md` §"Liste blanche entrante" pour le détail de l'action
`FLIP_MEMORY_CARD`, désormais acceptée depuis `anim` en plus de `tv`/`vplayer`.

**Bandeau de compteurs** : "au tour de" (multi-équipes et phase `STARTED` uniquement), "paires"
(compteur global, appariées/total), "erreurs" (somme des équipes en mode multi-équipes, repli sur
le compteur global `memoryErrors` sinon).

### `utils/memoryGrid.js` — règle de disposition partagée avec `PlayerDisplay.jsx` (v6.2.0.27, #159)

Fichier : `web/src/utils/memoryGrid.js` (nouveau). **Motif : la correspondance positionnelle.**
Un joueur annonce "la deuxième carte en haut à gauche" ; l'animateur doit désigner **exactement la
même carte** que celle vue sur `/tv` et sur l'écran du joueur (`VPlayerPage.jsx` monte le même
`PlayerDisplay`). Seule la **taille** des cartes peut différer d'un appareil à l'autre — jamais
leur **position** ni leur **ordre**. Une formule de colonnes propre à la tablette, ou dépendante
de sa largeur, casserait cette correspondance : c'est l'erreur qu'une première recommandation
(colonnes responsives) avait failli introduire — vue à temps et corrigée avant implémentation.

Extrait **verbatim** de `PlayerDisplay.jsx` (ancien code source de vérité, désormais consommateur
de l'utilitaire au lieu de porter la règle lui-même — extraction pure, comportement TV strictement
inchangé, `PlayerDisplay.test.jsx` : 208/208 PASS sans modification) :

- `buildMemoryCards(question)` — mélange de Fisher-Yates **ensemencé par `question.ID`**
  (`seed = parseInt(question.ID)`, LCG `seed*1103515245+12345`) : ordre déterministe, identique
  sur tous les clients pour une même question, sans coordination réseau.
- `getMemoryGridCols(cardCount)` — nombre de colonnes **fixé par le nombre de cartes uniquement**,
  jamais par la largeur de l'écran : ≤4 → 2 · ≤6 → 3 · ≤16 → 4 · ≤20 → 5 · au-delà → 6.
- `getMemoryGridRows(cardCount, cols)` — `ceil(cardCount / cols)`.

Consommé par **`PlayerDisplay.jsx`** (TV, vue joueur, aperçu régie en iframe — un seul composant
pour les trois) **et** par `AnimMemoryGrid` — **aucune copie**. Seule la taille des cartes
s'adapte à l'écran (unités de conteneur `cqw`/`cqh` côté TV, calcul équivalent côté `/anim`) ; à
toutes les tailles supportées (jusqu'à 24 cartes/6 colonnes), la largeur d'une carte reste
largement au-dessus du minimum tactile de 62 px. Si la hauteur manque, c'est le bloc central de la
conduite qui défile (mécanique #171) — **le défilement ne déplace rien** : la disposition ne
change pas, seule une carte plus bas nécessite un geste pour être vue. Huitième mutualisation de
la série (après `pointsAward.js`, `nextQuestionFormat.js`, `phaseRules.js`, `ardoiseOrder.js`,
`canAwardPoints.js`, le verrou de crédit #170, et `questionTypeMeta.js`) — même motif à chaque
fois : deux surfaces qui doivent dire la même chose, sans qu'une divergence entre elles ne
produise ni erreur ni test rouge, seulement un désaccord silencieux entre animateur et joueurs.

### `AnimMotionGrid` Component (v6.2.0+, #160) — grille MEMOTION tactile en L3 / sous-phases MEMORIZE-GRID

Fichiers : `components/AnimMotionGrid.{jsx,css}` (nouveaux). Grille interactive pour les cinq sous-phases MEMOTION, montée en L3 durant `MEMORIZE` et `GRID`, remplacée par `AnimMotionCard` pour `SELECTED`/`QUESTION`/`REVEAL`.

**Quatre états de carte MEMOTION** :
- **`UNPLAYED` + subphase `GRID`** → cliquable (dégradé violet), sélection possible
- **`UNPLAYED` hors `GRID`** (notamment `MEMORIZE`) → éteinte (opacité réduite), non cliquable
- **`DONE`** → couleur de l'équipe gagnante, non cliquable, nom d'équipe en pied (gris neutre si pas de gagnant)
- **Autres états** → grises/inertes hors phase `STARTED`

**Contenu de carte** : `RECTO_THEME` + étoiles difficulté en mode normal ; coordonnée seule (A1, B2..., sans étoiles) en mode Secret — les étoiles trahiraient la difficulté de la carte.

**Disposition exclusivement via `motionGrid.js`** : colonnes, coordonnées, ordre de cartes (aucun recalcul local).

### `AnimMotionCard` Component (v6.2.0+, #160) — carte zoomée MEMOTION en L3 / sous-phases SELECTED-QUESTION-REVEAL

Fichiers : `components/AnimMotionCard.{jsx,css}` (nouveaux). Montée en L3 à la place de la grille en `SELECTED`, `QUESTION` et `REVEAL`.

**Trois faces** :
- **`SELECTED`** → `RECTO_THEME` + `RECTO_IMAGE` + étoiles + points (`getMotionCardPoints`)
- **`QUESTION`** → `QUESTION_TEXT` + `QUESTION_IMAGE`
- **`REVEAL`** → rappel `QUESTION_TEXT` (atténué) + `ANSWER_IMAGE` + `ANSWER_TEXT` en évidence

**Pas d'animation de flip** : le spectacle est sur `/tv` ; la tablette est un outil de conduite.

### `AnimMotionActions` Component (v6.2.0+, #160) — gestes MEMOTION en L2

Fichiers : `components/AnimMotionActions.{jsx,css}` (nouveaux). Première occupation de L2, rendu depuis `motionRules.motionGestures(...)`.

**Matrice des gestes par sous-phase** :
- **`MEMORIZE`** → bandeau d'attente (décompte) ; pas de bouton
- **`GRID`** → bandeau rappel équipe active ; pas de bouton (sélection via grille)
- **`SELECTED`** → boutons `DÉMARRER` (go, vert) + `ANNULER` (optional, bleu)
- **`QUESTION`** → boutons `STOP CHRONO` (optional) + `RÉVÉLER` (go si chrono ≥0) + `SANS VAINQUEUR` (optional)
- **`REVEAL`** → boutons équipe courante (go, couleur équipe) + `PERSONNE` (optional). **v13.1.0 (#321)** : avec `confirmWinner` (activé par `AnimPage` via `AnimConductPanel.confirmMotionWinner`), le choix d'équipe est présélectionné (`aria-pressed`) et n'est envoyé qu'après le bouton **VALIDER** (`onDoneMotionCard`) ; sans l'option, le geste envoie aussitôt (comportement inchangé). Voir `contracts/award-preselect.md` §4.

**Palette** : boutons `anim-conduct-btn-{go|optional|danger|off}`, réutilisée depuis `AnimConductPanel` (L1).

### `utils/motionGrid.js` — règle de disposition partagée MEMOTION avec `PlayerDisplay.jsx` (v6.2.0+, #160)

Fichier : `web/src/utils/motionGrid.js` (nouveau). **Motif : la correspondance positionnelle**, identique à `memoryGrid.js` pour MEMORY (#159). Les coordonnées annoncées aux joueurs (A1, B2...) doivent désigner exactement la même carte sur `/anim` et `/tv`.

**Extraction verbatim de `PlayerDisplay.jsx`** (formules copiées sans modification) :
- `getMotionGridCols(cardCount)` — nombre de colonnes : ≤4 → 2 · ≤6 → 3 · ≤12 → 4 · au-delà → 5
- `getMotionGridRows(cardCount, cols)` — `ceil(cardCount / cols)`
- `getMotionCardCoord(index, cols)` — format `"A1"`, `"B2"`, etc.
- `getMotionCardPoints(difficulty, motionConfig)` — barème `POINTS_n_STAR` (1/3/5 pts), repli 1/3/5 si config absent
- `isMotionSecretMode(question)` — détection mode Secret (`MOTION_MEMORIZE_DURATION > 0`)

⚠️ **Divergence assumée** : formule MEMOTION **diffère** de celle de MEMORY (`memoryGrid.js` : 2/3/4/5/6 colonnes). Les deux utilitaires restent séparés — ne pas les fusionner.

Consommé par **`AnimMotionGrid`** (tablette animateur) et **`PlayerDisplay.jsx`** (TV, vue joueur) — aucune copie, **source unique de vérité** pour les coordonnées.

### Composants de cards réutilisables — `components/cards/` et adaptateur `utils/memotionCardsView.js` (v14.0.0, #333)

Fichiers : `components/cards/MotionCardGrid.jsx`, `components/cards/MotionCardTile.jsx` (nouveaux), `utils/memotionCardsView.js` (nouveau). `MotionCardGrid` / `MotionCardTile` sont extraits de `PlayerDisplay.jsx` seul ; `AnimMotionGrid` a seulement été paramétré, et son adaptateur a été extrait dans `memotionCardsView` (LOT-1), **sans effet visible** : DOM et classes CSS (`memory-card`, `memotion-card`, `memotion-grid-body`…) inchangés. Servent MEMOTION aujourd'hui ; le jeu INTRUS (LOT-2) les réutilise.

**Carte normalisée** — forme commune à passer aux composants : `{ id, title, image, footer, state, teamColor, teamLabel, coord }`.
- `coord` n'est renseigné que pour la face dos « coordonnée seule » (mode Secret en GRID) ; sinon `''`.
- `teamColor` / `teamLabel` : équipe gagnante (`DONE`), sinon `null` / `''`.

**`utils/memotionCardsView.js`** — adaptateur MEMOTION → cartes normalisées :
- `buildMemotionCards({ question, subphase, cardStates, cardTeams, getTeamColor })` : produit les cartes à partir de `question.MOTION_CARDS` ; colonnes et coordonnées via `utils/motionGrid.js` uniquement.
- `buildMemotionHud({ cards, currentTeam, phase })` : chips du bandeau HUD (`au tour de` en `STARTED`, puis `cartes x/y`).

**`MotionCardTile`** — une card de la grille (props) : `card`, `index`, `selectedId`, `isFullscreen`, `canSelect`, `onSelect(id)`, `cardRef(el, id)`, `variant` (défaut `'memotion'` ; autre valeur ajoute la classe `memotion-card-variant-<variant>`), `flippable` et `flipped` (retournement 3D dos → face, effectif seulement si `flippable` ; inutilisé par MEMOTION, réservé à INTRUS).

**`MotionCardGrid`** — grille de cards avec ses zones : `cards`, `selectedId`, `isFullscreen`, `canSelect` (bool ou `(card) => bool`), `onSelect`, `memorizing`, `timerSlot`, `banner`, `teamsBar`, `cardRef`, `variant`, `flippable`, `isFlipped(card)`. Colonnes et lignes via `getMotionGridCols` / `getMotionGridRows` (`utils/motionGrid.js`). Utilisé par `PlayerDisplay.jsx` (TV).

**`AnimMotionGrid` paramétrée** — accepte optionnellement `cards` (normalisées), `hud` ([{key, value, turn?}]) et `canSelect`. Sans `cards`, il dérive les cartes des props historiques (`question`, `subphase`, `cardStates`, `cardTeams`, `teams`…) via l'adaptateur MEMOTION : comportement et classes `.anim-motion-*` inchangés.

### `ParticipatingTeamsSelector` — sélecteur d'équipes participantes MEMOTION (v14.0.0, #333)

Fichier : `components/ParticipatingTeamsSelector.jsx` (nouveau). Extrait du bloc MEMOTION de `GamePage.jsx` (LOT-1), DOM et classes inchangés (`memory-team-selector`, `memory-team-chip`…). Sert MEMOTION aujourd'hui ; réutilisable pour INTRUS.

**Props** :
- `label` : libellé complet (ex. `🃏 MEMOTION · Mode SOLO`)
- `isSolo` : mode SOLO — pas d'ordre ni de retrait (classe `solo-mode`, chip `solo-active`)
- `teams` : équipes avec buzzers, déjà triées
- `selectedNames` : noms sélectionnés, dans l'ordre de jeu
- `onToggle(name)` : ajout / retrait d'une équipe
- `waitReasons` : motifs d'attente (`prepareWaitReasons`), affichés via `WaitReasonLines`

**Comportement** : les équipes sélectionnées sont en chips numérotés et cliquables pour retirer (×), sauf en SOLO (chips ni numérotés ni cliquables) ; les autres sont disponibles en `+` ; une équipe non prête (`isTeamReady`) est grisée (`not-ready`) et non sélectionnable.

**Usage** : `GamePage.jsx`, bloc de sélection MEMOTION (`label` = « 🃏 MEMOTION · … »).

### `WaitReasonLines` — motifs de blocage, une ligne par motif (v11.1.0.6, #172/C2 ; partagé en v14.0.0, #333)

Fichier : `components/WaitReasonLines.jsx`. Affiche la liste des motifs de blocage de `prepareWaitReasons` (plusieurs motifs possibles à la fois : buzzers, participants, son), un par `<li>`. Ne rend rien si la liste est vide.

**Props** :
- `reasons` : tableau de chaînes
- `className` (optionnel, défaut `''`) : classe propre à l'appelant, ajoutée à `.wait-reason-list`

**Usages** :
- `GamePage.jsx` : bloc de sélection d'équipes MEMORY et bloc RAFALE (sous le libellé de mode, sans `className`) ; bloc de démarrage avec `className="start-wait-reason"`
- `ParticipatingTeamsSelector.jsx` : sous le libellé `label` (sans `className`) — donc MEMOTION passe par ce composant

### INTRUS — composants de la manche (v14.0.0, #332)

Dossier `components/intrus/` et adaptateur `utils/intrusCardsView.js`. Référence : `contracts/intrus.md` (rév. 6), §2 D4 et §5.7.

| Élément | Fichier | Rôle |
|---------|---------|------|
| `IntrusEditor` | `components/intrus/IntrusEditor.jsx` | Éditeur de la question INTRUS (propositions, image, intrus, options), câblé dans `QuestionsPage.jsx`. L'aperçu des cards passe par `MotionCardGrid` |
| `IntrusPanel` | `components/intrus/IntrusPanel.jsx` | Panneau régie (`GamePage.jsx`) : clé (coordonnées, ✓/✗, état), mode d'affichage, compteurs, séries / MAX en RAZ, boutons « Continuer » (actif quand un verdict attend) et « Terminer la manche ». Le choix des équipes n'y est pas (c'est `ParticipatingTeamsSelector`). Le panneau ne rend aucune grille de cards : la désignation côté régie passe par l'aperçu TV (`QuestionPreview` → `PlayerDisplay` → `IntrusTvGrid` → `MotionCardGrid`). La clé est en lecture seule (`INTRUS_SELECT` n'est pas ouvert à l'admin) |
| `IntrusTvGrid` | `components/intrus/IntrusTvGrid.jsx` | Grille TV (`PlayerDisplay.jsx`) : rend `MotionCardGrid`, cards construites par `intrusCardsView` |
| `AnimIntrus` | `components/intrus/AnimIntrus.jsx` | Conduite sur `/anim` (`AnimConductPanel.jsx`) : rend `AnimMotionGrid` paramétrée (cards normalisées + HUD), bouton « Continuer » |
| `utils/intrusCardsView.js` | `utils/intrusCardsView.js` | Adaptateur INTRUS → cards normalisées : `intrusOrderedItems` (ordre `INTRUS_ORDER`), `buildIntrusCards`, `canSelectIntrusCard`, `intrusBanner`, `intrusHud`, `intrusSeriesRows` |

**Réutilisation** : aucun nouveau composant de grille. La grille s'appuie sur `MotionCardGrid` / `MotionCardTile` (TV, aperçu éditeur), sur `AnimMotionGrid` (anim) et sur `utils/motionGrid.js` (colonnes). Il n'y a pas de zoom plein écran pour INTRUS : le retournement se fait sur place, piloté par la face de la card (`card.face`, branche dédiée de `MotionCardTile` : rotation 0° pour le dos, 180° pour l'autre face, 0,5 s). `IntrusTvGrid` et l'éditeur ne passent pas `flippable` / `flipped`.

**Confidentialité** : `INTRUS_WRONG` n'est jamais envoyé à la TV ni aux tablettes (`SecretQuestionFields`). La clé n'apparaît que dans l'éditeur, la régie et l'anim.

### `utils/motionRules.js` — matrice des gestes MEMOTION (v6.2.0+, #160)

Fichier : `web/src/utils/motionRules.js` (nouveau). Source unique des gestes de L2 en MEMOTION, sur le modèle philosophique de `phaseRules.js` : le composant ne réécrit jamais une condition localement.

`motionGestures(subphase, { timerRunning, currentTeam, currentTeamColor, selectedCardId, cardPoints })` → tableau de gestes `[{ key, label, subLabel, state, action, payload }]` avec `state ∈ go|optional|danger|off`.

**Matrice intégrale** (cf. §`AnimMotionActions`) : chaque sous-phase retourne ses gestes avec états, libellés et actions.

⚠️ **Divergence assumée avec `/admin`** : la régie **masque** les boutons désactivés (`v6.2.0` et antérieurs, absent en #160) ; `/anim` les **éteint** sans les cacher, conforme au « renversement de principe » #166/#171 (emplacements permanents, états calculés).

### `nextQuestionFormat.js` — format partagé "question suivante" (v6.2.0.12, #165)

Fichier : `web/src/utils/nextQuestionFormat.js`. Source unique du format de la prochaine question
(décision GATE 2 D1) :
- `formatNextQuestionStatement(nextQuestion)` → `"#<ID> <type>: <énoncé>"`
- `formatNextQuestionMeta(nextQuestion)` → `"<points>pt <délai>s"`

Depuis #166, consommé uniquement par `AnimNextButton` (la puce "Suivante" du bandeau qui le
consommait aussi depuis #163 a été supprimée). Reste néanmoins l'unique source de ce format —
même piège évité que pour `QCM_COLORS` (#149/#155/#163).

### `questionTypeMeta.js` — icônes par type de question (v6.2.0.15, #166)

Fichier : `web/src/utils/questionTypeMeta.js` (nouveau). `getQuestionTypeMeta(type)` →
`{icon, label}` (⚡ SPEEDY, 🔠 QCM, 🖊️ ARDOISE, 🃏 MEMORY, 🎞️ MEMOTION), repli SPEEDY si type
inconnu. Utilisé par la ligne méta de la zone contexte pour l'icône de type.

### `phaseRules.js` — règles de phase mutualisées `/admin` + `/anim` (v6.2.0.15, #166)

Fichier : `web/src/utils/phaseRules.js` (nouveau). Extrait de `GamePage.jsx` (les prédicats
`canStart`/`isPlaying`/`canReveal` existaient déjà dupliqués à 3 endroits, dont une liste de
phases en dur à `GamePage.jsx:463`) — **extraction pure, `/admin` strictement invariante après ce
refactor** (`GamePage.*.test.jsx` : 78/78 PASS sans modification).

Expose : `canSelectQuestion`/`canStart`/`isPlaying`/`canReveal`/`isRevealed` (miroir de
`engine.go:585-593`), ainsi que les états dérivés pour `/anim` — `startButtonState`/
`pauseButtonState`/`continueButtonState`/`stopButtonState`/`revealButtonState`/
`nextButtonState(phase, question)` — consommés exclusivement par `AnimConductPanel`/
`AnimNextButton`. Chaque fonction est la **source unique** de son état : aucune condition
d'activation n'est réécrite localement dans les composants (point de revue explicite, confirmé
par `code-review-20260815-164335.md` §a).

### Zone équipes (`anim-zone-teams`)

Structure et disposition inchangées par #163/#165/#166/#170 — couleur de réponse QCM (#157). Seul
son `grid-area` change avec la disposition #166 (voir tableau de disposition ci-dessus) ;
`AnimTeamCard.test.jsx` vert sans la moindre modification de DOM/props depuis #155, y compris
après #170 (correctif CSS pur) — **hormis #171**, qui ajoute la prop `medal` et retouche
l'ancrage du bloc de crédit (voir ci-dessous). Cibles tactiles ≥ 62 px (règle #155).

**Crédit de points (v6.2.0.21, #170 — universel v6.2.0.25, #171)** : le bouton de crédit
historique (`anim-team-credit-btn`, #156) est remplacé par le composant `AnimCreditControl` (voir
ci-dessous) sur la carte d'équipe. Cible (équipe entière, ou bumper le plus rapide selon
`POINTS_TARGET` en SPEEDY) et montant (`getTeamAward`, #157) **inchangés** — seul le rendu du
geste et son verrouillage changent. `AnimConductPanel` ne porte aucun point de crédit (vérifié,
zone conduite non concernée).

**Médaille avant le nom (v6.2.0.25, #171, tâche F5)** : `AnimTeamCard` gagne une prop dédiée
`medal` (distincte de `children`, qui ne pouvait pas s'insérer *avant* le nom), rendue dans
l'en-tête de la carte. Rangs 1 à 3 uniquement (🏆🥈🥉). L'en-tête et le bloc `.anim-team-card-extra`
perdaient auparavant `justify-content: space-between` — la position du score et du bloc de crédit
dépendait alors du **nombre d'enfants réellement montés**, un bug d'alignement latent (le score se
retrouvait décalé selon la présence ou non d'une médaille ou d'infos de buzz). Remplacé par un
ancrage **déterministe** : `margin-left: auto` sur `.anim-team-card-score` et sur un nouveau
wrapper `.anim-team-credit-group` (englobant le motif "pas de tentative" + `AnimCreditControl`) —
le score et le bloc de crédit restent au même endroit, avec ou sans médaille, avec ou sans infos
de buzz. `AnimCreditControl` (#170) n'est **pas modifié** : l'ancrage se fait depuis l'extérieur.

**Équipe active et stats MEMORY (v6.2.0.27, #159)** : deux nouvelles props opt-in sur
`AnimTeamCard` — `active` (contour vert `.anim-team-card-active`, équipe dont c'est le tour,
`MEMORY_CURRENT_TEAM`) et `dimmed` (opacité réduite `.anim-team-card-dimmed`) — sans effet pour
les appelants existants (SPEEDY/QCM). Nouvelle classe `.anim-team-memory-stat` : s'affiche pour
**toute** question MEMORY, avec repli sur les compteurs globaux (`memoryMatchedPairs`/
`memoryErrors`) quand l'équipe n'a pas d'entrée propre dans `MEMORY_TEAM_PAIRS`/`TEAM_ERRORS`
(mode SOLO). Le motif "pas de tentative" (§`canAwardPoints.js`, #171) est explicitement **omis**
pour MEMORY — la ligne de stat le dit déjà. Montant de crédit calculé par `getTeamAward` étendu
d'une branche MEMORY (`resolvePointsAward(question, basePoints, {memory: {matchedPairs,
errors}})`, `calcMemoryScore` sous-jacent non modifié) — même montant que `/admin`, jamais
recalculé côté composant.

### `AnimCreditControl` Component (v6.2.0.21, #170) — composant de crédit unique

Fichiers : `components/AnimCreditControl.{jsx,css}` (nouveaux). **Composant unique, seul point
d'application de la règle de verrouillage** — aucun consommateur (carte d'équipe SPEEDY/QCM
aujourd'hui, future liste ARDOISE de #158) ne réimplémente la logique.

- **Deux gestes disponibles tant que l'équipe n'est pas verrouillée** : `"+N pts"` (montant calculé
  en amont, passé en prop, jamais recalculé dans le composant) et **`"0 pt"`** — le refus explicite
  d'une réponse, un crédit ordinaire à montant nul emprunté au même chemin que `"+N pts"`
  (`TEAM_POINTS`/`BUMPER_POINTS`), **sans aucune mécanique d'état local** (pas de
  `sessionStorage`, pas de réinitialisation manuelle à gérer par le composant).
- **État verrouillé** dès qu'une entrée existe pour l'équipe dans `awardedTeams` (state alimenté
  par l'action `AWARDED_TEAMS`, voir `docs/WEBSOCKET_PROTOCOL.md`) — affiche le geste qui a eu
  lieu : `"✓ +N pts"` pour un crédit, littéralement **`"✓ 0 pt"`** pour un refus (jamais
  `"+0 pts"` — c'est le libellé du geste effectué, pas une addition). Sert de confirmation visible
  du crédit à tous les animateurs (F5), dérivée du même payload, sans seconde action serveur.
- ⚠️ **Verrou testé sur la présence de l'entrée, jamais sur la valeur du montant** :
  `if (awardedTeams[team])`, pas `if (awardedTeams[team]?.POINTS)` — ce dernier serait faux pour un
  refus (`0` est falsy en JS) et déverrouillerait silencieusement la ligne, réexposant
  exactement les réponses refusées au double-crédit (risque R1 du plan #170). Voir
  `contracts/websocket-actions.md` §"AWARDED_TEAMS" §"⚠️ `POINTS` peut valoir `0`" pour l'exemple
  de code correct/incorrect.
- **Le verrouillage vient exclusivement du serveur** (présence dans `awardedTeams`), jamais d'une
  anticipation locale du clic — sinon deux sources de vérité coexisteraient et divergeraient au
  premier échec réseau.
- Aucun geste n'est émis en état verrouillé (double garde : bouton non rendu, pas seulement
  désactivé).

**Correctif associé (#170) — `flex-shrink` manquant sur `.anim-team-card`** : la vérification en
conditions réelles a révélé que le texte de confirmation (`"✓ +20 pts"`) était présent dans le DOM
et les styles calculés mais **invisible à l'écran** dès 6+ équipes en phase créditable. Cause :
`.anim-team-card` n'avait pas `flex-shrink: 0` dans `.anim-zone-teams` (flex-column,
`overflow-y: auto`) — flexbox comprimait chaque carte sous la hauteur de son propre contenu au
lieu de laisser le scroll s'enclencher, et le contenu débordant se retrouvait recouvert par la
carte suivante (ordre de peinture du DOM). Corrigé par `flex-shrink: 0` sur `.anim-team-card`.
**Conséquence à noter** : le critère #166/F7 ("six équipes visibles sans défilement" à 1280×800)
ne tenait que grâce à ce bug — l'affichage était silencieusement corrompu au-delà de la limite, pas
conforme. Le scroll interne (`overflow-y: auto`, déjà en place) fonctionne désormais correctement
mais peut être réellement sollicité en phase créditable avec beaucoup d'équipes ; densité des
cartes équipe non retravaillée par ce lot (hors périmètre #170, signalé pour arbitrage futur si
besoin).

### `canAwardPoints.js` — crédit universel par mode (v6.2.0.25, #171)

Fichier : `web/src/utils/canAwardPoints.js` (nouveau). Avant #171, une équipe n'ayant pas tenté de
répondre (pas buzzé en SPEEDY, pas répondu au QCM) ne voyait **aucun** geste de crédit — la
divergence de comportement entre SPEEDY/QCM et ARDOISE (qui proposait déjà "0 pt" à toute équipe
depuis #158/#170) devait être documentée et défendue en recette à chaque nouveau mode. #171
inverse la règle : **`AnimCreditControl` est désormais monté pour toutes les équipes** dès que la
phase l'autorise (`creditEnabled`, inchangé), et `canAwardPoints(question, teamBumpers)` ne décide
plus **si on affiche** le contrôle, seulement **si `"+N pts"` est proposé en plus de `"0 pt"`** :

```js
const amount = canAwardPoints(question, teamBumpers)
  ? getTeamAward(team).amount
  : null
```

`AnimCreditControl` (#170) rendait déjà "0 pt" **inconditionnellement** et "+N pts" seulement si
`amount != null` — la découverte qui a simplifié ce lot est qu'**aucune modification du composant
n'était nécessaire**, il suffisait de lui passer `amount = null` au lieu de le masquer entièrement.

**Règle par mode** :

| Mode | `"+N pts"` proposé si… | `"0 pt"` |
|---|---|---|
| SPEEDY | au moins un bumper de l'équipe a `TIME > 0` (même test que `getTeamQcmAnswer`/`handleCredit`) | toujours |
| QCM | idem (a répondu) | toujours |
| ARDOISE | géré par `AnimArdoiseList` (#158), inchangé | toujours |
| Autre type (MEMORY, MEMOTION…) | **toujours** — défaut permissif | toujours |

Le défaut permissif pour un type inconnu est un choix délibéré : une condition stricte bloquerait
silencieusement un mode le jour de son arrivée, sans erreur ni log — testé explicitement
(`canAwardPoints.test.js`).

Une équipe **sans tentative** affiche un motif discret (`.anim-team-no-attempt`, "pas de buzz" /
"pas de réponse" selon le type) **à côté** du geste de crédit, jamais à sa place.

⚠️ **Ne pas confondre créditabilité et verrouillage #170** : une équipe qui n'a rien tenté mais que
la régie a déjà créditée (`/admin` n'a aucune garde) reste **verrouillée avec son montant** —
`awardedTeams` (le verrou serveur de #170) reste l'unique source de vérité pour l'état verrouillé,
indépendante de `canAwardPoints`. Les deux logiques sont orthogonales : l'une décide ce qui est
*proposé* avant tout crédit, l'autre ce qui est *déjà arrivé*.

### Mode ARDOISE sur `/anim` — `AnimArdoiseList` Component (v6.2.0.24, #158)

Fichiers : `components/AnimArdoiseList.{jsx,css}` (nouveaux). En question de type `ARDOISE`
(phases `STARTED`/`PAUSED`/`STOPPED`/`REVEALED`), la colonne équipes **bascule automatiquement**
de `AnimTeamCard` vers `AnimArdoiseList` — `AnimTeamCard` reste strictement inchangée pour tous
les autres types de question (SPEEDY, QCM). Filtre équipes à joueur virtuel
(`bumper.IS_VPLAYER`), parité avec `/admin` (#93) — pas "au moins un joueur" comme `displayTeams`.

Affiche les copies (réponses écrites) **en direct** pendant la frappe, une ligne par équipe, dans
l'ordre de première saisie (rang 1/2/3...). Tri et calcul du délai affiché mutualisés avec
`/admin` via `utils/ardoiseOrder.js` (nouveau, extrait à l'identique de `GamePage.jsx`, aucune
règle dupliquée) : `formatArdoiseDelay` et `sortArdoiseEntries`. Copie longue : `overflow-wrap:
anywhere`, **jamais de troncature**.

**Trois états de ligne** (pas cinq — la synchronisation, autrefois envisagée comme un mécanisme
propre à ARDOISE dans une révision antérieure du plan, est intégralement portée par le composant
partagé de #170, sans rien de spécifique à ARDOISE) :

| État | Condition | Rendu |
|---|---|---|
| **A répondu, pas créditée** | Réponse reçue, `awardedTeams[team]` absent | Rang, délai, copie, montant via `calcArdoiseDefaultPoints` (mirror exact de `/admin`) → `"+N pts"`/`"0 pt"` |
| **Créditée** | `awardedTeams[team]` présent | État verrouillé rendu **entièrement** par `AnimCreditControl` (#170) — la liste ne porte aucune logique de crédit ou de verrouillage propre |
| **Sans réponse** | Aucune copie reçue | Pas de rang/délai, "Aucune copie" en pointillés, `amount=null` → seul `"0 pt"` proposé (déjà géré par #170, rien de dupliqué ici) |

**Gestes de crédit visibles uniquement à partir de la phase `REVEALED`** (`showCredit = revealed
|| awarded`) — comme le bouton ARDOISE historique de `/admin`, **écart assumé avec SPEEDY/QCM**
qui autorisent aussi le crédit dès `STOPPED`. Une ligne déjà verrouillée reste affichée quelle que
soit la phase suivante. Ce gate est à la charge de l'**appelant** (`AnimArdoiseList`), pas
d'`AnimCreditControl` lui-même : le composant partagé ne connaît que `team`/`amount`/`awarded`/
`onCredit`, jamais la phase — exactement le même schéma que `creditEnabled` pour SPEEDY/QCM.

Crédit ARDOISE cible **toujours l'équipe entière** (`setTeamPoints` direct, mirror exact de
`/admin`) — jamais un joueur individuel comme peut le faire SPEEDY.

`.anim-ardoise-row` porte le même correctif `flex-shrink: 0` que `.anim-team-card` (#170,
appliqué d'emblée pour éviter la même invisibilité de confirmation de crédit).

### Bande régie (`anim-zone-regie`) — réservée (v6.2.0.15, #166)

Bande pleine largeur en bas de page, hauteur fixe (~42 px), vide, sans interaction, sans état,
sans contrat — emplacement préparé pour la messagerie régie (#167), non implémentée. Signalé pour
que #167 ne prenne pas cet emplacement pour une décision de conception déjà prise (fil persistant
vs toast, par exemple) : c'est un espace vide, retirable pour le coût d'une règle CSS.

### Tenue sans scroll (#166 — nuancé #170 — re-vérifié et étendu à 1024×600 par #171)

`/anim` reste en `overflow: hidden` sur la **page**. Deux zones ont leur propre défilement
**interne**, jugé acceptable car il ne concerne jamais la page entière : la colonne équipes
(`overflow-y: auto`, inchangé depuis #155) et, depuis #171, le bloc central de la conduite
(`.anim-conduct-mid`, L2/L3/L4 — voir §"Zone conduite" ci-dessus). Ce qui ne doit **jamais**
arriver : que L1 ou L5 (les deux extrémités fixes de la conduite) sortent de l'écran.

**La colonne équipes** — le critère #166/F7 ("au moins 6 cartes équipe visibles sans défilement" à
1280×800) reposait en réalité sur le bug `flex-shrink` corrigé par #170 (voir §"`AnimCreditControl`
Component" ci-dessus) : l'affichage semblait tenir sans scroll parce que le contenu débordant était
silencieusement recouvert, pas parce qu'il tenait réellement. Le scroll interne fonctionne
désormais correctement et peut être sollicité en phase créditable avec plusieurs équipes — ce
n'est pas une régression, c'est la correction d'un affichage auparavant corrompu.

**La conduite (#171)** — vérifiée en conditions réelles à **1280×800, 1024×768 ET 1024×600**
(mesures géométriques via CDP `Runtime.evaluate`, pas seulement des captures) : `pageOverflows:
false` aux trois résolutions. Cas de contrôle explicite — une note L4 artificiellement longue
(texte injecté par script, simulant #168) — confirme `l1FullyVisible: true`,
`l5FullyVisible: true`, `pageScrollHeight === pageClientHeight` : le débordement reste
intégralement confiné à `.anim-conduct-mid`, jamais à la page. **1024×600 est donc désormais
vérifié en conditions réelles** (mesures géométriques CDP, dev-frontend,
`_work/handoff/dev-frontend-20260816-194004.md` — QA n'a pas eu besoin de rejouer ce point,
extension Chrome interactive non requise pour une mesure programmatique), levant la réserve
précédemment ouverte sur cette résolution pour la zone conduite — les autres réserves de la série
(flou/QCM_HINT/confirmation pixel/etc., qui nécessitent un œil humain) restent, elles, ouvertes.

## ARDOISE v11.2 — accusés, garde REVEAL et écrans joueur (#246)

Maquettes validées : `docs/mockup/v11.2/ui/` (index : `docs/mockup/INDEX.md`). Contraintes durables :
`docs/mockup/DECISIONS.md`.

### Règle de réception partagée — `utils/ardoiseReceipt.js`

Une seule règle, utilisée par `/admin` et `/anim` : équipes attendues (au moins un VJoueur), équipes
hors ligne (tous leurs VJoueurs déconnectés), équipes reçues (`RECEIVED = true`). Ne pas recalculer
ailleurs.

### `ArdoiseRevealGate` (`components/ArdoiseRevealGate.jsx`)

Motif d'attente, compteur `n/N reçues` (gris « Saisie en cours » pendant `STARTED`), légende des icônes hors
`STARTED`. L'icône de réception par équipe est `ArdoiseReceiptIcon` (même fichier, à gauche du texte) :
✓ vert reçue, ⏳ en attente, ⚠ orange hors ligne, glyphe grisé « non confirmée » après un REVEAL forcé
(`title` et `aria-label` portent le libellé), bouton **« Révéler quand même… »**. Le bouton ouvre une confirmation (`role="dialog"`,
« Attendre » / « Révéler quand même »). Seule la confirmation envoie `REVEAL {FORCE: true}`.
Utilisé par `GamePage` (zone ARDOISE, aussi en PAUSED) et `AnimConductPanel` (RÉPONSE en `off`
avec sous-libellé « en attente »). `AnimArdoiseList` affiche les mêmes icônes et la légende à côté du
compteur.

- Garde active dès que `phase` vaut `STOPPED` ou `PAUSED`, sans dépendre de `question.STATUS`.
- `REVEAL_REFUSED` reçu : le motif s'affiche et « Révéler quand même… » est proposé (cas de course).
- « non confirmée » : glyphe grisé sur l'icône d'une équipe révélée sans accusé (libellé dans l'infobulle).

### Hook `useWebSocket.js` (v11.2)

| Export | Rôle |
|--------|------|
| `sendClientTrace(kind, extra)` | Émet un `CLIENT_TRACE` (diagnostic, hors état du jeu) |
| `ardoiseFinalAck {questionId, hash}` | Accusé de réception pour la tablette |
| `revealRefused {reason, pending}` + `clearRevealRefused` | Refus de garde |
| `revealAnswer(force)` | `FORCE` envoyé seulement si `force === true` strict |

### Tablette — `VPlayerPage.jsx` et `ArdoiseKeyboard.jsx`

- Saisie : envoi immédiat du premier caractère, puis au plus une fois toutes les **200 ms**, avec le
  dernier état toujours envoyé. Annulé au démontage.
- Sortie de `STARTED` : `ARDOISE_FINAL` avec le texte affiché au gel du clavier, renvoi chaque seconde
  jusqu'à l'accusé valide, au plus 30 envois par liaison. Une page montée après le STOP
  n'envoie aucun final (même si elle réaffiche son brouillon). Une page montée en cours de question, sans texte restauré, sans saisie et sans avoir vu le départ de la question, n'en envoie pas non plus : l'animateur doit forcer.
- Brouillon : `utils/vplayerSession.js` (`vplayer_ardoise_draft` en `sessionStorage`, propre à l'onglet).
  Restauré au rechargement tant que la question ne change pas, effacé au changement de question ou
  NEW_GAME.
- `ArdoiseKeyboard` reçoit une prop `overlay {tone, prefix, spin, text}` décidée par la page. Clavier
  verrouillé et vide : « Aucune réponse ». Au-delà de 2 000 caractères, les touches qui ajoutent un
  caractère sont inactives ; ⌫ et ✕ restent actifs.
- Messages d'état (maquette `vplayer_ardoise_keyboard__final_ack`) : « Envoi de votre réponse… »,
  « ✓ Réponse reçue », « ✓ Reçu — aucune réponse écrite », « ⚠ Connexion perdue — … », « ⏸ Jeu en pause ».
  Aucune invitation à continuer ou à écrire hors saisie.
- Empreinte : `utils/fnv1a.js` (FNV-1a 32 bits, UTF-8). Doit reproduire les vecteurs de
  `contracts/websocket-actions.md`.
- Pull-to-refresh : désactivé sur la page joueur uniquement (`VPlayerPage.css`,
  `overscroll-behavior-y: none`).

### Écrans de session joueur (v11.2)

| Écran | `data-testid` | Déclencheur | Comportement |
|-------|---------------|-------------|--------------|
| Onglet périmé | `vplayer-stale-tab` | Session stockée ≠ l'ID de cet onglet | Aucune émission. « …Fermez cet onglet et utilisez l'autre. » |
| Session ouverte ailleurs | `vplayer-duplicate-session` | `PLAYER_EVICTED DUPLICATE_SESSION` | Rien effacé. Bouton « Reprendre ici » (renvoie `PLAYER_CONNECT`) |

`clearOwnVPlayerSession(ownId)` n'efface `vplayer_*` que si l'ID stocké est celui de l'onglet. Le
repli par nom a été supprimé (`VPlayerPage`, `EnrollPage`).

## ScoresPage et correction cachée — TV et tablettes (v11.2, #252)

Maquette validée : `docs/mockup/v11.2/ui/admin_scores__free_points_tv_toggle.html`.

**`pages/ScoresPage.jsx` (admin)** :
- `FREE_LIMIT = 999`, `FREE_ERROR = 'Entier de −999 à 999'` (`role="alert"`). `parseFreeAmount` refuse 0 et les valeurs hors bornes.
- Interrupteur `role="switch"` + `aria-checked`, libellé « 📺 Afficher sur la TV » : **état de page**, `true` à chaque montage (non sauvegardé).
- Marque `silent-mark` (🔇) sur les boutons ; section « Dernières attributions » (5 entrées, même source que `/history`) avec « 0 pt » pour un crédit nul.
- Le hook n'envoie `DISPLAY` que si `options.display === false`. La page de jeu n'envoie jamais `DISPLAY`.

**`pages/PlayerDisplay.jsx` (TV) et VJoueur** :
- `hiddenScoreChange(key)` compare `GameState.SCORE_CHANGE.SEQ` au dernier `SEQ` traité **par effet** (`ranking`,
  `players`, `celebration`).
- Un nouveau `SEQ` avec `DISPLAY === false` supprime la surbrillance, la montée de rang, le « +X pts » et la célébration.
  La référence des scores est mise à jour, donc la hausse visible suivante n'anime que sa propre différence.
- Même `SEQ` rediffusé : aucun effet. Sans `SCORE_CHANGE` (ancien serveur) : comportement actuel.
- Aucune modification de mise en page : la TV reste statique.

## Éditeur de manches, jeu et anim (v11.2, #245)

Maquettes validées : `docs/mockup/v11.2/ui/admin_questions_list__rounds_entractes_delete_choice.html` (éditeur) et
`docs/mockup/v11.2/ui/game_round_indicator__admin_anim_tv_next_entracte.html` (jeu, anim, TV).

**Éditeur (`QuestionsPage.jsx`, `RoundGroup.jsx`, `RoundDeleteDialog.jsx`, `utils/questionOrder.js`, `utils/roundsEdit.js`)** :
- Groupes de manches repliables ; l'état replié est mémorisé par navigateur (`localStorage` `buzz.rounds.collapsed`) ; bouton « Tout replier ».
- Réordonner : ▲▼, « Déplacer vers… », glisser-déposer (questions et manches). Le glisser-déposer HTML5 n'est pas testé en navigateur réel.
- Création de manche : nom et case « entractes » cochée (crée « Début / Fin de la manche »).
- « + Question », en pied de chaque manche (`RoundGroup.jsx`), ajoute à la fin de cette manche. Une question créée avec le formulaire « Nouvelle Question », champ « Manche » laissé sur « Sans manche » (visible seulement s'il existe des manches), est ajoutée à la fin de « Sans manche ».
- Changer la manche d'une question existante (champ « Manche ») envoie `ROUNDS_UPDATE` après enregistrement. L'affichage est optimiste jusqu'à la confirmation du serveur.
- Suppression : fenêtre `RoundDeleteDialog` avec le focus sur « Conserver », Échap ferme, Tab reste dans la fenêtre. Choix : Conserver (`KEEP`) ou Supprimer aussi (`DELETE`). Pour une manche vide, seul « Supprimer la manche » est proposé (`KEEP`).
- Sans manche, le glisser-déposer et « Mélanger » restent sur `REORDER_QUESTIONS` (comportement v11.1). Avec des manches, ils passent par `ROUNDS_UPDATE`, et le mélange se fait dans chaque groupe.

**Admin, page de jeu (`GamePage.jsx`)** : « À suivre : #id texte » pour une question, « À suivre : 🎬 titre » (violet) pour une entracte,
pastille « → Manche i · nom » si la suivante ouvre une autre manche, « Fin du quiz » sans bouton. Les titres de manche sont repliables, avec « n/m jouées ».
Les entractes sont en italique et se lancent par clic.

**Anim (`AnimNextButton`, `AnimPage`, `AnimConductPanel`)** : « Question suivante » + #id texte ; « Manche suivante : nom » (orange, quand `NEW_ROUND`) ;
« Lancer l'entracte » (violet) ; pendant une entracte, « 🎬 Entracte en cours » et « Terminer l'entracte » (`ENTRACTE_SET{ACTIVE:false}`, jamais `true`).
Pastille « Manche 2/3 · nom · 3/5 » (« · entracte » si la position vaut 0 ; « Sans manche · 2/4 » sans manche).

**TV (`PlayerDisplay.jsx`)** : pastille `tv-round-pill` si `ROUND_INDEX > 0` ; titre `tv-round-title` pendant le READY de la première question d'une manche (`FIRST_OF_ROUND`), dans la bande du chrono (`top: 6.2vh`, `max-width: 32vw`, à gauche, sous la pastille), et non plus centré à 12vh, hors de la zone question.
Positions absolues, `overflow: hidden`, ellipsis : la TV reste statique, sans défilement. Pas de pastille sur le VJoueur, ni pour une entracte.
Le rendu sur une vraie TV 16:9 reste à valider à l'œil.

## Bloc d'attribution compact et niveau joueur (v11.2, #254)

Maquettes validées : `docs/mockup/v11.2/ui/admin_game_award__compact_block_hints_toggle.html` (remplace
`compact_block_penalty`) et `docs/mockup/v11.2/ui/admin_game_award__team_or_player_level_hints_toggle.html`.

- **Niveau** : `resolveAwardLevel(question)` (`utils/pointsAward.js`) donne `TEAM` ou `PLAYER`. Niveau équipe : cases dans
  l'en-tête des cartes, lot `TEAM_POINTS_BATCH`. Niveau joueur : cases sur les lignes de joueurs, lot `BUMPER_POINTS_BATCH`.
- **Champ « Points »** : unifié, en tête de la colonne Équipes, éditable en REVEALED. Il n'y a plus de montant propre au bloc.
- **`TeamAwardBar`** : ligne 1 = source du montant ; ligne 2 = « Tout sélectionner / Tout désélectionner » (icônes, `aria-label`)
  et le bouton. Le libellé du bouton dépend du montant : « Attribuer les points (N) » ou « Appliquer les pénalités (N) »
  (rouge). Une raison de blocage s'affiche sous le bouton (ex. « Aucune pénalité définie pour cette question »).
- **Commutateur « Tenir compte des indices »** : `role="switch"`, nom accessible « Tenir compte des indices ». Visible seulement
  pour un QCM avec indices révélés et un montant positif. Activé par défaut ; réarmé à chaque question ou phase.
- **`QcmAnswerPicker`** : un clic sur une réponse sélectionne les équipes ou joueurs de cette réponse (hors déjà crédités). Le
  champ reprend la base (bonne réponse) ou la pénalité de la question (mauvaise réponse).
- **Grisage** : une équipe créditée est grisée « ✓ déjà créditée ». Un joueur crédité à titre individuel affiche « ✓ déjà crédité ±N » (`TeamCard`). Les joueurs d'une équipe créditée au niveau équipe sont
  grisés « ✓ équipe déjà créditée ». Le résultat d'un lot joueurs indique « N joueurs ignorés (équipe déjà créditée) ».
- **Éditeur de question QCM** : champ « Pénalité mauvaise réponse ». Saisie de 0 à 100, le signe − est appliqué (valeur stockée
  entre −100 et 0). 0 = aucune pénalité, valeur par défaut. Le champ n'apparaît que pour les QCM (et pas pour MEMOTION).

## Attribution groupée — TeamAwardBar, QcmAnswerPicker, TeamCard (v11.2, #244/#251)

Maquette validée : `docs/mockup/v11.2/ui/admin_game_team_award__selection.html`. Affichée sur `/admin` (`GamePage`)
après le REVEAL. La variante animateur n'est pas livrée en v11.2.

| Composant | Rôle |
|-----------|------|
| `TeamAwardBar` (`components/TeamAwardBar.jsx`) | Aucun champ de montant : le montant est le champ « Points » de la page. Ligne 1 : N sélectionnés et source du montant, commutateur « Indices » s'il est visible ; ligne 2 : icônes « Tout sélectionner / Tout désélectionner » et bouton « Attribuer les points (N) » (« Appliquer les pénalités (N) », rouge, si négatif ou nul après une mauvaise réponse). Désactivé à N = 0 et pendant l'envoi. Raison de blocage affichée en texte sous le bloc (`role="status"`, classe `award-reason`). Le montant est borné à ±999 (`AWARD_LIMIT`) |
| `QcmAnswerPicker` (`components/QcmAnswerPicker.jsx`) | Les quatre réponses QCM cliquables ; `teamCounts[clé]` = nombre d'équipes ayant donné la réponse, ou de joueurs au niveau joueur (prop `unit`). Marque « ✓ bonne réponse » |
| `TeamCard` (`components/TeamCard.jsx`) | Case à cocher (`selectable`, `selected`) ; `awardedInfo` = `{POINTS}` si l'équipe est dans `AWARDED_TEAMS` : case désactivée, classe `award-done`, mention « ✓ déjà créditée ±N » |

Logique dans `GamePage.jsx` :
- `pickQcmAnswer(color)` : sélection = équipes de cette réponse **hors `awardedTeams`** ; montant = points de la
  question (bonne réponse) ou −1 (mauvaise) ; `awardSource` le dit à l'animateur.
- `changeAwardAmount` : modifie le montant et passe `awardEdited` à vrai, sans changer la sélection.
- `giveAwardPoints()` : appelle `teamPointsBatch(QUESTION.ID, entries)` (`useWebSocket.js`). Si la WebSocket est
  fermée, « Connexion perdue — réessayez. ». Garde de **8 s** (`awardGuardRef`) : sans réponse, le bouton se
  réactive avec « Pas de réponse du serveur — réessayez. ».
- Réducteur `teamPointsBatchResult` (`TEAM_POINTS_BATCH_RESULT`) : le résultat est traité **à son arrivée, même
  après la garde** (il annule la garde). Accepté : toast « ✓ … », sélection vidée. Refusé `UNKNOWN_TEAM` : la
  sélection retire les équipes inconnues. Autres refus : « Attribution refusée : … ».
- `awardedTeams` vient de `AWARDED_TEAMS`, reçu désormais aussi par `/admin` (#244/#251).

## Menu Préparation, LaunchGameHost et verrou (v11.2, #253)

- **Entrée « 🚀 Lancer la partie »** dans le groupe Préparation (`NavGroupMenu.jsx`, `Navbar.jsx`) : en ligne sur les
  grands écrans, dans le menu unique sur les écrans étroits. Toutes phases. Si la popup est ouverte sur un autre poste :
  `aria-disabled` et infobulle « Popup … déjà ouverte sur un autre poste » (`LOCKED_BY_OTHER_TITLE`).
- **`LaunchGameHost`** (`components/LaunchGameHost.jsx`), monté sur les routes admin (`App.jsx`) :
  - **Ouverture** : envoie `LAUNCH_LOCK OPEN`, puis attend au plus 1 s que `LAUNCH_LOCK.OWNER` égale sa connexion
    (`connectionId`, lu dans `MSG.CLIENT_ID` de `HELLO_ACK`). Sans confirmation sous 1 s, la popup ne s'ouvre pas et affiche un message d'erreur.
  - **Popup** : rendue par portail sur `document.body` (plein écran). Renouvellement `OPEN` toutes les 15 s.
  - **Fermeture** : `CLOSE` à l'annulation, à Échap, après un lancement réussi, à `pagehide` (fermeture ou navigation), et au démontage de l'hôte (changement de route). Un verrou orphelin (verrou à notre nom sans popup ouverte, p. ex. réponse arrivée après l'attente de 1 s) est aussi fermé.
  - **Verrou perdu popup ouverte** : message « La fenêtre a expiré (plus de 45 s sans signe de vie de ce poste) :
    rouvrez « Lancer la partie » », confirmation désactivée.
  - **Entracte** : message « Impossible pendant une entracte : sortez d'abord de l'entracte. » (barre, haut droite) ;
    aucun `OPEN` envoyé.
  - **Refus serveur** (`LAUNCH_LOCK_REFUSED`, `NEW_GAME_REFUSED`) : textes de `LaunchGameDialog.jsx` :
    « Lancement refusé par le serveur : impossible pendant une entracte. Sortez d'abord de l'entracte. » (`ENTRACTE_ACTIVE`) ;
    « Lancement refusé par le serveur : une autre fenêtre « Lancer la partie » est ouverte sur un autre poste. » (`LAUNCH_IN_PROGRESS`) ; « Lancement refusé : supprimer les joueurs des tablettes exige de remettre les scores à zéro. » (`PLAYERS_REQUIRE_SCORES`). Le verrou tenu ailleurs (`LOCKED_BY_OTHER`) affiche un toast de l'hôte : « Une fenêtre « Lancer la partie » est déjà ouverte sur un autre poste. ».
- **Autres postes** : bandeau « 🔒 Lancement d'une nouvelle partie en cours sur un autre poste : actions de jeu
  suspendues. » sous la barre admin. Page de jeu : START, STOP, PAUSE, REPONSE, sélection de question, clics sur les
  équipes et les joueurs, et boutons d'attribution désactivés avec le motif.
- **Anim** : bandeau équivalent, gestes de conduite de la première ligne éteints (« suspendu »), et toast local sur
  `ACTION_REFUSED` (`AnimPage`).
- **TV et VJoueur** : aucun changement.

## LaunchGameDialog — popup « Lancer la partie » (v11.2, #243)

Maquette validée : `docs/mockup/v11.2/ui/admin_new_game__purge_popup_details.html`. Composant
`components/LaunchGameDialog.jsx` (CSS `LaunchGameDialog.css`), monté par `LaunchGameHost` (#253) : plus de bouton sur la page de jeu ni sur le Backstage.

- Quatre cases : **Scores** et **Questions** cochées par défaut ; **Joueurs des tablettes** et **Équipes**
  décochées.
- « Joueurs des tablettes » coche et verrouille « Scores » (`disabled`, note explicative).
- Compteurs affichés depuis l'état reçu (`getLaunchCounts`) : équipes, joueurs, joueurs de tablette connectés,
  questions jouées sur le total.
- Bouton : « Lancer la partie », ou « Lancer sans rien effacer » si aucune case n'est cochée. Envoi désactivé
  (`sent`) après le premier clic.
- Avertissements : « Dans tous les cas : la question en cours s'arrête. » et, si une question tourne, « ⚠ Une
  question est en cours : elle sera interrompue. ».
- `NEW_GAME_REFUSED` (`newGameRefused`, réducteur de `useWebSocket.js`) : la popup reste ouverte et affiche le
  motif : `PLAYERS_REQUIRE_SCORES` (« Lancement refusé : supprimer les joueurs des tablettes exige de remettre les
  scores à zéro. ») ou `ENTRACTE_ACTIVE` (« Impossible pendant une entracte : sortez d'abord de l'entracte »).
- **Garde de 5 s** (`NO_RESPONSE_DELAY_MS`) : sans confirmation, la popup se débloque et affiche « Pas de réponse du
  serveur — réessayez. ». Si la WebSocket est fermée à l'envoi : « Connexion perdue — réessayez. ».
- **Fermeture** : la popup se ferme sur le lancement observé (phase passée à `NEW_GAME`, ou données renouvelées si la
  phase valait déjà `NEW_GAME` à l'envoi). Une réponse **tardive**, arrivée après la garde de 5 s, ferme aussi la popup :
  un second « Lancer » ne rejoue pas un `NEW_GAME`.
- Joueurs des tablettes : libellé « N inscrits, M connectés » (compteurs `vplayers` et `vplayersConnected`).
- `newGame(options)` (`useWebSocket.js`) envoie toujours les quatre champs.

## Page Équipes — verrou pendant une question (v11.2, #249)

Maquette validée : `docs/mockup/v11.2/ui/admin_teams__lock_during_question.html`.

- `TeamsPage` : quand `gameState.TEAMS_LOCKED` est vrai, le champ de nom et le bouton ✕ sont `disabled`,
  avec une infobulle (`title`, `aria-describedby`) et un bandeau `role="status"` ; une icône 🔒 apparaît sur
  l'équipe. La garde reste aussi dans `handleRenameTeam` et `handleDeleteTeam`.
- Renommage : `handleRenameTeam` envoie `{ ...teams[ancienne], NAME: nouvelle }` sous la nouvelle clé.
- Refus (`TEAMS_UPDATE_REFUSED`, réducteur `teamsUpdateRefused` + `clearTeamsUpdateRefused`) : message
  `role="alert"` « Renommage refusé : une question est en cours. » (ou « Suppression refusée… »). Les champs sont
  remontés au nom d'origine.
- Identité d'équipe pour l'ARDOISE : `utils/ardoiseOrder.js` lit `team.name` (la clé) avant `team.NAME`.

## Grille ARDOISE adaptative — TV, REVEAL (v11.2, #250)

Maquette validée : `docs/mockup/v11.2/ui/tv_ardoise_reveal__adaptive_grid.html`. Implémentée dans
`PlayerDisplay.jsx` (`.ardoise-*`) et `utils/ardoiseTvLayout.js`. Plus de plafond à 8 équipes : toutes les
équipes sont affichées, sans défilement.

| Équipes | Rangées | Colonnes | Lignes de réponse |
|---------|---------|----------|-------------------|
| 1 à 5 | 1 | N | 2 |
| 6 à 12 | 2 | ⌈N/2⌉ | 2 |
| 13 à 16 | 2 | ⌈N/2⌉ | 1 |
| 17 et plus | 3 | ⌈N/3⌉ | 1 |

- Grille : `overflow: hidden`, `minmax(0, 1fr)`, `min-height: 0`. Variables `--cols`, `--rows`, `--lines`,
  `--fh`, `--fa` posées sur la grille. Polices proportionnelles à la largeur d'une carte.
- Réponse coupée par `-webkit-line-clamp: var(--lines)` (« … »). Le texte complet reste dans `title`.
- `-webkit-box` remplace le centrage flex : la réponse est en haut de la carte, comme dans la maquette.

## Layout GamePage (Admin) - v2.12.0

Layout avec timer pleine largeur + 3 colonnes harmonisées :
```
| Timer (pleine largeur, 95%)                    |  ligne 1
|------------------------------------------------|
| Questions | Contrôles + Aperçu TV | Équipes    |  ligne 2
| 280px     | 1fr (flexible)        | 280px      |
```

- **max-width** : 1800px (pour exploiter les grands écrans)
- **Breakpoints** : 1600px (250px), 1400px (220px), 1200px, 768px
- **Colonnes harmonisées** : Questions et Équipes ont la même largeur

**Responsive breakpoints:**
- `>1600px`: 3 columns (280px / 1fr / 280px)
- `1400-1600px`: 3 columns (250px / 1fr / 250px)
- `1200-1400px`: 3 columns (220px / 1fr / 220px)
- `768-1200px`: 2 columns (questions + controls / teams)
- `<768px`: 1 column (stacked)

## Affichage TV - Contrainte IMPORTANTE

**L'affichage TV (`/tv`) est STATIQUE et ne permet PAS de scroll.**
Toutes les vues TV doivent tenir entièrement à l'écran sans défilement :
- Utiliser `overflow: hidden` (jamais `auto` ou `scroll`)
- Dimensionner avec des unités viewport (`vh`, `vw`, `%`)
- Utiliser `flex` avec `min-height: 0` pour permettre le rétrécissement
- Limiter le contenu visible (ex: top 3, max 6 catégories)

### Vues TV disponibles (v2.34.0)

| Vue | Action REMOTE | Description |
|-----|---------------|-------------|
| JEU | `GAME` | Question, timer, réponses QCM |
| EQUIPES | `SCORE` | Podium des équipes (top 3) |
| JOUEURS | `PLAYERS` | Liste des joueurs par équipe |
| PALMARES | `PALMARES` | Classement par catégorie (grille 3x2, max 6 catégories) |

### PlayerDisplay 4-Zone Layout (v2.11.1)

Layout vertical en 4 zones avec hauteurs fixes pour l'affichage TV (/tv) :
- **Zone 1 - Timer** : 100px hauteur fixe, centré en haut
- **Zone 2 - Question** : 80px hauteur fixe, texte de la question
- **Zone 3 - Media** : flex: 1, remplit l'espace restant, image centrée
- **Zone 4 - Answers** : 120px hauteur fixe, `margin-top: auto` (aligné en bas)

**Timer couleur synchronisée :**
- Vert (`--success`) : > 50% du temps restant
- Orange (`--warning`) : 25-50% du temps (urgent)
- Rouge (`--error`) : < 25% du temps (critique)

**Affichage des phases de jeu (v2.40.0) :**

| Phase | Affichage TV | Description |
|-------|--------------|-------------|
| PREPARE | "NOUVELLE QUESTION" | Centré à l'écran, pas de catégorie |
| READY | Icône catégorie + Nom (fond coloré) | Grande icône animée (pulsante) |
| COUNTDOWN | Catégorie en haut + Décompte au centre | Animation de la catégorie du centre vers le haut |
| STARTED | Question + Média + Réponses | Affichage normal du jeu |

### Panneau ARDOISE - Grille Responsive (v5.8.2)

Affichage des réponses ARDOISE en grille responsive sur la page d'administration (GamePage).

**Disposition en grille :**
- **Conteneur** : `display: grid` avec `grid-template-columns: repeat(auto-fill, minmax(178px, 1fr))`
- **Auto-fill** : Génère automatiquement le nombre de colonnes selon la largeur disponible
- **Largeur minimale** : 178px par cellule (optimisé pour lisibilité rang + texte réponse)
- **Gap** : Espacements uniformes entre cellules

**Réduction de hauteur observée :**
- 6 équipes → 2 rangées (au lieu d'une colonne verticale précédente)
- 16 équipes → 4 rangées (gain significatif de hauteur du panneau)

**Rang (classement) :**
- **Affichage** : En-tête de chaque cellule avec fond plein (`rgba(99, 102, 241, 0.9)`)
- **Texte** : Blanc, taille légèrement augmentée pour lisibilité
- **Première réponse** : Encadrée visuellement avec bordure + `box-shadow` inset accentués
- **Données** : Rang issu du tri chronologique (#117) des arrivées de réponses

**Texte de réponse :**
- **Sans troncature** : `overflow-wrap: anywhere` permet le retour à la ligne intégral
- **Longues chaînes** : Même sans espaces, se distribuent sur plusieurs lignes sans déborder
- **Alignement vertical** : `.ardoise-answer-text-row` en `align-items: flex-start` pour que le bouton d'attribution reste ancré en haut

**Délai** : Conservé depuis #117, format milliseconde non modifié — visible dans le texte réponse

## VPlayer - Joueurs Virtuels (v2.45.0)

Permet aux joueurs de buzzer depuis leur smartphone en scannant un QR Code.

**Workflow :**
1. Admin ouvre `/anim/teams` → Zone "Inscriptions" → "Lancer Inscriptions"
2. QR Code s'affiche sur `/tv`
3. Joueurs scannent → arrivent sur `/` → saisissent pseudo → redirigés vers `/player`
4. Admin ferme inscriptions → QR Code disparaît, joueurs voient page d'attente
5. Joueurs sur `/player` peuvent buzzer pendant les questions
6. Si admin supprime un joueur → détection automatique → redirection vers `/`

**Page d'inscription (`/` - EnrollPage) :**
- Fond blanc pour lisibilité
- Si inscriptions fermées : "En attente de l'ouverture des inscriptions..."
- Formulaire : pseudo (2-20 caractères) + bouton "Rejoindre"
- Reconnexion auto : si joueur existe côté serveur → redirige vers `/player`
- Stockage localStorage : `vplayer_name`, `vplayer_session`

**Page de jeu (`/player` - VPlayerPage) :**

Layout responsive en 4 zones avec badges permanents non-intrusifs.

**BuzzButton États visuels :**

| Phase | Texte | Couleur | État |
|-------|-------|---------|------|
| NOT_ASSIGNED | "En attente..." | Gris | disabled |
| STOPPED | "En attente de question" | Gris | disabled |
| PREPARE | "Préparation..." | Orange | disabled |
| READY / COUNTDOWN | "Prêt !" | Cyan | disabled |
| STARTED | "BUZZ !" | Vert | active |
| PAUSED | "Déjà buzzé" | Bleu | disabled |

**Retour haptique :**
- Vibration 100ms au clic (si `navigator.vibrate` supporté)
- Animation visuelle pressing (300ms scale)

**Protection MEMORY :**
- Questions MEMORY ne peuvent pas être buzzées par VPlayers
- `engine.go:ProcessButtonPress()` ignore les buzz si TYPE="MEMORY"

**Actions WebSocket VPlayer :**
| Action | Direction | Description |
|--------|-----------|-------------|
| SHOW_QR_CODE | Admin→Server | Démarre enrollment |
| HIDE_QR_CODE | Admin→Server | Arrête enrollment |
| PLAYER_CONNECT | VPlayer→Server | Demande d'inscription |
| PLAYER_CONNECTED | Server→VPlayer | Inscription réussie |
| PLAYER_REJECTED | Server→VPlayer | Inscription refusée |
| ENROLLMENT_UPDATE | Server→All | Mise à jour compteur |

## Fonctionnalités UI

### Statuts des questions (couleurs)

| Statut | Couleur bordure | Fond | Apparence |
|--------|-----------------|------|-----------|
| AVAILABLE | Vert | Vert clair | Normal |
| STARTED | Orange | Orange clair | Normal |
| STOPPED | Rouge | Rouge clair | Normal |
| REVEALED | Gris | Gris | Compact (image/réponse masquées, opacité 50%) |

### Timer Phase Badges (v2.10.0)

Pastilles colorées indiquant l'état du jeu dans le composant Timer :
- **ARRET** (STOPPED) : Rouge (`--error`)
- **PREPARATION** : Orange (`--warning`)
- **PRET** : Cyan (`--accent-cyan`)
- **EN COURS** : Vert (`--success`)
- **PAUSE** : Bleu (`--primary-500`)
- **REPONSE** (REVEALED) : Gris (`--gray-400`)

### Points Animation (v2.12.0)

Animation visuelle quand des points sont ajoutés :
- **Confetti** : Particules avec la couleur de l'équipe
- **Animation flottante** : Nom de l'équipe + "+X pts" au centre de l'écran
- **Durée** : 2.5 secondes puis disparition
- **Vue JOUEURS** : Animation sur la ligne du joueur (scale + couleur verte)

### Debug Features (v2.12.0)

Fonctionnalités de test pour l'admin :
- **Ctrl+clic sur joueur** : Simule un appui buzzer (pendant STARTED/PAUSED)
- **Ctrl+clic sur question** : Force l'état READY sans attendre les PONGs

### Waiting States (v2.12.0)

États visuels pour équipes/joueurs :
- **PREPARE/READY** : Grisés jusqu'à réception du PONG
- **STARTED/PAUSED** : Grisés jusqu'au buzz
- **Après buzz** : Visibilité restaurée avec couleur d'équipe

### Question Reordering (v2.7.0)

Drag and drop pour réordonner les questions :
- **Interface** : Glisser-déposer les cartes de questions dans QuestionsPage
- **Poignée** : Icône sur chaque carte pour indiquer le drag
- **Feedback visuel** : Opacité réduite pendant le drag, bordure pointillée sur la cible
- **Persistance** : Champ `ORDER` dans chaque `question.json`
- **Tri** : Questions triées par `ORDER` si disponible, sinon par `ID`

### Teams Page - Drag & Drop (v2.5.0)

Interface de gestion des équipes avec drag & drop :
- **Gauche** : Grille des équipes (zones de dépôt)
- **Droite (320px)** : Joueurs non assignés
- **Drag & Drop** : Glisser un joueur sur une équipe pour l'assigner
- **Désassigner** : Glisser vers la zone "non assignés"

### Couleurs de Réponse (v2.5.0)

Chaque joueur peut avoir une couleur de réponse pour le mode QCM :
- **Couleurs disponibles** : Rouge (A), Vert (B), Jaune (C), Bleu (D)
- **Sélection** : Uniquement quand le joueur n'est PAS assigné à une équipe
- **Affichage** : La couleur devient le fond de l'avatar du joueur
- **Champ** : `ANSWER_COLOR` dans le modèle Bumper

### QCM Team Badges (v2.16.0)

Pastilles d'équipes sur les réponses QCM pendant STOPPED/REVEALED :
- **Affichage** : Pastilles colorées sur chaque réponse QCM montrant quelles équipes ont répondu
- **Couleur** : Couleur de l'équipe (pas la couleur de la réponse QCM)
- **Taille dégradée** : 70% (première) à 40% (dernière) de la taille de base (60px)
- **Tri** : Par temps de réponse (plus rapide = plus grand, à gauche)

### Media Answer (v2.14.0)

Support des images de réponse distinctes de l'image de question :
- **MEDIA** : Image affichée pendant les phases STARTED et PAUSED
- **MEDIA_ANSWER** : Image de réponse qui REMPLACE MEDIA pendant la phase REVEALED
- **Effet visuel** : Cadre vert pulsant autour de l'image de réponse pendant REVEALED
- **Thumbnails** : Vignette de l'image réponse affichée en bas à droite des cartes questions

### CategoryBalance Component (v2.23.0)

Visualisation de l'équilibre des catégories sur la page Questions :
- **Affichage** : Barre horizontale avec toutes les catégories représentées
- **Données par catégorie** : Nombre de questions, Total des points
- **Code couleur** :
  - <= 25% écart : Vert (Équilibré)
  - 25% - 50% écart : Orange (Attention)
  - > 50% écart : Rouge (Déséquilibré)

### History Page (v2.20.0)

Page d'historique des événements de jeu :
- **Route** : `/history-page`
- **Endpoint API** : `GET /history` retourne `[]GameEvent`
- **Fonctionnalités** :
  - Événements groupés par question (ordre chronologique)
  - Vue collapsible : clic sur l'en-tête pour ouvrir/fermer
  - Boutons "Tout ouvrir" / "Tout fermer"
  - **Vue réduite** : Résumé des points par équipe et par joueur (badges colorés)
  - **Vue détaillée** : Tableau avec Heure, Équipe, Joueur, Temps, Points

**Note v11.2 (#249)** : `TEAM_DELETED` (événement d'audit de suppression d'équipe) est filtré au chargement
(`HistoryPage.jsx`) : pas de groupe « Question #unknown », pas de ligne à 0 point, pas de compteur. L'événement
reste dans `history.json` et dans la réponse de `GET /history`.

### Logs Page (v2.42.0)

Page de visualisation des logs serveur en temps réel :
- **Route** : `/admin/logs` et `/anim/logs`
- **Fonctionnalités** :
  - Affichage temps réel des logs via WebSocket dédiée
  - Filtrage par niveau : DEBUG (gris), INFO (blanc), WARN (orange), ERROR (rouge)
  - Filtrage par composant : App, Engine, HTTP, WebSocket, TCP, UDP
  - Recherche avec debounce 300ms et highlight des termes
  - Auto-scroll intelligent (pause au scroll manuel, reprise en bas)
  - Export des logs filtrés au format `.log`

## WebSocket Messages

Le hook `useWebSocket.js` gère la communication :

| Message reçu | Données | Utilisation |
|--------------|---------|-------------|
| UPDATE | `{GAME, teams, bumpers}` + VERSION | État du jeu + version serveur |
| QUESTIONS | `{questions}` + FSINFO + VERSION | Liste questions + espace disque |
| CLIENTS | `{ADMIN_COUNT, TV_COUNT, VPLAYER_COUNT}` | Compteurs clients connectés |
| BACKGROUND_CHANGE | `{INDEX}` | Index de l'image de fond courante (synchronisé) |

## CSS Specificity & Layout Fixes (v2.32.0)

**Problème résolu** : Conflits CSS entre GamePage.css et TeamsPage.css sur les mêmes classes `.teams-grid` et `.team-card`.

**Solution - Sélecteurs spécifiques** :
Les styles de GamePage utilisent des sélecteurs plus spécifiques pour éviter que TeamsPage.css ne les écrase :

```css
/* GamePage.css - Sélecteurs spécifiques à la page Jeu */
.game-page .teams-grid { display: flex; flex-direction: column; ... }
.game-page .teams-grid .team-card { overflow: visible; flex-shrink: 0; ... }
.game-page .team-card .team-buzzers { display: flex !important; ... }
.game-page .team-card .buzzer-mini { display: flex !important; ... }
```

---

## Architecture v7.0.0 — Délégation L2/L3 par hôte et sevrage de `phase` (#184, #185)

### Vocabulaire et contexte

L'architecture de v7.0.0 introduit deux concepts clés :

1. **Hôte** : ce qui fait tourner une manche d'un type. Deux hôtes existent :
   - **Hôte question** : le cycle `GamePhase` classique (`PREPARE`, `READY`, `STARTED`, `REVEALED`…)
   - **Hôte carte MEMOTION** : la sous-machine `MEMOTION_SUBPHASE` (`MEMORIZE`, `GRID`, `SELECTED`, `QUESTION`, `REVEAL`)

2. **Délégation par type** : dispatcher sur le **type du contenu actif** (type de question OU type de carte active) pour monter le composant d'affichage et d'édition approprié.

### Délégation L2/L3 généralisée par hôte

#### Avant v7.0.0

Composants et éditeurs pivotaient sur la **phase** ou le **type de question direct** :

```jsx
// AnimConductPanel.jsx — L2 et L3 pivotaient sur des conditions de phase
export function AnimConductPanel({ gameState }) {
  const question = gameState.question;
  
  // L2 : gestes du mode — branche sur phase unique
  let modeGestures = null;
  if (gameState.MEMOTION_SUBPHASE === 'SELECTED') {
    modeGestures = <AnimMotionActions subphase="SELECTED" />;
  }
  
  // L3 : contenu de la question — branche sur type
  let questionContent = null;
  if (question?.TYPE === 'QCM') {
    questionContent = <AnimQcmOptions answers={question.QCM_ANSWERS} revealed={phase === 'REVEALED'} />;
  } else if (question?.TYPE === 'MEMORY') {
    questionContent = <AnimMemoryGrid phase={phase} />;
  } else if (question?.TYPE === 'MEMOTION') {
    questionContent = <AnimMotionGrid subphase={gameState.MEMOTION_SUBPHASE} />;
  }
  
  return (
    <div>
      <L1>...</L1>
      {modeGestures}
      {questionContent}
    </div>
  );
}
```

**Problèmes** :
- Composants de type reçoivent `phase` directement
- Deux composants identiques (`AnimQcmOptions` pour question + carte MEMOTION) doivent avoir deux implémentations (variantes)
- Logique d'attribution dispersée entre le composant et ses parents
- Ajout d'une sous-machine (`MEMOTION_SUBPHASE`) brise la cohérence : `revealed` vaut `phase === 'REVEALED'` côté question, mais `MEMOTION_SUBPHASE === 'REVEAL'` côté carte — deux expressions différentes pour la même notion

#### Après v7.0.0

Délégation **par le type du contenu actif** — question OU carte MEMOTION. L'adaptateur « carte → question synthétique » résout le descripteur du type et copie les champs de même nom :

```jsx
// utils/hostContext.js — contexte d'hôte normalisé
export function resolveHostContext(gameState) {
  const { PHASE, MEMOTION_SUBPHASE, MEMOTION_SELECTED, timer } = gameState;
  
  if (MEMOTION_SUBPHASE && MEMOTION_SELECTED) {
    // Hôte carte MEMOTION
    const card = gameState.MOTION_CARDS.find(c => c.ID === MEMOTION_SELECTED);
    return {
      hostType: 'MOTION_CARD',
      cardID: MEMOTION_SELECTED,
      playable: MEMOTION_SUBPHASE === 'QUESTION',
      revealed: MEMOTION_SUBPHASE === 'REVEAL',
      timerRunning: MEMOTION_SUBPHASE === 'QUESTION' && timer > 0,
      type: card?.TYPE || 'SPEEDY',
    };
  }
  
  // Hôte question (par défaut)
  return {
    hostType: 'QUESTION',
    cardID: '',
    playable: PHASE === 'STARTED',
    revealed: PHASE === 'REVEALED',
    timerRunning: PHASE === 'STARTED' && timer > 0,
    type: gameState.question?.TYPE || 'SPEEDY',
  };
}

// utils/typeState.js — résolution de l'état par type
export function getTypeState(gameState, hostContext) {
  if (hostContext.cardID) {
    // Hôte carte : état dans MEMOTION_ACTIVE.STATE
    return gameState.MEMOTION_ACTIVE?.STATE || {};
  }
  // Hôte question : état question-scopé (champs plats de gameState)
  return {
    qcmInvalidated: gameState.QCM_INVALIDATED,
    ardoiseAnswers: gameState.ARDOISE_ANSWERS,
    memoryFlipped: gameState.MEMORY_FLIPPED_CARDS,
    // …
  };
}
```

**Adaptateur « carte → question synthétique »** dans `AnimPage.jsx` :

```jsx
// AnimPage.jsx — montage de L3
function resolveL3Content(gameState, hostContext) {
  let sourceObject = gameState.question;
  
  if (hostContext.cardID) {
    // Hôte carte : synthétiser une question de la carte
    const motionCard = gameState.MOTION_CARDS.find(c => c.ID === hostContext.cardID);
    sourceObject = {
      TYPE: hostContext.type,
      QUESTION: motionCard.RECTO_THEME, // adaptateur de champs
      QCM_ANSWERS: motionCard.QCM_ANSWERS,
      QCM_CORRECT: motionCard.QCM_CORRECT,
      ANSWER: motionCard.ANSWER_TEXT,
      // … copie des champs de même nom
    };
  }
  
  // Dispatch par type unique, même sourceName
  const typeDescriptor = getQuestionTypeMeta(hostContext.type);
  
  switch (hostContext.type) {
    case 'QCM':
      return (
        <AnimQcmOptions 
          answers={sourceObject.QCM_ANSWERS}
          correct={sourceObject.QCM_CORRECT}
          playable={hostContext.playable}
          revealed={hostContext.revealed}
        />
      );
    case 'MEMORY':
      return (
        <AnimMemoryGrid
          pairs={sourceObject.MEMORY_PAIRS}
          playable={hostContext.playable}
          revealed={hostContext.revealed}
        />
      );
    default:
      return null;
  }
}
```

**Avantages** :
- Composants de type ne voient **jamais** `PHASE` ni `MEMOTION_SUBPHASE`
- Même composant `AnimQcmOptions` montable dans les deux hôtes sans variante
- Logique centralisée dans `resolveHostContext` et `getTypeState`
- Ajout d'un nouveau type affecte **uniquement** : son registre (§7), ses propres composants et handlers

### Sevrage de la prop `phase`

#### Avant v7.0.0

Composants de type recevaient `phase` directement :

```jsx
// AnimQcmOptions.jsx — avant
export function AnimQcmOptions({ answers, correct, phase, invalidated }) {
  return (
    <div className="qcm-grid">
      {answers.map((ans, idx) => (
        <div
          key={idx}
          className={phase === 'REVEALED' ? 'revealed' : 'hidden'}
        >
          {phase === 'REVEALED' && <Checkmark />}
          {ans}
        </div>
      ))}
    </div>
  );
}

// AnimMemoryGrid.jsx — avant
export function AnimMemoryGrid({ pairs, phase }) {
  const [flipped, setFlipped] = useState({});
  
  const handleFlip = (idx) => {
    if (phase !== 'STARTED') return; // condition de phase directe
    setFlipped(prev => ({ ...prev, [idx]: !prev[idx] }));
  };
  
  return pairs.map((pair, idx) => (
    <div
      key={idx}
      className={phase === 'REVEALED' ? 'revealed' : 'hidden'}
      onClick={() => handleFlip(idx)}
    >
      {flipped[idx] ? pair.TEXT : '?'}
    </div>
  ));
}
```

**Problèmes** :
- Deux vérifications différentes pour la même notion : `phase === 'REVEALED'` côté question vs `MEMOTION_SUBPHASE === 'REVEAL'` côté carte
- Impossibilité de monter le même composant dans les deux hôtes : il fallait une variante par hôte
- Trop couplé à l'implémentation côté serveur (`GamePhase` vs `MEMOTION_SUBPHASE`)

#### Après v7.0.0

Remplacé par le triplet normalisé `playable`, `revealed`, `timerRunning` (+ `CardID` implicite via `HostContext`) :

```jsx
// AnimQcmOptions.jsx — après
export function AnimQcmOptions({ answers, correct, playable, revealed, invalidated }) {
  return (
    <div className="qcm-grid">
      {answers.map((ans, idx) => (
        <div
          key={idx}
          className={revealed ? 'revealed' : 'hidden'}
        >
          {revealed && <Checkmark />}
          {ans}
        </div>
      ))}
    </div>
  );
}

// AnimMemoryGrid.jsx — après
export function AnimMemoryGrid({ pairs, playable, revealed }) {
  const [flipped, setFlipped] = useState({});
  
  const handleFlip = (idx) => {
    if (!playable) return; // même notion dans les deux hôtes
    setFlipped(prev => ({ ...prev, [idx]: !prev[idx] }));
  };
  
  return pairs.map((pair, idx) => (
    <div
      key={idx}
      className={revealed ? 'revealed' : 'hidden'}
      onClick={() => handleFlip(idx)}
    >
      {flipped[idx] ? pair.TEXT : '?'}
    </div>
  ));
}
```

**Hook `useHostContext`** — wrapper optionnel pour accéder au contexte d'hôte :

```jsx
// hooks/useHostContext.js
export function useHostContext() {
  const gameState = useContext(GameContext);
  return resolveHostContext(gameState);
}

// Composant d'affichage
export function AnimQcmDisplay() {
  const hostContext = useHostContext();
  const typeState = getTypeState(gameState, hostContext);
  
  return (
    <AnimQcmOptions
      answers={question.QCM_ANSWERS}
      correct={question.QCM_CORRECT}
      playable={hostContext.playable}
      revealed={hostContext.revealed}
      invalidated={typeState.qcmInvalidated}
    />
  );
}
```

**Effet** :
- `AnimQcmOptions`, `AnimMemoryGrid`, `AnimMotionGrid` etc. fonctionnent de manière identique dans les deux hôtes
- Triplet `playable`/`revealed`/`timerRunning` **entièrement dérivé** à chaque render (pas de nouvel état, pas de cache)
- Aucune condition sur `PHASE` ou `MEMOTION_SUBPHASE` à l'intérieur des composants de type
- Nouveaux types hériteront automatiquement du triplet sans variante par hôte

### Table de dérivation du contexte d'hôte

Source unique : **`contracts/question-types.md` §4**.

| Hôte | `playable` | `revealed` | `timerRunning` |
|---|---|---|---|
| **Question** | `PHASE == STARTED` | `PHASE == REVEALED` | `PHASE == STARTED && CURRENT_TIME > 0` |
| **Carte MEMOTION** | `MEMOTION_SUBPHASE == QUESTION` | `MEMOTION_SUBPHASE == REVEAL` | `MEMOTION_SUBPHASE == QUESTION && CURRENT_TIME > 0` |
| **Aucun** (GRID, MEMORIZE, SELECTED, PREPARE, READY…) | `false` | `false` | `false` |

### Migration de composants existants

**Checklist pour chaque composant recevant `phase`** :

1. Remplacer `phase` par `playable`/`revealed`/`timerRunning`
2. Remplacer `if (phase === 'REVEALED')` par `if (revealed)`
3. Remplacer `if (phase === 'STARTED')` par `if (playable)`
4. Remplacer les autres vérifications de phase par leur équivalent du triplet
5. Vérifier que le composant n'importe pas `PHASE` ou `MEMOTION_SUBPHASE` de `gameState`
6. Tester en question **et** en carte MEMOTION du même type (s'il existe)

**Exemple concret** — migration de `AnimArdoiseList` :

```jsx
// Avant — recevait `phase` et branchiait dessus
export function AnimArdoiseList({ entries, phase, onCredit }) {
  const showCredit = phase === 'REVEALED' || phase === 'STOPPED'; // deux phases
  
  return entries.map(entry => (
    <div>
      <span>{entry.text}</span>
      {showCredit && <CreditButton amount={entry.points} />}
    </div>
  ));
}

// Après — reçoit `revealed`
export function AnimArdoiseList({ entries, revealed, awarded, onCredit }) {
  const showCredit = revealed || awarded;
  
  return entries.map(entry => (
    <div>
      <span>{entry.text}</span>
      {showCredit && <CreditButton amount={entry.points} />}
    </div>
  ));
}

// Appel (AnimPage.jsx) — plus besoin de transmettre `phase` directement
<AnimArdoiseList 
  entries={entries}
  revealed={hostContext.revealed}
  awarded={awarded}
  onCredit={handleCredit}
/>
```

### Éditeurs de type dans `QuestionsPage.jsx`

Les formulaires de question et de carte MEMOTION utilisent la même approche : **sous-éditeur monté selon le type, reçoit les champs typés**.

```jsx
// QuestionsPage.jsx — dispatcher sur le type
export function QuestionEditor({ question, onChange }) {
  const { TYPE = 'SPEEDY' } = question;
  
  return (
    <div>
      <TypeSelector
        value={TYPE}
        onChange={(newType) => onChange({ ...question, TYPE: newType })}
        locked={isTypeLockedByContent(question)}
      />
      
      {/* Sous-éditeur par type — reçoit seulement les champs pertinents */}
      {TYPE === 'QCM' && (
        <QcmEditor
          answers={question.QCM_ANSWERS}
          correct={question.QCM_CORRECT}
          hints={question.QCM_HINTS_ENABLED}
          onChange={(update) => onChange({ ...question, ...update })}
        />
      )}
      
      {TYPE === 'ARDOISE' && (
        <ArdoiseEditor
          keyboardType={question.ARDOISE_KEYBOARD_TYPE}
          onChange={(update) => onChange({ ...question, ...update })}
        />
      )}
      
      {/* … autres types */}
    </div>
  );
}

// Éditeur de carte MEMOTION — même dispatch
export function MotionCardEditor({ card, onChange }) {
  const { TYPE = 'SPEEDY' } = card;
  
  return (
    <div>
      <TypeSelector
        value={TYPE}
        onChange={(newType) => onChange({ ...card, TYPE: newType })}
        locked={isMotionCardTypeLockedByContent(card)}
      />
      
      {/* Même sous-éditeur, montable pour question ET carte */}
      {TYPE === 'QCM' && (
        <QcmEditor
          answers={card.QCM_ANSWERS}
          correct={card.QCM_CORRECT}
          onChange={(update) => onChange({ ...card, ...update })}
        />
      )}
      
      {/* … autres types */}
    </div>
  );
}
```

**Spécificité de `MotionCard`** — le type est optionnel (absent = `SPEEDY`) et verrouillé quand du contenu propre au type est saisi :

```jsx
function isMotionCardTypeLockedByContent(card) {
  const { TYPE = 'SPEEDY' } = card;
  const descriptor = getTypeDescriptor(TYPE);
  
  // Verrouillé si au moins un champ `OwnedFields` s'écarte de sa valeur de création
  return descriptor.OwnedFields.some(field => {
    const currentValue = card[field];
    const creationValue = getFieldCreationValue(TYPE, field);
    return !deepEqual(currentValue, creationValue);
  });
}
```

Voir **`contracts/question-types.md` §3.2** pour la table complète des valeurs de création par type.

### Bloc son dans l'éditeur de questions (v11.1.0, #219)

Fichiers modifiés : `web/src/pages/QuestionsPage.jsx`, `web/src/pages/QuestionsPage.css`, `web/src/components/QuestionCard.jsx`, `web/src/components/QuestionCard.css`.

**Localisation** : bloc son **inline dans `QuestionsPage.jsx`**, à l'intérieur de la garde de type existante (`question.TYPE ∈ {SPEEDY, QCM, ARDOISE}` seulement) qui masque déjà MEMORY/MEMOTION/RAFALE/ENTRACTE pour les images (`MEDIA`). **Structure commune à tous les types** (`question.SOUND` / `question.SOUND_TIMER_DELAYED` n'ont aucune garde serveur), mais l'éditeur choisit de l'exposer qu'à ces trois types.

**Contenu du bloc** (état `formData.sound` / `existingSound` / `soundTimerDelayed` / `soundCleared`, patron exact `media`/`existingMedia`) :
- **Upload WAV** : champ `<input type="file" accept=".wav,audio/wav" />` + pré-écoute locale (balise HTML5 `<audio controls>`, nom/taille du fichier affichés)
- **Messages de validité** : refus nommés sur erreur (pas WAV / fréquence-canaux-bits / > 30 s / > 6 Mio) — lus depuis le corps HTTP brut (400/413) et affichés sous le champ
- **Bascule mode chronomètre** : deux options radio pour `SOUND_TIMER_DELAYED` (défaut OFF = simultané), visible uniquement si un son est attaché
  - Label : « Démarrer le chronomètre à la fin du son »
  - Envoi dans `handleSubmit()` : multipart `POST /questions` (champs `sound`, `sound_cleared`, `sound_timer_delayed`)
- **Pastille son** : emoji 🔊 affiché sur `QuestionCard.jsx` dans `qcard-header-row2` seulement si `question.SOUND` existe (aucune garde de type : champ structurellement commun à tous les types, pastille aussi). Rendu conditionnel simple, aucun état « gris » ou texte « Aucun son »
- **Suppression** : bouton « Supprimer le son » → met `soundCleared=true`
- **Avertissement contextuel** : durée du son vs `Question.TIME` lu depuis `body.warning` de la réponse JSON en cas de succès (200), affiché en toast auto-masqué (6s) — car le formulaire est réinitialisé après succès

**Sérialisation** : multipart `POST /questions` avec champs `sound` (fichier), `sound_cleared` (bool), `sound_timer_delayed` (bool). Réponse réelle (v11.1) : `{"status": "ok", "warning": null | <string>}` (contrat `http-endpoints.md` §Questions).

### Synthèse des bénéfices

| Aspect | Avant v7.0.0 | Après v7.0.0 |
|---|---|---|
| **Emplacement de la logique** | Dispersée (phase dans le composant, type dispatché au niveau parent) | Centralisée (dispatcher sur l'hôte **et** le type en un seul endroit) |
| **Variantes par composant** | Une variante par hôte (question vs carte) — à maintenir | Zéro variante — même composant monte dans les deux hôtes |
| **Ajout d'un nouveau type** | Modifie l'hôte (ajout de branches conditionnelles) | Touche **uniquement** le registre, les composants du type et les handlers typés |
| **Risque de divergence** | Deux vérifications différentes de la même notion (`phase === 'REVEALED'` vs `MEMOTION_SUBPHASE === 'REVEAL'`) | Triplet unique `resolveHostContext` pour les deux hôtes |

---

## Organisation UI (v4.0.1+)

**Navbar** (#238 groupes, #239 logo) :
- **Groupe Préparation** (#238) : Joueurs, Quiz, Backstage (≥1685 px en ligne, <1685 px menu unique) + section INTERFACE : TV, Joueur, Animateur (↗ nouvel onglet)
- **Groupe Jeu** : Jeu, Scores, Palmarès, Historique
- **Bouton ENTRACTE** (#238) : 🍿 « ENTRACTE » (repos) / 🎬 « REPRISE » (actif), libellé masqué <1095 px
- **Badge 👥 compteurs** (#238) : <955 px, survol/clic déploie détail
- **Menu Réglages** (logo #239) : Réglages (était Config, renommé par #238), Ambiance, Backup/Restaure, Mises à jour, Logs, Quitter

**Pages admin** :
| Route | Fonctionnalités |
|-------|-----------------|
| `/admin/game` | Contrôle jeu, équipes, timer — lancement de partie dans le menu Préparation (#253) |
| `/admin/quiz` | Zone Quiz (Nom/Thème/Notes) + Zone Ambiance (fonds d'écran) + Zone Questions (CRUD) |
| `/admin/config` | Paramètres serveur, effet néon, WiFi defaults + SSID2, OTA firmware |
| `/admin/backup` | Sauvegarde, restauration, réinitialisation |
| `/admin/logs` | Logs serveur temps réel |
| `/admin/updates` | Vérification et installation mises à jour |

**WebSocket routing par page** (v3.8.0) :
- `/admin/*` → `GameProvider` endpoint `/ws/admin`
- `/tv` → `GameProvider` endpoint `/ws/tv`
- `/player`, `/enroll` → `GameProvider` endpoint `/ws/player`

**Contrainte TV** : affichage STATIQUE sans scroll — `overflow: hidden`, unités viewport, `flex + min-height: 0`.

**Décisions d'architecture** :
- Label "Questions" → "Quiz" (v4.0.1) — scope élargi (métadonnées + fonds + questions)
- Entrée « 🚀 Lancer la partie » du menu Préparation (v11.2, #253) ouvre `LaunchGameDialog` et envoie `NEW_GAME` avec options (anciennement « NOUVELLE PARTIE », reset complet depuis STOPPED uniquement)
- Métadonnées quiz dans Zone Quiz (centralisées), pas sur GamePage

**Fichiers clés** :
- `GamePage.jsx` : panneaux MEMOTION GRID/SELECTED/QUESTION/REVEAL
- `QuestionsPage.jsx` : 3 zones Quiz/Ambiance/Questions + éditeur MEMOTION
- `PlayerDisplay.jsx` : TV toutes phases (STATIQUE) — NEW_GAME, jeu normal, MEMOTION
- `GameContext.jsx` : GameProvider prop `endpoint`, routing WS
- `colorUtils.js` : `boostTeamColor()` (saturation TV), `nearestPaletteColorByHue()` (palette LED)

### Panneaux Admin MEMOTION (v5.1.0)

| Subphase | Panneau Admin (`GamePage.jsx`) | Affichage TV (`PlayerDisplay.jsx`) |
|----------|-------------------------------|-------------------------------------|
| `GRID` | Label informatif (mini-grille supprimée) — sélection via clic sur preview TV | Grille de cartes ; clic sur carte `UNPLAYED` en mode `isAdminPreview` envoie `MEMOTION_SELECT` |
| `SELECTED` | Boutons "DÉMARRER" (FLIP) et "ANNULER" | Carte zoomée plein écran (layoutId framer-motion) |
| `QUESTION` | Bouton "STOP TIMER" | Face VERSO plein écran + timer |
| `REVEAL` | Bouton équipe courante uniquement + bouton "Perdu" (remplace la liste de toutes les équipes) | Face REVEAL plein écran |

**Layout MotionCard TV (3 zones fixes — v5.1.0)** :
- `.memotion-card-header` : titre et thème (hauteur fixe, haut de la carte)
- `.memotion-card-body` : image (flex-grow, couvre l'espace central)
- Footer : étoiles + points (bas de la carte)
Supprime l'ancienne logique conditionnelle image/no-image.

---

## Mode ENTRACTE — Filtre Partagé et Panneau (v6.5.2, #119)

### Filtre d'Estompage

Quand `gameState.ENTRACTE = true`, un **filtre CSS identique** s'applique au contenu 
des quatre surfaces (sauf éléments explicitement nets) :

```css
filter: grayscale(0.85) brightness(0.55);
```

**Fichier source** : `web/src/styles/entracte.css` (classe `.entracte-dim`).

### Composant EntractePanel

Composant unique `components/EntractePanel.jsx` restitue l'affichage du panneau, 
idéal sur TV et VJoueur (mêmes proportions, même centrage). Pas de variante par surface.

Contenu :
- **Titre** (défaut `"ENTRACTE"`)
- **Sous-titre** (défaut `"Retour dans 20mn"`)
- **Image de fond optionnelle** (booléen `IMAGE_IS_CUSTOM`, URL stable 
  `/api/game/entracte-image` avec cache-buster)
- **Centrage flex** (jamais via `transform: translate(-50%, -50%)` qui serait écrasé par 
  la transformation d'animation)
- **Taille unique** (prop `PANEL_SIZE` %, largeur et hauteur identiques, borné 20–100)
- **Animation** (si `ANIM_INTENSITY > 0` et `prefers-reduced-motion: reduce` absent) : 
  zoom oscillant (±6% d'échelle) et balancement oscillant (±2° de rotation) combinés, 
  durée contrôlée par `ANIM_PERIOD`.

**Propriétés CSS** :
- `--ep-size` : pourcentage du panneau (défaut `65%`)
- `--ep-anim-duration` : durée en secondes
- `--ep-anim-intensity` : amplitude 0–100 (0 = pas de déclaration d'animation)

### Surface TV (`PlayerDisplay.jsx`, `/tv`)

**Rendu** :
- Contenu du jeu entouré de classe `.entracte-dim` (branche conditionnelle 
  `!isVPlayer`).
- `EntractePanel` monté en **frère**, jamais en enfant du nœud filtré (piège 
  `position: fixed` du QR code).

**z-index** : panneau à `500` (au-dessus du contenu TV max 100, sous QR code 1000).

**Contrainte TV statique** : aucun scroll, panneau centré et lisible en une seule 
vue ; tailles de police relatives au panneau, pas en `rem`.

### Surface VJoueur (`VPlayerPage.jsx`, `/player`)

**Rendu** :
- Contenu filtré avec classe `.entracte-dim`.
- `EntractePanel` identique à la TV — mêmes proportions, même centrage.
- **Cadenas 🔒** (`filter: none !important`) positionné au-dessus de la zone de buzz 
  (média click).

**Piège évité** : filtres ne s'additionnent pas (ex. un double filtrage rendrait l'écran 
presque noir). `PlayerDisplay` conditionne son filtre par `!isVPlayer` ; `VPlayerPage` 
porte son propre filtre indépendant.

**Garde additionnelle** : `handleBuzz` contient une garde `if (gameState.entracte) 
return` même si le serveur refuse la plupart des actions — évite l'envoi inutile et 
la rétroaction visuelle trompeuse.

### Surface Admin — Bouton Navbar

**Rendu** :
- **Bouton `ENTRACTE` / `REPRISE`** dans la **Navbar** (#238 : libellé actif court pour protéger la largeur) (visible sur toutes les pages admin).
- Reste net (pas filtré), cliquable, contrasté (couleur ambre inactif pour 🍿 « ENTRACTE », rouge actif pour 🎬 « REPRISE » avec 
  halo, grisé désactivé si phase non autorisée).
- Accessible sur `/admin`, `/admin/quiz`, `/admin/config`, etc. — présent partout.

**Phases autorisées** : cf. `utils/phaseRules.js` (`canToggleEntracte(phase)`). 
Une seule source de vérité, partagée avec l'animateur.

### Surface Admin — Contenu Filtré (`GamePage.jsx`, `/admin`)

**Rendu** :
- Interface filtré (classe `.entracte-dim` appliquée aux enfants de grille, jamais 
  interposer de nœud — sinon la grille CSS casse).
- **Aucun panneau**.

### Surface Animateur (`AnimPage.jsx`, `/anim`)

**Rendu** :
- Interface filtré (classe `.entracte-dim` appliquée aux quatre zones de grille 
  séparément).
- **Aucun panneau, aucun bouton**.
- **Indicateur textuel net** : « ⏸ Entracte en cours — contrôle réservé à l'admin » 
  (positionné en angle, hors du nœud filtré).

### Utilitaires Partagés

#### `utils/phaseRules.js` — `canToggleEntracte(phase)`

Table booléenne centralisée des phases autorisées pour l'entrée en entracte :
```
STOPPED, PREPARE, READY, NEW_GAME, REVEALED → true
COUNTDOWN, STARTED, PAUSED, ENROLL → false
```

Sortie toujours permise (indépendant de la phase).

#### `web/src/styles/entracte.css`

Fichier CSS partagé déclarant :
- `.entracte-dim` — filtre + élément parent flex + animation (si applicable)
- `.entracte-panel*` — styles du panneau (centrage, taille, typographie relative)
- `@keyframes` combinant `scale` et `rotate`
- `@media (prefers-reduced-motion: reduce)` — animation neutralisée

---

## Roue de la Fortune — composants et branchements (v12.0.0, #144, #145)

Contrat : `contracts/roue.md` §8–§11 ; composant `Wheel` : `contracts/wheel-component.md`. Livré dans la v12.0.0.

### Composant `Wheel` — mouvement long (`web/src/components/wheel/`)

- `Wheel.jsx` reçoit une prop `motion` : `null` (comportement v11.4.0 inchangé, RAFALE), `spin` (défilement continu)
  ou `land` (freinage jusqu'à la case cible).
- `spin` avec `accelTurns` (Roue de la Fortune : 1, soit `SPIN_UP_MS = 2 × SPIN_PERIOD_MS`) : **montée** depuis l'arrêt, à accélération constante, jusqu'à la vitesse
  de croisière, atteinte après exactement `accelTurns` tours (durée `2 × accelTurns × periodMs`), puis croisière. Sans
  `accelTurns`, pas de montée : vitesse de croisière dès le départ. `cruise: true` (`FULL_SPEED` du serveur) passe
  aussitôt à la croisière depuis la position courante, sans saut ; il ne relance jamais la montée. Un montage direct en
  `spin` ne joue pas la montée.
- `land` avec `periodMs` (Roue de la Fortune) : freinage à vitesse continue, qui part toujours de la croisière (aucun
  freinage depuis la montée). `minTurns` est ignoré dans ce mode, sauf repli sur l'ancien profil quand la fenêtre
  `durationMs` est trop courte (voir ADMIN_GUIDE, règle de réglage) ; sans `periodMs`, l'ancien profil (au moins
  `minTurns` tours, ease-out cubique) reste en vigueur.
- Le mouvement écrit directement `transform` dans le DOM, image par image : pas de `setState` par image. La position
  est normalisée dans `[0, n)` à chaque image et à l'arrêt ; un passage `spin` → `land` repart de la position affichée
  (pas de saut).
- Amplitude de `land` : au plus 4 × n, minimum de tours plafonné à 3 (`MAX_LAND_TURNS`, `geometry.js`).
- Montage directement en `land`, ou `prefers-reduced-motion` : placement immédiat, sans animation.
- Libellés longs : `label` sur deux lignes (séparateur `\n`), icône additive (`💸 BANQUE / ROUTE`, `⏭ TOUR / PERDU`) ;
  l'`aria-label` n'a pas de `\n`.
- Limite : 64 cases.

### Dossier `web/src/components/roue/`

| Fichier | Rôle |
|---|---|
| `FortuneWheel.jsx` | Adaptateur : segments de la roue (`buildFortuneSegments`), mouvement `spin` / `land` (`fortuneMotion`) selon `ROUE_SUBPHASE` ; `spin` = `{ accelTurns: SPIN_UP_MS / (2 × SPIN_PERIOD_MS) (= 1), cruise: FULL_SPEED }` ; barre de durée maximale décomptée localement (intervalle 100 ms) depuis `FULL_SPEED = true`, pas pendant la montée |
| `RoueBoard.jsx` | Plateau de l'**éditeur** (aperçu de la phrase, sans état de jeu) |
| `RoueGameBoard.jsx` | Plateau de **jeu** (TV, tablette, admin, animateur), distinct de `RoueBoard` |
| `RoueTv.jsx` | Écran TV ROUE : équipes en haut, plateau plein écran, roue permanente (bandeau ou arc selon `ROUE_WHEEL.LAYOUT`). Rend aussi la zone roue de la **tablette joueur** (`.roue-vp-zone`) : la roue y remplace le bouton STOP (voir Règles d'interface) |
| `RouePanel.jsx` | Panneau admin de la manche : choix des équipes (`ROUE_SET_TEAMS`, même emplacement que RAFALE), bandeau des 7 étapes, commandes de l'étape courante, « Passer la main », « Dévoiler la phrase » (confirmation en deux clics, sans `window.confirm`). Le START reste celui de `GamePage` |
| `RoueSteps.jsx` | Bandeau des 7 étapes |
| `RoueControls.jsx` | Boutons de l'étape courante, clavier de consonnes, boutons « Tour suivant » / « Équipe suivante », message de refus `ROUE_ERROR`, décompte local |
| `AnimRoue.jsx` | Vue animateur (tablette) : les 7 étapes, réponse colorée par équipe, consonnes jouées |
| `RoueEditor.jsx` | Éditeur de question ROUE (`QuestionsPage`) : phrase, présentation, mode, gains, forme, lettres ; aperçu par `POST /api/roue/preview` (debounce 300 ms) |
| `WheelConfigCard.jsx` | Carte « Roue » des paramètres (`ConfigPage`) : 4 paramètres, durées, aperçu par `POST /api/roue/wheel-preview` (debounce 300 ms), bouton « Tester » / « Arrêter » (essai, voir Règles d'interface) |
| `roueState.js` | Helpers partagés : portes d'action par sous-phase et par rôle, libellés |

Règles d'interface :

- **Aucune copie JavaScript** de la mise en lignes ni de la construction de la roue : l'aperçu vient toujours du serveur.
  Un pas corrigé est affiché « Pas ajusté à … » et remplace la valeur du champ.
- La carte de réglage n'apparaît que si `GET /game-config.json` renvoie `wheel`. `wheel_default` est facultatif : sans lui, le bouton « Roue par défaut » n'a pas de valeurs à appliquer.
- **Essai « Tester »** (carte de réglage) : anime les deux aperçus déjà présents (bandeau « Sur la TV » via `FortuneWheel`,
  vue circulaire `Ring`) avec les valeurs saisies, non enregistrées, d'après `TIMING` de la réponse `wheel-preview`
  (aucune règle de durée dans la page). Enchaîne repos → « Montée… » (« Tester » et « Arrêter » grisés) → « Pleine vitesse »
  (« Arrêter » actif, arrêt automatique à `SPIN_MAX_MS`) → « Freinage » (`STOP_DURATION_MS`) → arrêt sur la case tirée au
  hasard côté client. Les deux aperçus tournent ensemble et s'arrêtent sur la même case. Grisé si l'aperçu n'a pas de
  `TIMING`. Aucun message WebSocket ; un réglage modifié, « Roue par défaut » ou le démontage de la page interrompt l'essai.
- **Freinage de la tablette** (correctif `5689ebb5`) : la roue de la tablette freine à l'arrêt ; elle n'est plus remontée
  au passage de tapable à non tapable.
- Le plateau d'une phrase refusée n'est pas dessiné : le `400` ne renvoie pas de lignes.
- Le champ générique `question` d'une question ROUE vaut la présentation, ou « Roue de la Fortune » si elle est vide.
  La phrase ne passe jamais par `question`.
- Tablette : l'appui ROUE envoie `BUTTON` directement, sans `useAckedSend` (le serveur ne consigne pas d'ACK pour
  l'appui ROUE).
- Tablette joueur, zone roue : la roue est affichée dans toutes les sous-phases (y compris `SOLVED`), à la place du
  bouton STOP. Elle n'est tapable (`button`, « Arrêter la roue ») que pour l'équipe qui a la main, en `SPINNING`, à
  `FULL_SPEED = true`. Message « 👆 Touchez la roue pour l'arrêter » ; pour l'autre équipe, l'annonce habituelle
  (« Les <équipe> vont arrêter la roue »).
- Pendant la montée (`FULL_SPEED = false`) : pas de cadre ni de « Touchez la roue » sur la tablette ; le message
  « La roue prend de la vitesse… » s'affiche (`roueAnnouncement`, `roueState.js`). Sur le panneau admin (`RouePanel`) et
  la tablette animateur (`AnimRoue`), « Forcer l'arrêt » est grisé tant que `FULL_SPEED` est `false` ; le libellé
  `NOT_FULL_SPEED` (« La roue prend de la vitesse : attendez la pleine vitesse pour l'arrêter ») couvre la course entre
  l'appui et la réception.
- Sur la tablette joueur, mise en page en quatre zones (`RoueTv.jsx` branche `isVPlayer`, `RoueTv.css`) : zone 1 (10vh) badges de
  `VPlayerPage` et catégorie ; zone 2 (10vh minimum, 17vh en portrait) carte de `ROUE_PRESENTATION` (jamais la phrase ; 2 lignes
  au plus, corps `clamp(1.2rem, 3.5vh, 3rem)`, la catégorie est dans la carte en portrait, seulement s'il y a une présentation ; sans présentation, pas de carte et la catégorie reste en zone 1) ; zone 3 plateau, annonce et lettres ;
  zone 4 (25vh) zone de la roue et cagnotte de mon équipe seule.

### Branchements

| Fichier | Branchement |
|---|---|
| `hooks/useWebSocket.js` | Champs `ROUE_*` lus dans `UPDATE` ; `ROUE_ERROR` → `roueError` / `clearRoueError` |
| `pages/PlayerDisplay.jsx` | Branche `isRoue` → `<RoueTv/>` (TV) |
| `pages/VPlayerPage.jsx` | Appui `BUTTON` d'une tablette en `ROUE` |
| `pages/GamePage.jsx` | Montage de `RouePanel` ; chrono « Temps » et motifs d'attente génériques masqués pour ROUE (décision GATE 2 : aucun chronomètre) |
| `components/AnimConductPanel.jsx` | Niveau 3 pour ROUE (`AnimRoue`), rien au niveau 2 |
| `pages/QuestionsPage.jsx` | Bouton de type « Roue » (🎡), `RoueEditor` |
| `pages/ConfigPage.jsx` | État `wheelConfig` / `wheelDefault`, `WheelConfigCard` |
| `utils/questionTypeMeta.js` | Type `ROUE` : non générable par IA, non imbriquable |
| `utils/prepareWaitReason.js` | Motif d'attente PREPARE : 1 équipe en `SOLO`, 2 sinon |

## Pages et Composants — Mode RAFALE (v8.0.0, #16)

### Page : `/admin/rafale` — Éditeur du réservoir

**Fichier** : `web/src/pages/RafalePage.jsx` + `RafalePage.css`

**Fonctionnalités** :
- **CRUD complet** : création, affichage, modification, suppression questions
- **Filtres** : catégorie, difficulté, état "utilisée" (booléen dérivé)
- **Compteurs** : total questions, utilisées, disponibles
- **Validation** : énoncé/réponse non vides, difficulté 1–3, catégorie connue

**Routes** :
```javascript
<Route path="/admin/rafale" element={<RafalePage />} />
```

**Composants réutilisés** : `CategoryBadge`, `useCategories`, `useCategoryFilter`, `Button`, `Card`

### Composant : `RafaleTimers` — Double timer

**Fichier** : `web/src/components/RafaleTimers.jsx` + `RafaleTimers.css`

**Affichage** :
- Timer manche (~120 s) — barre longue
- Timer question (~3 s) — barre courte

**Props** :
- `matchTime` (ms) : décompte manche
- `questionTime` (ms) : décompte question

**Design** : Deux instances du composant `Timer.jsx` plutôt que modification mono-valeur (respect du contrat existant).

### Composant : `AnimRafaleActions` — Boutons validation

**Fichier** : `web/src/components/AnimRafaleActions.jsx`

**Affichage** :
- Bouton RÉPONSE VALIDE (vert, large)
- Bouton RÉPONSE INVALIDE (rouge, large)
- Réponse attendue + équipe active (mode-aware)

**Props** :
- `answer` (string) : réponse courante
- `currentTeam` (string) : équipe active
- `rafaleMode` (string) : mode courant (pour adapter libellé)

**CSS** : Réutilise `.anim-conduct-btn` / `-go` / `-danger` (aucun style nouveau)

**Emplacement** : Panneau L2 (`AnimConductPanel.jsx`) avec booléen `isRafale`

### Vue TV RAFALE — Affichage statique

**Fichier** : `web/src/pages/PlayerDisplay.jsx` + `PlayerDisplay.css`

**Affichage** (mode `isRafale`) — v8.0.0 refonte (mockups §9) :
- **Encart question coloré par équipe** (haut, fond couleur `RAFALE_CURRENT_TEAM_COLOR`, aucun encart "c'est le tour de")
  - Nom équipe (libellé, ex "Team Red")
  - Question courante (gros texte)
  - Double timer (manche longue + question courte, en bas de l'encart)
- **Jamais la réponse** (TV est écran public)
- **Panneau équipes** (bas, 3–6 équipes) : pour chaque équipe, afficher
  - Nom + couleur
  - Bonnes réponses (cumulatif)
  - Mauvaises réponses (cumulatif)
  - Série en cours (RAFALE_TEAM_STREAK[team])

**Invariants** :
- `overflow: hidden` (jamais auto/scroll)
- Unités viewport (`vh`, `vw`, `%`)
- Encart coloré (pas de bloc "c'est le tour de", la couleur du fond **indique l'équipe**)
- Pas de scores/points affichés (scoring en fin de manche uniquement)

**Dispatch** :
```jsx
{questionType === "RAFALE" && <RafaleDisplay ...props />}
```

### Composant : `RafalePoolAlert` — Alerte pré-manche

**Fichier** : `web/src/components/RafalePoolAlert.jsx`

**États d'alerte** (3 booléens indépendants) :
- 🔴 **Bloquant** : `disponibles == 0` → démarrage refusé (bouton START grisé)
- 🟠 **Avertissement** : `disponibles < besoin_estimé` → démarrage autorisé, message risque
- ✅ **Neutre** : `disponibles ≥ besoin_estimé` → OK, message info

**Props** :
- `available` (int) : questions disponibles
- `estimatedNeed` (int) : besoin estimé

### Case à cocher — Sauvegarde sélective

**Fichier** : `web/src/pages/BackupPage.jsx`

**Ajout** :
```jsx
<label>
  <input type="checkbox" name="rafale" />
  Questions RAFALE (réservoir + flag utilisées)
</label>
```

**Comportement** :
- Inclus/exclus `data/files/rafale/` ET `data/config/rafale_used.json` ensemble
- Aucune sélection partielle

---

## Pool Picto et pools paramétrés — v13.1.0 (#324)

Le réservoir Picto réutilise l'interface du réservoir Speedy : une seule page, paramétrée par instance.

- **`web/src/utils/poolInstances.js`** : `POOL_INSTANCES`, deux entrées. `rafale` = « Pool Speedy » (valeurs identiques à
  l'ancien code en dur) ; `picto` = « Pool Picto » (colonne « Mot », pas de réponse, collage activé, paliers IA 10 / 20 / 50).
  `getPoolInstance(key)` et `poolUrls(inst)` (chemins `/api/rafale/*` ou `/api/picto/*`).
- **`web/src/pages/PoolPage.jsx`** : `PoolPage({ instance })`. Le tableau filtrable, le formulaire, la génération IA et
  l'alerte sont communs. `RafalePage.jsx` n'est plus qu'une enveloppe sur l'instance `rafale`.
- **Onglets de `QuestionsPage`** : « Pool Speedy » et « Pool Picto » (`?tab=picto`). Le formulaire Pool Picto propose
  « Un mot » / « Une liste » (chips `rafale-chip`) ; la liste passe par `POST /api/picto/words/batch`. Les refus par
  ligne sont affichés dans le formulaire.
- **Génération IA** : `components/PoolAIGenerateModal.jsx` paramétré (titre, paliers, `TARGET`). Une
  erreur `409 picto_round_in_progress` est traduite en « Génération refusée : une manche Picto est en cours. Réessayez
  une fois la manche terminée. » (`aiJobHelpers.js`). Le chargement de la liste, lui, affiche « Pool indisponible pendant
  une manche Picto » (`role="status"`, `PoolPage.jsx`), au lieu d'une erreur HTTP brute. `PoolAlert.jsx` est l'alerte commune, reprise par `RafalePoolAlert.jsx`.
- **Source du type Picto** : `components/picto/PictoWordsSource.jsx` (`SOURCE_POOL = 'RESERVOIR'`) affiche le choix
  « Pool Picto » / mots saisis, le filtre catégories × difficultés et l'alerte. Une nouvelle question prend « Pool Picto ».
- **Page Jeu et anim** : `pictoWordsInfo` (`components/picto/pictoState.js`, utilisé par `PictoPanel.jsx` et `AnimPicto.jsx`)
  affiche « 🗂 Pool Picto · N mot(s) disponible(s) » à partir de `PICTO_POOL_AVAILABLE`.
- **TV et anim** : l'indice de catégorie vient de `PICTO_WORD_CATEGORY` (TV `PlayerDisplay.jsx`, anim `AnimPicto.jsx`).
  Ce champ ne contient jamais le mot.
- **Sauvegarde** : `BackupPage.jsx`, catégorie « Pools » à trois états (`POOL_OPTIONS = { rafale: 'Pool Speedy', picto: 'Pool Picto' }`).

Contrats : `contracts/picto-pool.md` (rév. 3) §4 à §7.

---

## Rafale Picto — composants et branchements (v13.1.0, #318)

Le type `RAFALE_PICTO` est une variante de la famille Picto. Les règles de famille passent par `utils/pictoFamily.js`
(`isPictoFamily`), jamais par un test `== 'PICTO'`.

- **`utils/pictoFamily.js`** : `isPictoFamily(type)` couvre `PICTO` et `RAFALE_PICTO`. Il sert à la préparation, au
  crédit (`utils/pointsAward.js`), au panneau Picto, au relais de dessin et à la page Questions (durée, titre, champs).
- **`questionTypeMeta.js`** : `RAFALE_PICTO`, libellé « Rafale Picto », icône 🖍️, non imbriquable.
- **Éditeur** : `components/picto/PictoEditor.jsx`, bloc « Passes » (coût 0 à 100, « 1 passe » / « Illimitées »,
  « 🔁 reboucle » / « ⏹ fin à la dernière »). Le sous-éditeur « Mots à dessiner » partagé écrit les champs
  `rafale_picto_*` (`RAFALE_PICTO_*`). Les cartes sont empilées (`picto-grid-stacked`, une par ligne) pour Rafale Picto ;
  Picto (un mot) garde deux colonnes. Avec la source Pool de Rafale Picto, c'est `QuestionsPage.jsx` qui masque le sélecteur
  unique de catégorie (`!(RAFALE_PICTO && RESERVOIR)`) ; la catégorie du crédit est alors la première du filtre. Le
  `PictoWordsSource` ne fait que l'apparence : `variant='rafale'` règle les sélecteurs multiples (libellés par défaut, sans
  étoiles vides), `variant='picto'` reste inchangé. « Ajouter » est grisé tant que `isPictoReady` est faux (filtre incomplet).
- **Conduite admin et anim** : `components/picto/PictoRafaleConduct.jsx`. Boutons « ⏭ Passer » (avec le coût, ou « Plus
  de passe disponible ») et « ✅ Trouvé » (« Trouvé sur le gong » après un temps écoulé). Les deux envoient l'époque du mot
  affiché (`EPOCH`). Zone compacte (maquette M9 A) : bandeau `picto-rafale-banner` au-dessus de la zone de jeu (état, trouvés, passes,
  restants, « Crédit X pts ⓘ » dont la formule est en info-bulle seulement), puis la ligne « Mot : … » (`picto-rafale-word`,
  « (nᵉ présentation) » via `presentationCount`) avec Passer / Trouvé. Le fil (`picto-thread`, flex-wrap, fond = couleur de
  l'équipe qui joue, repli `#475569`) est regroupé par `groupThread` : trouvés un à un, passés dédoublonnés « ×n ». Le mot en cours est sur la ligne « Mot : » (`picto-rafale-word`, gras), et non dans le fil. Révélé : pastille jaune du mot (`picto-revealed-chip`). À l'arrêt après pool épuisé (`STOPPED` + `POOL_END`), la ligne « Mot » et ses boutons sont masqués. Aucun mot à venir n'est affiché.
  Admin (`variant="admin"`) et anim (`variant="anim"`, boutons larges) partagent le même composant.
- **En-tête et ligne pool** : `components/picto/PictoPanel.jsx` les masque pendant la manche, l'arrêt et la révélation Rafale Picto
  (`!(rafale && (isDrawing || revealed))`, `isDrawing` = `STARTED`, `PAUSED`, `STOPPED`) ; ils restent avant le départ (préparation et `COUNTDOWN`).
- **Affichage des mots** : `components/picto/pictoRafaleState.js` (`PICTO_FOUND_FLASH_MS = 1000`, états `found`,
  `passed`, `current`, `revealed`).
- **TV** : `components/picto/PictoTv.jsx` et `components/picto/useRafaleFlash.js`. Le grand compteur de mots trouvés ; le
  mot trouvé reste 1 s sur le dessin, en surimpression, puis la feuille vierge. Une passe ne montre jamais le mot.
  Le récapitulatif est une ligne, tronquée au-delà d'une dizaine de mots.
- **Tablette du dessinateur** (`PictoDrawerScreen`) : pas de bouton « Passer » ; un compteur de mots trouvés et la catégorie du mot, sans récapitulatif. Le récapitulatif (`PictoGuesserScreen`) est sur les autres tablettes.
- **Crédit** : `pages/GamePage.jsx` pré-remplit le champ « Points » à `PICTO_ROUND_POINTS` à l'entrée en `REVEALED`
  (équipe présélectionnée, #321). `pages/AnimPage.jsx` (`getTeamAward`) donne la même valeur.

---

## Page d'Ambiance — `/admin/ambiance` (v11.0, #230)

**Fichier** : `web/src/pages/AmbiancePage.jsx` + `AmbiancePage.css`

**Description** : Page d'administration d'ambiance combinant deux canaux — éclairage d'ambiance (Philips Hue) et bruitages d'événement (sounds).

### Structure avec onglets

La page utilise une **barre d'onglets** (`role="tablist"`) avec deux positions mutuellement exclusives :

| Onglet | Contenu | Statut |
|---|---|---|
| 🔆 **Lumière** | Configuration Philips Hue (pont, ampoules, groupes, sélecteur ON/AUTO/OFF) | Actif par défaut |
| 🔊 **Son** | Gestion des bruitages (15 depuis v11.6.0, répartis en onglets par type de jeu), interrupteur général | v11.0 (#230) ; onglets v11.6.0 (#231) |

#### Mécanique des onglets

```jsx
const TABS = [
  { key: 'light', label: 'Lumière', icon: '🔆' },
  { key: 'sound', label: 'Son', icon: '🔊' },
]

const [activeTab, setActiveTab] = useState('light')
```

*(Correction v11.7.0, #225 : la clé de l'onglet Lumière est `key: 'light'`, et non `id: "lighting"` comme l'indiquait l'ancienne version de cette section.)*

Rendu :
- Un seul onglet est actif à la fois
- Cliquer change le contenu affiché — les deux sections ne sont jamais simultanément visibles
- Styles CSS `.page-tabs`, `.page-tab`, `.page-tab.active` (réutilisés depuis `BackstagePage`)

#### Badge de statut

Un **badge de statut** unique (en haut de la page) reflète **uniquement** l'état de l'éclairage Hue :

| Badge | Signification |
|---|---|
| 🟢 **Connecté** | Pont Hue trouvé et associé |
| 🟡 **Non associé** | Pont détecté, en attente d'appairage |
| 🔴 **Injoignable** | Pont connu mais actuellement indisponible |

L'état du son (actif/inactif) s'affiche **dans l'onglet Son lui-même**, pas dans le badge global — c'est un choix volontaire pour garder le badge dédié à la lumière.

### Onglet Lumière — Éclairage Hue

Réutilise intégralement le contenu existant de `AmbiancePage` (v10.0.0+). Voir section précédente ou `contracts/lighting.md` pour les détails.

**Composants** :
- Découverte du pont (étape 1)
- Appairage (étape 2)
- Gestion des ampoules et des scènes (étape 3)
- Sélecteur ON/AUTO/OFF pour la conduite en direct

#### Sous-onglets de Lumière (v11.7.0, #225, #223)

Une seconde barre d'onglets (`LIGHT_SUBTABS`, état `lightSubTab`, défaut `bridge`) sous l'onglet Lumière, visible à l'étape 3 (pont associé) seulement :

| `key` | Libellé | Contenu |
|---|---|---|
| `bridge` | Pont et ampoules | Pont, ampoules, scènes, sélecteur ON/AUTO/OFF |
| `groups` | Groupes | Composant `LightGroupsManager` (trois zones) |
| `effects` | Effets | Composant `AmbianceSettingsPanel` (effet et vitesse par zone et par moment) |

#### `LightGroupsManager` — groupes à trois zones (#225, révision 4)

**Fichiers** : `web/src/components/LightGroupsManager.jsx` + `LightGroupsManager.css` ; fonctions pures dans `web/src/utils/lightGroups.js` (brouillon `{ambiance, animateur, public}`, 12 groupes par zone).

**Rôle** : édite `lighting.groups` (config). Le brouillon est enregistré par `POST /config.json` (`{lighting:{groups:[…]}}`, remplacement complet). Le champ `id` d'un groupe est conservé ; il est omis tant qu'il est vide, et le serveur l'attribue. L'essai appelle `POST /api/lighting/groups/test` avec `{group: n}` (zone ambiance), `{group: "host<k>"}` (zone animateur) ou `{group: "public<k>"}` (zone public), et l'arrêt `POST /api/lighting/groups/test/stop`.

- **Trois sections de zone**, groupes ordonnés `g1` → `gN`, sans nom ; pastilles « Ambiance · g1 », « 🎤 Animateur · g1 », « 👥 Public · g1 ».
- **Création par zone**, réordonnancement des groupes dans leur zone (glisser-déposer ou flèches), déplacement d'ampoules entre groupes et zones (glisser-déposer).
- **Essai en séquence** : pendant les 6 pas, le bouton devient « ■ Arrêter l'essai » (infobulle « Étape i/6 »). Un essai remplace celui en cours.
- **« Choisir les effets de la zone »** (zones animateur et public) : ouvre le sous-onglet Effets sur cette zone.
- **Infobulles de désactivation** : « Enregistrez d'abord », « Groupe vide », « Éclairage d'ambiance désactivé », pont injoignable.
- **Colonne « Groupe »** de la liste d'ampoules : calculée depuis `lighting.groups` (config), et non depuis le champ `group` de `GET /api/lighting/lights`.
- **Avertissement** avant enregistrement si une ampoule groupée passe en rôle équipe.
- **Pont injoignable** : seul l'essai est indisponible ; l'édition des groupes reste possible.

#### Sous-onglet Effets — `AmbianceSettingsPanel` (v11.7.0, #223)

Le sous-onglet Effets rend le composant **mutualisé** `AmbianceSettingsPanel` (mode `global`), le même que le dialogue « Ambiance de la manche » (mode surcharge).

- **Fichiers** : `web/src/components/AmbianceSettingsPanel.jsx` ; helpers purs `web/src/utils/lightEffects.js` (chemins éditables, options, « (actuel) », applicabilité par zone) ; `web/src/utils/ambianceSettings.js` ; hook `web/src/hooks/useLightEffects.js`.
- **Un bloc par zone existante** : la zone ambiance, puis les zones animateur et public si elles ont au moins un groupe non vide. Chaque bloc a, pour chacun des trois moments, un sélecteur d'effet, un sélecteur de vitesse, et le bouton « ▶ Tester ».
- **Props utiles** : `sections={['light', 'lightEffects']}`, `catalog` (réponse de `GET /api/lighting/effects`), `zoneGroups` (nombre de groupes non vides par zone), `focusZone` (met en vue le bloc d'une zone), `onManageGroups`.
- **Chemins édités** : `light.effects.<zone>.<moment>` et `light.speeds.<zone>.<moment>`. En mode global, la page écrit `POST /config.json {lighting:{effects:{<zone>:{<moment>:v}}}}` (ou `speeds`).
- **Tester** : `POST /api/lighting/effects/{id}/try` avec `{zone, speed}` (`seconds` omis : le serveur applique sa durée par défaut, 5 s pour un effet de score seul, 10 s sinon ; la durée est lue dans la réponse `duration_ms`), puis `…/try/stop`. Les refus 409 (`reason` : `disabled`, `game`, `not_applicable`, `mode`) et 503 s'affichent en message. Le bouton est grisé avec infobulle quand aucun effet n'est choisi, quand l'effet ne s'applique pas à la zone, quand l'éclairage est désactivé, quand le pont est injoignable, et pendant une question en cours (phase autre que STOPPED / NEW_GAME / ENROLL, lue dans `GameContext`). Pour la zone ambiance seulement, il est aussi grisé quand le mode est forcé (ON, OFF) ou que le Flash est actif. `tryUnavailable(zone)` (`AmbiancePage.jsx`) fait foi ; le 409 `game` n'est qu'un filet de sécurité.
- **Badge de manche** : compte chaque couple (zone, moment) surchargé.
- **Valeur relue** : le réglage est affiché d'après la réponse serveur, jamais optimiste.
- **Vitesse « plafonnée »** : indiquée quand la durée d'un tick passerait sous 250 ms (champ `tick_ms` du catalogue).
- **Lien « Voir l'aperçu »** : sous le choix d'un effet, appelle `onShowEffect(id)` pour mettre en vue la carte du catalogue.

#### Éditeur d'effets — `LightEffectEditor` (v11.8.0, #210)

Ouvert dans le sous-onglet Effets de `AmbiancePage.jsx` (depuis « ＋ Nouvel effet », « ✎ Modifier », « 👁 Ouvrir » ou
« ⧉ Dupliquer »). Il **remplace** les réglages et le catalogue pendant l'édition, et reste monté, caché, quand on change de
sous-onglet (modifications gardées). Contrat : `light-effects.md` §11.1 à §11.10 ; format : `docs/LIGHT_EFFECTS.md` §16.

- **Fichiers** : `web/src/components/LightEffectEditor.jsx` + `.css` (fiche, onglets Grille / Texte, avertissements
  « commentaires », « ordre des actions », voisins remplacés, effet livré en lecture seule, fenêtres « Modifications non
  enregistrées » et « Retirer un groupe ? ») ; `EffectGrid.jsx` (variables en haut, bandeaux, `g*` en dernière ligne,
  menu de pas, « Ajouter / Retirer un groupe », colonnes en erreur) ; `EffectVariablesPanel.jsx` (bulle « ? » avec la suite
  lue dans `vars`, expressions départ / pas, erreur par `path`) ; `EffectBrush.jsx` (info-bulles, intensité) ; `ColorWheel.jsx`
  (roue maison, luminosité, `#RRGGBB`, couleurs récentes en `localStorage` `buzzcontrol.effects.recentColors`) ;
  `EffectTextTab.jsx` (onglet Texte) ; `EffectSimulator.jsx` (aperçu multi-tailles, une horloge) ; `EffectTryBar.jsx`
  (essai du brouillon par zone) ; `EffectNameDialog.jsx` (nom et identifiant à la création).
- **Logique pure** : `web/src/utils/effectDocument.js` — écrire ou vider une case, pas (ajouter, dupliquer, insérer, déplacer,
  supprimer), variables (ajout, type, ordre, suppression avec ses actions), groupes de la grille (`max(5, plus grand g<k>)`
  lignes + `g*`), document neuf, placement des erreurs par `path`. **Aucune analyse YAML et aucun calcul de trame dans le
  navigateur** : tout passe par le serveur.
- **Brouillon** : `web/src/hooks/useEffectDraft.js` — `GET …/{id}/source` (ou `initialDoc` pour un effet neuf ou une copie) ;
  `POST …/draft` après 300 ms, avec `groups` = 1, 3, 6, 12 plus les zones réelles, et `moment` ; les réponses périmées sont ignorées. Règle
  Grille ↔ Texte du §11.8 (le texte est régénéré seulement si la grille a été modifiée ; Texte → Grille refusé si le texte est
  invalide ou si `grid.editable` est faux). Enregistrer envoie `yaml` si le texte est la dernière source, `effect` sinon, et
  `create: true` au premier `PUT` d'une création. Les refus `400` / `413` / `503` sont du **texte brut** serveur et s'affichent
  tels quels ; `409 limit` a un message dédié.
- **Repères de test** : `data-testid` `effect-editor`, `effect-grid`, `cell-<colonne>-<cible>` (colonne : indice de pas,
  `pre`, `last`, `post`), `var-<nom>`, `effect-brush`, `effect-text`, `effect-errors`.
- **Props** : `id`, `initialDoc`, `create`, `zoneGroups`, `tryUnavailable`, `onStopTry`, `onDirtyChange`, `onClose`,
  `onSaved(catalogue)`, `onDuplicate(source, doc)`, `leaveRequest`, `onLeaveCancel`. Pas d'enfants : le simulateur et
  l'essai sont dans le composant. `previewGroups` est calculé en interne (1, 3, 6, 12 et les zones réelles, 8 au plus).
- **Catalogue (v11.8.0)** : `LightEffectsCatalogue` affiche « ＋ Nouvel effet », « ✎ Modifier » (personnalisé) / « 👁 Ouvrir »
  (livré, natif modifié) et « ⧉ Dupliquer », seulement si les props `onCreate` / `onEdit` sont fournies. `onDuplicate(effect,
  info)` ou, à défaut, `onCreate({…, from})`. `EffectNameDialog` refuse un identifiant déjà pris, mal formé ou réservé.
- **Simulateur** : une rangée par taille (1, 3, 6, 12, plus les zones réelles de taille différente), une seule horloge,
  lecture / pause, tick précédent / suivant, retour au début, réglette. Ne rejoue que les trames du **dernier brouillon
  valide** (`lastValidPreviews`). Clic sur un en-tête de pas : `seek`, le pas joué est surligné (`onColumn`).
- **Essai du brouillon** : `POST /api/lighting/effects/draft/try` avec `{effect|yaml, zone, speed: 1}` ; zones proposées en
  chips ; dernière zone partagée avec le catalogue (`readTryZone` / `saveTryZone`). « ■ Arrêter l'essai » → `…/try/stop`.
- **Garde** : « ← Retour au catalogue » demande confirmation si des modifications ne sont pas enregistrées. Quitter la page
  avec un éditeur modifié ouvre **la même fenêtre** (Enregistrer / Abandonner / Rester) pour : un clic sur un lien interne
  vers une autre page, et Précédent (une entrée d'historique « garde » est ajoutée tant que l'éditeur est modifié ; Suivant n'a pas de cible tant que cette entrée est en tête).
  « Enregistrer » puis reprise de la navigation ; « Abandonner » reprend la navigation (le clic est rejoué, ou
  `history.go(-2)` pour Précédent) ; « Rester » l'annule. La fermeture ou le rechargement de l'onglet passe par
  `beforeunload` : c'est l'invite native du navigateur, sans fenêtre de l'application.
  Fichiers : `web/src/hooks/useUnsavedGuard.js` (`useUnsavedGuard(dirty, { onBlocked, message })` ; sans `onBlocked`, repli
  sur `window.confirm`), branché dans `AmbiancePage.jsx` (`editorDirty` via `onDirtyChange` ; l'éditeur reçoit
  `leaveRequest { proceed }` et `onLeaveCancel`).
  **Limites** : l'application utilise `BrowserRouter` (pas de `useBlocker`) ; une navigation **programmatique**
  (`navigate()`) n'est pas interceptée — la page Ambiance n'en fait aucune, la Navbar pourrait en faire : à vérifier en QUALIF
  (clic sur chaque entrée de la Navbar avec un éditeur modifié). La garde Précédent laisse une entrée d'historique en plus
  après enregistrement ou fermeture de l'éditeur. L'invite `beforeunload` du navigateur est un dialogue natif : à prévoir
  dans la procédure manuelle.
- **`LightEffectPreview`** : `BulbRow` extrait pour réutilisation ; le catalogue est inchangé.

#### Catalogue des effets — `LightEffectsCatalogue` et `LightEffectPreview` (v11.7.0, #299)

**Fichiers** : `web/src/components/LightEffectsCatalogue.jsx` + `.css` (cartes, bandeau d'erreurs, recharger, essai) ; `web/src/components/LightEffectPreview.jsx` (aperçu animé) ; `web/src/utils/lightEffects.js` (`TRY_EVENT`, `TRY_SECONDS`, `visibleZones`, `formatSpeed`).

- **Props de `LightEffectsCatalogue`** : `catalog` (réponse normalisée de `GET /api/lighting/effects`, via `useLightEffects`), `lighting` (section `lighting` de `config.json`, pour « utilisé : … » d'après les réglages globaux), `zoneGroups` (groupes non vides par zone), `onReload()` (`POST /api/lighting/effects/reload`), `onTry(id, zone)` (`POST /api/lighting/effects/{id}/try`, corps `{zone}` ; vitesse ×1, durée par défaut du serveur), `onStopTry()` (`…/try/stop`), `tryUnavailable(zone)` (raison ou `''`), `onManageGroups()`, `focus` (`{id, n}` : carte à mettre en vue), `onCatalogue(catalogue)` (v11.8.0, #305 : catalogue renvoyé par l'import ou la suppression, appliqué par le parent ; à défaut, `onReload()`).
- **Import, téléchargement, suppression (v11.8.0, #305)** : `LightEffectsCatalogue` fait lui-même les appels `fetch` (`POST /api/lighting/effects/import`, `DELETE /api/lighting/effects/{id}`) et le lien « Télécharger » (`GET …/{id}/download`). Les composants et fonctions du panneau de résultat sont dans `web/src/components/LightEffectsImport.jsx` : `postImport(files, onConflict)` (lit le texte des erreurs 400 et 413, qui sont du texte brut et non du JSON), `requestDelete(id)`, `ImportResults` (une ligne par fichier, « Fermer »), `ConflictDialog` (Remplacer / Garder les deux / Annuler / Échap, un fichier à la fois, renvoi du seul fichier concerné avec `on_conflict`), `Modal`. Le dépôt de fichiers porte `data-testid="catalogue-dropzone"`.
- **Choix de la zone d'essai (v11.8.0, #305)** : un `<select>` (`aria-label` « Zone où jouer l'essai ») accolé au bouton « Essayer sur la salle » liste les zones visibles (`visibleZones` : ambiance, plus les zones qui ont des groupes). Le choix est gardé en `localStorage` (`buzzcontrol.effects.tryZone`) ; une zone sans groupe, Ambiance exceptée, n'est pas proposée. Le grisage par zone lit `applicable[zone]` ; sa raison s'affiche en infobulle.
- **Rechargement côté page (v11.8.0, #305)** : `useLightEffects.applyCatalogue(data)` remplace le catalogue par la réponse normalisée ; `AmbiancePage` le passe en `onCatalogue`.
- **Un seul aperçu et un seul essai à la fois** : un essai du catalogue et un « Tester » des réglages ne tournent jamais ensemble. Le dernier lancé remplace l'autre : l'événement fenêtre `TRY_EVENT` (`'buzzcontrol:effect-try'`) prévient l'autre composant.
- **`LightEffectPreview`** : rejoue les trames de `GET /api/lighting/effects/{id}/preview?groups=N&moment=…`. Le navigateur ne calcule rien : il lit `frames[]` (`at_ms`, `tick`, `step`, `groups[]` avec `color` et `intensity`) à partir de `at_ms`. `stepLabel(step)` traduit `pre` en « PRE », `pas:<n>` en « pas n », `dernier` en « dernier ». Le cache de l'aperçu est invalidé par un numéro de version du catalogue, qui change à chaque rechargement.
- **Étiquettes d'origine** : `ORIGIN_BADGE` — `native` → « natif », `user` → « personnalisé », `override` → « natif modifié ».
- Pas de `fade_ms` dans les trames de l'aperçu : pas de fondu (§4.2).

### Onglet Son — Bruitages d'événement

**Fichier** : `web/src/components/SoundsManager.jsx`

**Description** : Tableau de gestion des bruitages (15 depuis v11.6.0) — affichage de l'état (défaut/personnalisé), durée, et trois actions.

#### Interrupteur général

En haut de l'onglet Son, un **bascule ON/OFF** pour activer/désactiver les bruitages :

```jsx
<div className="sound-toggle">
  <label>
    <input type="checkbox" checked={soundEnabled} onChange={handleToggleSound} />
    Bruitages d'événement
  </label>
  <span className="hint">Redémarrage du serveur requis</span>
</div>
```

**Comportement** :
- **OFF → ON** : Demande un redémarrage du serveur (contexte audio doit être initialisé)
- **ON → OFF** : Immédiat, aucun redémarrage

État affiché aussi dans la pastille (badge `active` en haut de l'onglet).

#### Tableau des bruitages — `SoundsManager`

Pour chaque cue, une ligne affiche :

| Colonne | Contenu |
|---|---|
| **Nom** | Identifiant de la cue (ex: `depart`, `temps-ecoule`) |
| **Origine** | Étiquette « Défaut » ou « Personnalisé » |
| **Durée** | Affichée en secondes (ex: `0.42 s`) |
| **Action 1 : Écouter ici** | Lien `<audio>` qui joue le fichier dans le navigateur (sur votre ordinateur) |
| **Action 2 : Tester sur l'enceinte** | Bouton POST vers `/api/sounds/{cue}/test`, attend une réponse `{result: "played"|"disabled"|"unavailable"}` |
| **Action 3 : Restaurer** | Bouton `POST /api/sounds/{cue}/restore` — **n'apparaît que si la cue est personnalisée** |
| **Téléverser** | Champ `<input type="file" accept=".wav" />` pour remplacer le son |

**État du fichier téléversé** :

```jsx
<FormData> formData;
formData.append("file", file);
const response = await fetch(`/api/sounds/${cue}`, { method: "POST", body: formData });
const result = await response.json();

// Réponse 200
{
  "status": "ok",
  "cue": "depart",
  "custom": true,
  "duration_seconds": 0.42,
  "warning": null   // ou message si durée > ~2 s
}
```

| Cas | Affichage |
|---|---|
| ✅ Fichier accepté | Ligne de la cue se rafraîchit, origine passe à « Personnalisé », bouton Restaurer apparaît |
| ⚠️ Avertissement (durée > ~2 s) | Message jaune « Ce son est long et risque de déborder sur l'événement suivant », mais accepté |
| ❌ Fichier refusé (format ou durée > 5 s) | Message d'erreur rouge expliquant le problème (`400` : lisez le corpus d'erreurs dans `contracts/http-endpoints.md` §Sound `POST /api/sounds/{cue}`) |

#### Bouton global « Restaurer tous les sons livrés »

En bas du tableau `SoundsManager` :

```jsx
<button onClick={handleRestoreAllSounds} className="btn btn-secondary">
  🔄 Restaurer tous les sons livrés
</button>
```

**Effet** : `POST /api/sounds/restore-defaults` — régénère tous les bruitages (15 depuis v11.6.0) et le décompte, écrase tous les personnalisés.

**Dialogue de confirmation** : « Restaurer les N bruitages et le décompte par défaut ? » (N = nombre de bruitages reçus du serveur : 15 depuis v11.6.0), suivi du nombre de sons personnalisés qui seront remplacés, puis « Cette action ne peut pas être annulée. ». Toast de succès : « Les N bruitages et le décompte ont été restaurés. »

#### Résultat du test sur l'enceinte

Quand l'utilisateur clique « Tester sur l'enceinte », il reçoit un des trois messages :

```json
{ "result": "played" }
```

Affichage : « ✅ Son envoyé à l'enceinte »

```json
{ "result": "disabled" }
```

Affichage : « ⚠️ Bruitages désactivés — rien n'a été joué »

```json
{ "result": "unavailable" }
```

Affichage : « ❌ Enceinte indisponible — rien n'a été joué »

**⚠️ Aucun verdict automatique de succès auditif** — l'interface affiche seulement si le son a **quitté le serveur**. L'utilisateur doit écouter réellement pour confirmer.

### Hooks et état

**Fichier** : `web/src/hooks/useSoundStatus.js`

Hook symétrique de `useLighting` pour pollster l'état du son :

```jsx
const { status, enabled } = useSoundStatus();
// status: "active" | "disabled" | "unavailable"
// enabled: bool
```

Utilisé pour afficher le badge et la pastille de statut.

**Fichier** : `web/src/utils/soundState.js`

Utilitaires pour normaliser l'état du son, appels d'API, stockage d'état local.

### Styles

**Fichier** : `web/src/pages/AmbiancePage.css`

Classes `.sound-*` préfixées (ex: `.sound-toggle`, `.sound-table`, `.sound-cue-row`) — **aucune collision** avec les styles `.lighting-*` existants. Tous les styles sont scoped sous `.ambiance-page`.

## Interface v11.4.0 — popover Ambiance, catégories, roue des lettres

Sources : `contracts/wheel-component.md`, `contracts/rafale.md` §15.7–§15.8, `contracts/websocket-actions.md` §CATEGORIES_CHANGED.

### Popover « Ambiance » de l'en-tête (#284, #286)

- Bouton d'en-tête unique qui ouvre un popover (classe `.navbar-popover`) : commandes d'éclairage (ON / AUTO / OFF, Flash) et interrupteur **Son** (`sound.muted`).
- Quand l'éclairage est désactivé (`lighting.enabled`), les commandes sont inactives et un lien mène à **Ambiance › Lumière**.
- Le popover ne déborde plus de l'écran (#284).

### Dialogue « Gérer les catégories » (#285)

- Composant `CategoryManagerDialog`, ouvert par le bouton « ⚙ Gérer… » de la barre de filtre par catégorie de la page Questions (sous « Equilibre des categories »).
- Colonnes : couleur, icône, nom, nombre de questions, pilotage de l'ambiance, actions. Création, renommage, couleur, icône et suppression (choix `reassign` ou `delete`) passent par `/api/categories`.
- Le formulaire de création est dans ce dialogue seulement : l'éditeur de question n'a plus de bouton « Gérer » ni « Créer ».
- Hook `useCategories` : applique la liste reçue dans `CATEGORIES_CHANGED` sans refetch ; la page ne réagit plus à l'évènement `QUESTIONS` pour les catégories.

### Roue des lettres (#282)

- Composant générique `Wheel` (`contracts/wheel-component.md`) : segments, segment courant, présentation `strip` (bandeau) ou `arc`, normalisation modulo n. Pas d'animation de mouvement (`motion` réservé à v12.0).
- Adaptateur `RafaleLetterWheel` pour la TV (`PlayerDisplay.jsx`, RAFALE STARTED) : 26 segments A–Z, segment courant = `RAFALE_CURRENT_LETTER`, lettres absentes de `RAFALE_LETTERS` grisées sauf la courante. `#` n'a pas de segment.
- La TV n'ajoute aucune zone quand l'option est désactivée. Les zones basses restent en `overflow: hidden`, unités `vh`/`vw`.

