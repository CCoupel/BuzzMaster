# Modèles de Données - BuzzControl

Ce document décrit les structures de données utilisées par le serveur BuzzControl.

## Game State

```json
{
  "PHASE": "STOP|PREPARE|READY|START|PAUSE",
  "DELAY": 30,
  "CURRENT_TIME": 25,
  "QUESTION": {
    "ID": "1",
    "QUESTION": "Question text",
    "ANSWER": "Answer text",
    "POINTS": 10,
    "TIME": 30,
    "MEDIA": "/question/1/media.jpg",
    "MEDIA_ANSWER": "/question/1/answer.jpg",
    "STATUS": "AVAILABLE|STARTED|STOPPED|REVEALED"
  },
  "PAGE": "GAME|SCORES|..."
}
```

## Team (Équipe) — v5.7.25, #113

```typescript
interface Team {
  NAME: string                    // Nom de l'équipe
  COLOR: number[]                 // Couleur RGB [R, G, B] (ex: [255, 26, 26])
  COLOR_NAME?: string             // Clé palette (#113, ex: "rouge", "bleu-profond") — voir Palette d'équipes
  SCORE: number                   // Score total (calculé: TEAM_POINTS + somme joueurs)
  TEAM_POINTS: number             // Points équipe (indépendants des joueurs)
  TIME: number                    // Timestamp du buzz (microsecondes, 0 si non buzzé)
  STATUS: "READY" | "PAUSE"       // État de l'équipe
  BUMPER: string                  // ID du bumper gagnant (après buzz)
  READY: boolean                  // true si l'équipe est prête
}
```

**Notes** :
- `COLOR` = Tableau RGB `[R, G, B]` (entiers 0-255), jamais en hex
- `COLOR_NAME` = Clé palette (#113 v5.7.25). **Écrit par le frontend** à chaque sélection ou attribution automatique. Permet résolution LED exacte (v5.7.25+). Absent sur équipes antérieures → fallback par teinte. Optionnel dans contrat, **toujours renseigné** par frontend courant.
- `SCORE` = Total calculé (TEAM_POINTS + somme des scores joueurs)
- `TEAM_POINTS` = Points attribués uniquement à l'équipe
- `TIME` > 0 signifie qu'un joueur de l'équipe a buzzé
- `BUMPER` = ID du premier joueur à buzzer
- `READY` = true si l'équipe est prête (tous buzzers connectés)

## Identité d'équipe et TEAMS_LOCKED — v11.2 (#249)

- **Identité** : la clé de la map `teams` est l'identité de l'équipe. `Team.NAME` en est une copie, **toujours
  égale à la clé** (corrigée à l'enregistrement et au chargement, `contracts/models.md` §Identité d'une équipe).
- **`GameState.TEAMS_LOCKED`** : booléen, sans `omitempty`. Vrai de la sélection d'une question jusqu'à son
  `REVEALED` (drapeau du moteur, pas déduit de la phase). Faux au démarrage.
- **Report au renommage** : liste fermée des champs indexés par équipe, dans `contracts/game-state.md`
  §`TEAMS_LOCKED` (`ARDOISE_ANSWERS`, `MEMORY_TEAM_*`, `RAFALE_TEAM_*`, `MEMORY_PAIR_OWNERS`,
  `MEMOTION_CARD_TEAMS`, listes et équipes courantes, historique des points). Tout nouveau champ indexé par
  équipe doit y être ajouté.

## SCORE_CHANGE et DISPLAY d'historique — v11.2 (#252)

- **`GameState.SCORE_CHANGE`** : `{SEQ, DISPLAY, TEAMS, PLAYERS}`, toujours sérialisé, listes jamais `null`. Défaut
  `{SEQ: 0, DISPLAY: true, TEAMS: [], PLAYERS: []}`. Décrit la **dernière modification manuelle** de score
  (`contracts/game-state.md` §`SCORE_CHANGE`).
- **`GameState.SCORE_CHANGE.GAINS`** (v11.2.1, #265) : `{TEAM, POINTS}[]`, toujours sérialisé, `[]` par défaut, jamais
  `null`. Variation nette de score par équipe de la même modification (même `SEQ`). Non persisté
  (`contracts/game-state.md` §`SCORE_CHANGE.GAINS`).
- **`GameEvent.DISPLAY`** (historique `POINTS_AWARDED`) : `*bool`, `omitempty`. Absent = visible (anciens fichiers) ;
  `false` = correction cachée, enregistrée pour l'audit. Une correction cachée **n'est pas** comptée dans la règle
  « déjà créditée » (`AWARDED_TEAMS`).

## LAUNCH_LOCK — verrou de la popup « Lancer la partie » (v11.2, #253)

- **`GameState.LAUNCH_LOCK`** : `{ ACTIVE: boolean, OWNER: string, SINCE: number, EXPIRES_AT: number }`, toujours
  sérialisé. Défaut `{ACTIVE: false, OWNER: "", SINCE: 0, EXPIRES_AT: 0}`.
- `OWNER` = `CLIENT_ID` de la connexion propriétaire, reçu dans `HELLO_ACK`. `SINCE` et `EXPIRES_AT` sont en
  millisecondes epoch.
- Diffusé aux clients `admin` et `anim` seulement, retiré des charges TV et VJoueur.
- Non persisté : faux au démarrage.

## Niveau d'attribution et QCM_WRONG_PENALTY — v11.2 (#254)

- **`Question.POINTS_TARGET`** (`TEAM` ou `PLAYER`) : défaut au chargement (`game.DefaultPointsTarget`). `TEAM` pour QCM,
  ARDOISE, MEMORY, MEMOTION, RAFALE, PICTO et RAFALE_PICTO ; `PLAYER` pour SPEEDY. Une valeur enregistrée est respectée pour SPEEDY, QCM et ARDOISE.
  **Changement** : une ancienne question ARDOISE sans `POINTS_TARGET` passe de `PLAYER` à `TEAM`.
- **`Question.QCM_WRONG_PENALTY`** (question QCM seulement) : entier de −100 à 0, **0 = aucune pénalité** (défaut). Absent,
  invalide ou non entier → 0, sans faire échouer le chargement de la question. Aucune réécriture des fichiers existants.
  Ce n'est **pas** un coefficient d'indices : `QCM_PENALTY_1` (0,67) et `QCM_PENALTY_2` (0,33) sont les coefficients.
- **`AWARDED_TEAMS.PLAYERS`** et **`TEAMS[].TEAM_LEVEL`** : voir `docs/WEBSOCKET_PROTOCOL.md`.

## Bumper — ANSWERED_COLOR et ANSWER_COLOR (v11.2, #255)

- **`ANSWER_COLOR`** : couleur **assignée** au joueur physique à l'affectation, écrasée par la couleur pressée au buzz QCM,
  jamais remise à zéro. Sert à la couleur des LED, de la `TeamCard` et de `PLAYER_COLOR` dans l'historique. **Ne dit pas si le
  joueur a répondu** : elle survit d'une question à l'autre.
- **`ANSWERED_COLOR`** : couleur de la réponse donnée à la **question courante**, `""` sinon.
  - Écrite au buzz QCM enregistré (`ProcessButtonPress`), pour un joueur physique comme pour un VJoueur. Jamais pour un autre type
    de question, ni pour un buzz ignoré.
  - Remise à `""` partout où `TIME` est remis à zéro (dont `Ready()`).
  - **Invariant** : `ANSWERED_COLOR ≠ ""` ⇒ `TIME > 0` et question courante de type QCM.
  - Toujours sérialisée, `""` compris (pas d'`omitempty`).
  - Une sauvegarde ou un fichier de bumpers sans la clé se charge avec `""`, sans migration.

## Manches — rounds.json, ROUND_ID, ORDER (v11.2, #245)

Source : `contracts/models.md` §Manches.

- **`Round`** : `{ ID: "r1", NAME: "…" }`. `ID` attribué par le serveur, jamais réutilisé. `NAME` : 1 à 60 caractères après
  suppression des espaces de bord ; doublons autorisés.
- **`data/files/questions/rounds.json`** : `{ "ROUNDS": Round[], "NEXT_ID": number }`. Il vit dans le dossier des questions.
  Absent = aucune manche. `loadQuestions` ne lit que les sous-dossiers, donc ce fichier n'est jamais pris pour une question.
- **`question.json`** : `ROUND_ID`. Absent, `""` ou inconnu (manche supprimée, restauration partielle) = « Sans manche ».
  Aucune migration : les fichiers existants restent sans `ROUND_ID`.
- **Ordre** : 1. « Sans manche » en premier ; 2. les manches dans l'ordre de `ROUNDS` ; 3. `ORDER` croissant, puis `ID`.
  Même règle en JS (`questionOrder.js`) et en Go (`getNextQuestionPayload`), avec un test de parité.
- **Normalisation de `ORDER`** : nombre JSON → partie entière (troncature) ; chaîne entièrement entière (`"5"`, espaces de bord permis)
  → cet entier ; `"5abc"`, `"7.9"` ou absent/`null` → repli sur la valeur de l'`ID` si elle est entièrement numérique ; `ID` non numérique
  sans `ORDER` valide → pas de repli, placé après les questions qui ont un rang.
- **Égalité** : `ID` numériques d'abord, par valeur croissante, puis les autres par ordre lexicographique.
- **Question de la manche** : `ORDER` = position dans son groupe (0-based), réécrit par `ROUNDS_UPDATE`.
- **Repli d'affichage** (manches repliées) : préférence locale du navigateur (`localStorage`), jamais envoyée au serveur.
- **`ROUND_CONTEXT`** (`GameState`) : `{ ROUND_ID, ROUND_INDEX, ROUND_COUNT, POSITION, TOTAL, FIRST_OF_ROUND }`, calculé par le serveur à
  chaque `READY`, après `ROUNDS_UPDATE`, `DELETE` et `NEW_GAME`.

## Champs retirés ou neutralisés pour les tablettes (v11.2, #258)

Source : `contracts/vplayer-payload-filter.md` §7.5 (liste exhaustive, référence du test de non-régression).

**Retirés** (clé absente) :
- `GAME.QUESTION.QCM_CORRECT`, `ANSWER`, `MEDIA_ANSWER` : avant `REVEALED` ;
- `GAME.QUESTION.EXPLANATION` : toujours ;
- `MOTION_CARDS[i]` et `MEMOTION_ACTIVE.STATE` : `ANSWER_TEXT`, `ANSWER_IMAGE`, `ANSWER`, `QCM_CORRECT`, tant que la carte n'est pas révélée ;
- `ARDOISE_ANSWERS`, `LAUNCH_LOCK` : toujours ;
- `QUIZ_OBJECTIVES`, `ENTRACTE_CONFIG_SAVED`, `NETWORK` : toujours ;
- `bumpers[*].FIRMWARE_VERSION`, `IS_OUTDATED`, `OTA_STATUS`, `OTA_PERCENT`, `ACK_PENDING` : toujours.

**Neutralisés** (clé conservée, valeur `0` ou `""`) pour les autres équipes, pendant les réponses ouvertes :
- `bumpers[x]` : `TIME`, `BUTTON`, `STATUS`, `ANSWER_COLOR`, `ANSWERED_COLOR`, `HINTS_AT_BUZZ` ;
- `teams[t]` : `TIME`, `BUMPER`, `STATUS`.

**Conservés** : `NAME`, `TEAM`, `SCORE`, `CONNECTED`, `CONN_STATE`, `IS_VIRTUAL`, `IS_VPLAYER`, `READY` ; les champs du destinataire et de ses coéquipiers ;
`teams[*]` : `NAME`, `COLOR`, `SCORE`, `MEMBERS` ; `QCM_ANSWERS` (les choix, pas la bonne réponse) ; les états MEMORY, MEMOTION et RAFALE ;
scores, classements, `SCORE_CHANGE`, `REMOTE`, `ENTRACTE*`, `ROUNDS`, `ROUND_CONTEXT`.

**Règle** : toute nouvelle clé qui porte une réponse, une bonne réponse, un média de réponse ou une note animateur doit être
ajoutée à la liste retirée ou neutralisée, dans le même commit que son contrat.

## Palette d'équipes — v5.7.25, #113

16 couleurs = 8 teintes × 2 tons. Ton vif `S=100% L=55%`, ton profond `S=100% L=35%`.

| Rang | Clé | Nom | RGB | Teinte |
|------|-----|-----|-----|--------|
| 1 | `rouge` | Rouge | `[255, 26, 26]` | 0° |
| 2 | `orange` | Orange | `[255, 133, 26]` | 28° |
| 3 | `jaune` | Jaune | `[255, 217, 26]` | 50° |
| 4 | `vert` | Vert | `[26, 255, 83]` | 135° |
| 5 | `cyan` | Cyan | `[26, 236, 255]` | 185° |
| 6 | `bleu` | Bleu | `[26, 94, 255]` | 222° |
| 7 | `violet` | Violet | `[159, 26, 255]` | 275° |
| 8 | `rose` | Rose | `[255, 26, 159]` | 325° |
| 9 | `rouge-profond` | Grenat | `[179, 0, 0]` | 0° |
| 10 | `orange-profond` | Ambre | `[179, 83, 0]` | 28° |
| 11 | `jaune-profond` | Or | `[179, 149, 0]` | 50° |
| 12 | `vert-profond` | Émeraude | `[0, 179, 45]` | 135° |
| 13 | `cyan-profond` | Turquoise | `[0, 164, 179]` | 185° |
| 14 | `bleu-profond` | Marine | `[0, 54, 179]` | 222° |
| 15 | `violet-profond` | Indigo | `[104, 0, 179]` | 275° |
| 16 | `rose-profond` | Magenta | `[179, 0, 104]` | 325° |

**Ordre d'attribution** : rangs 1→16 (8 tons vifs puis 8 tons profonds). Au-delà de 16 équipes, recycle au rang 1.

**Invariant d'affichage** : ces 16 valeurs sont invariantes par `boostTeamColor()` (saturation déjà 100%, luminosité déjà dans [35%, 65%]). RGB stocké = RGB affiché.

**Sources de vérité** :
- Frontend : `web/src/constants/colors.js` (`TEAM_COLORS`)
- Backend : `cmd/server/main.go` (`teamColorPalette`)
- Contrat : `contracts/models.md` — **les deux sources doivent rester strictement identiques**

## Teams and Bumpers

```json
{
  "teams": {
    "team_id": {
      "NAME": "Team Name",
      "COLOR": [255, 26, 26],
      "COLOR_NAME": "rouge",
      "SCORE": 100,
      "TIME": 123456,
      "STATUS": "READY|PAUSE",
      "BUMPER": "winning_bumper_id"
    }
  },
  "bumpers": {
    "bumper_id": {
      "NAME": "Player Name",
      "TEAM": "team_id",
      "SCORE": 50,
      "TIME": 123456,
      "BUTTON": "A",
      "STATUS": "READY|PAUSE",
      "VERSION": "1.0.0",
      "ANSWER_COLOR": "RED|GREEN|YELLOW|BLUE",
      "ANSWERED_COLOR": "RED|GREEN|YELLOW|BLUE|\"\"",
      "HINTS_AT_BUZZ": 0,
      "IS_VIRTUAL": false,
      "CONNECTED": true,
      "CONN_STATE": "green"
    }
  }
}
```

### Badge de Connexion (CONN_STATE) - v5.7.13, #109

Champ **CONN_STATE** : état enrichi du badge de connexion (4 niveaux), distinct du champ brut `CONNECTED`.

| État | Valeur | Affichage | Déclencheur | Durée |
|------|--------|-----------|-------------|-------|
| **HIDDEN** | `""` (vide) | Aucune icône | Déconnexion confirmée + ACK reçu, ou bumper non participant | Permanent |
| **ORANGE** | `"orange"` | ⚠ Orange | Déconnexion WebSocket détectée | Jusqu'à reconnexion |
| **RED** | `"red"` | ⚠ Rouge | Déconnexion + message perdu (LED_SET, OTA, WIFI_CONFIG sans ACK) | Jusqu'à reconnexion |
| **GREEN** | `"green"` | ✅ Vert | Reconnexion établie, ACK reçu | 2s minimum, puis caché après `ConfirmDelivery` |

**Règles critiques** :
- **Visible uniquement pour participants** : `TEAM != ""` (bumpers non assignés restent toujours `""`)
- **Toujours sérialisé** : pas de `omitempty` (évite pertes d'état côté frontend)
- **Partagé** : même machine d'état `transitionConnUnsafe` pour buzzers physiques ET VJoueurs
- **Transitions** :
  - `Hidden|Orange|Red + Disconnect → Orange`
  - `Orange|Red + MessageLost → Red`
  - `Orange|Red + Reconnect → Green` (timer 2s minimum)
  - `Green + ConfirmDelivery (même timestamp) → Hidden`
  - `Green + Disconnect → Orange`

**Backend** : Piloté par `engine.TransitionConn(bumperID, event)` avec événements :
- `ConnEventDisconnect` : perte WebSocket
- `ConnEventMessageLost` : message perdu (LED_SET/OTA/WIFI sans ACK)
- `ConnEventReconnect` : reconnexion établie
- `ConnEventDeliveryConfirmed` : ACK reçu

**Frontend** : `ConnectionBadge.jsx` affiche l'icône et la couleur selon `bumper.CONN_STATE`, filtré sur `bumper.TEAM != ""`.

### Identité par ID (PlayerConnectPayload.ID) - v5.7.20, #109 R1

Nouveau champ optionnel dans le payload de reconnexion WebSocket VJoueur.

| Champ | Type | Obligatoire | Description |
|-------|------|-------------|-------------|
| `ID` | string | ❌ | Identifiant unique stocké (UUID ou hash) pour identifier un VJoueur lors de reconnexion |

**Comportement** :
- **Reconnexion par ID** : si le `ID` est reconnu et le bumper existe, reutilise le bumper (nom rafraîchi si nécessaire), `Connected=true`, `ConnEventReconnect`.
- **Nom déjà pris** : si le nom est assigné à un autre bumper connecté ou déconnecté, rejette avec `PLAYER_REJECTED` (raison: `NAME_TAKEN`).
- **ID périmé** : si l'`ID` n'est pas résolu, fallback sur identification par nom — peut également rejeter si nom en conflit.

**Avantages** : Élimine tout risque de fusion/perte de données sur collision de nom (ex: deux VJoueurs "Alice" qui se reconnaissent par le même ID perdu d'une session antérieure).

**Implémentation côté frontend** : `EnrollPage.jsx` stocke l'`ID` en localStorage, `VPlayerPage.jsx` l'envoie dans `PlayerConnectPayload`. `VPlayerPage.jsx` affiche un écran bloquant `PLAYER_REJECTED` avec redirection auto 3s si le serveur rejette.

## Question (SPEEDY type)

```json
{
  "ID": "1",
  "QUESTION": "What is 2+2?",
  "ANSWER": "4",
  "TYPE": "SPEEDY",
  "POINTS": 10,
  "TIME": 30,
  "MEDIA": "/question/1/image.jpg",
  "MEDIA_ANSWER": "/question/1/answer.jpg"
}
```

> **Note**: Type `NORMAL` est renommé `SPEEDY` depuis v5.7.1. Les fichiers existants avec `"TYPE": "NORMAL"` sont convertis automatiquement à la lecture.

### Champs communs à tous les types de questions

| Champ | Type | Obligatoire | Description | Depuis |
|-------|------|-------------|-------------|--------|
| `ID` | string | ✅ | Identifiant unique numérique (chaîne) | v1.0 |
| `QUESTION` | string | ✅ | Énoncé de la question | v1.0 |
| `ANSWER` | string | ✅ | Réponse attendue (chaîne libre) | v1.0 |
| `TYPE` | string | ✅ | Type de question : `SPEEDY`, `QCM`, `MEMORY`, `MEMOTION`, `ARDOISE` | v1.0 |
| `POINTS` | int | ✅ | Points de base accordés | v1.0 |
| `TIME` | int | ✅ | Durée du chronomètre (secondes) | v1.0 |
| `MEDIA` | string | ❌ | Chemin de l'image/vidéo de la question | v1.0 |
| `MEDIA_ANSWER` | string | ❌ | Chemin de l'image/vidéo de la réponse | v1.0 |
| `EXPLANATION` | string | ❌ | Note d'explication (animateur seul, floutée jusqu'à REVEALED) | v6.4.0 (#168) |
| `SOUND` | string | ❌ | Chemin du fichier WAV audio attaché à la question | v11.1.0 (#219) |
| `SOUND_TIMER_DELAYED` | boolean | ❌ | Si `true`, le chronomètre démarre à la fin du son ; si `false`, simultanément avec le son | v11.1.0 (#219) |

**Note sur `EXPLANATION`** (v6.4.0, #168) :
- Affiché **uniquement** sur `/anim`, jamais sur `/admin`, `/tv`, `/player`
- Floutée avant phase `REVEALED`, révélée par appui maintenu (même geste que `ANSWER`)
- Permanente et lisible en `REVEALED`
- Persistance optionnelle (`omitempty` en JSON) — aucune migration requise
- Survit à la réédition de la question

**Note sur `SOUND` et `SOUND_TIMER_DELAYED`** (v11.1.0, #219) :
- **Structurellement commun à tous les types** — le champ `SOUND` s'attache à n'importe quel `Question`, peu importe son type (`SPEEDY`, `QCM`, `ARDOISE`, `MEMORY`, `MEMOTION`, `ENTRACTE`, `RAFALE`), **pas de garde serveur**.
- **Restriction d'affichage = décision d'éditeur frontend** — l'interface d'édition (QuestionsPage.jsx) expose le bloc son aux types `SPEEDY`, `QCM`, `ARDOISE`, et depuis v11.6.0 (#235) aussi à `MEMORY`, à l'hôte `MEMOTION` (libellé « Son de la manche ») et à `ENTRACTE` (libellé « Son de l'entracte ») ; aucune barrière serveur n'empêche une question d'un autre type de porter un son.
- **v11.6.0 (#235) — `SOUND_TIMER_DELAYED` forcé à faux pour l'hôte `MEMOTION` et `ENTRACTE`** : ces deux types n'ont pas de « Chrono démarre » dans l'éditeur ; le champ, s'il est reçu, est écrit `false`. Pour `MEMORY`, le champ est écrit tel quel et n'a d'effet que sur le chronomètre global existant (à vérifier en QUALIF).
- Chemin canonique — relative à `data/files/questions/{question-id}/` (ex: `sound_12345.wav` → `/question/{id}/sound_12345.wav`). Nom réel généré : `sound_<nombre-aléatoire>.wav`.
- Format WAV canonique : PCM 16 bits, 44 100 Hz, stéréo. Durée maximale **30 secondes**, taille maximale **6 Mio**.
- Téléversement via `POST /questions` (multipart `sound`, `sound_cleared`, `sound_timer_delayed`), suppression via flag `sound_cleared` (supprime le fichier disque).
- Persistance optionnelle (`omitempty` en JSON) — un enregistrement sans son survit à la réédition — survit à la réédition.
- `SOUND_TIMER_DELAYED` détermine le couplage au chronomètre de réponse : `false` (défaut) = démarre simultanément ; `true` = le chronomètre attend la fin du son avant de démarrer. Cette configuration est **strictement une propriété de la question**, pas du type (deux questions SPEEDY différentes peuvent faire des choix opposés).

## Question (QCM type)

```json
{
  "ID": "2",
  "QUESTION": "Quelle est la capitale de la France?",
  "ANSWER": "Paris",
  "TYPE": "QCM",
  "QCM_ANSWERS": {
    "RED": "Londres",
    "GREEN": "Paris",
    "YELLOW": "Berlin",
    "BLUE": "Madrid"
  },
  "QCM_CORRECT": "GREEN",
  "QCM_HINTS_ENABLED": true,
  "POINTS": 10,
  "TIME": 30,
  "MEDIA": "/question/2/image.jpg",
  "MEDIA_ANSWER": "/question/2/answer.jpg"
}
```

### QCM Hints & Penalties (v2.38.0)

Système d'indices automatiques pour les questions QCM avec pénalités de points configurables.

**Champs Question :**
- `QCM_HINTS_ENABLED`: boolean (défaut: false) - Active les indices automatiques
- `QCM_HINT_THRESHOLD_1`: float64 (défaut: 0.25) - Seuil du 1er indice (% du temps restant)
- `QCM_HINT_THRESHOLD_2`: float64 (défaut: 0.125) - Seuil du 2ème indice (% du temps restant)
- `QCM_PENALTY_1`: float64 (défaut: 0.67) - Multiplicateur de points après 1 indice (67%)
- `QCM_PENALTY_2`: float64 (défaut: 0.33) - Multiplicateur de points après 2 indices (33%)

**Champs GameState :**
- `QcmInvalidated`: []string - Liste des couleurs invalidées (ex: `["RED", "YELLOW"]`)

**Champs Bumper :**
- `HINTS_AT_BUZZ`: int - Nombre d'indices donnés au moment où le joueur a buzzé (pour pénalité individuelle)

**Logique d'invalidation :**
- Seuil 1 : configurable (défaut 25% du temps restant) → invalide 1 mauvaise réponse aléatoire
- Seuil 2 : configurable (défaut 12.5% du temps restant) → invalide 1 autre mauvaise réponse

**Contraintes de sécurité :**
- Minimum 1s entre les deux indices
- Seuil 2 >= 1s avant la fin du jeu
- Si contraintes non respectables → indices désactivés

**Calcul des seuils (exemple avec défauts) :**
```go
// Exemple avec timer de 30s
seuil1 = 30 * 0.25 = 7.5s  // Indice 1 quand il reste 7.5s
seuil2 = 30 * 0.125 = 3.75s // Indice 2 quand il reste 3.75s

// Vérification des contraintes
if seuil1 - seuil2 < 1 || seuil2 < 1 {
    // Ajuster ou désactiver les indices
}
```

**Pénalités de points (configurables par question) :**
| Réponses restantes | Multiplicateur (défaut) | Exemple (10 pts) |
|--------------------|-------------------------|------------------|
| 4 (aucun indice) | 100% | 10 pts |
| 3 (1 indice) | 67% (configurable) | 6.7 → 7 pts |
| 2 (2 indices) | 33% (configurable) | 3.3 → 3 pts |

**Action WebSocket :**
```json
{
  "ACTION": "QCM_HINT",
  "MSG": {
    "COLOR": "RED",
    "REMAINING": 3
  }
}
```

**Pénalité individuelle par joueur :**
- Le QCM ne met PAS en pause le jeu : tous les joueurs peuvent buzzer
- Chaque joueur reçoit sa propre pénalité basée sur le nombre d'indices **au moment de son buzz**
- `HINTS_AT_BUZZ` stocké dans le bumper lors de `ProcessButtonPress`

## Question (MEMORY type) - v2.33.0, Multi-Teams v2.51.0

```json
{
  "ID": "10",
  "QUESTION": "Associez les pays à leurs capitales",
  "TYPE": "MEMORY",
  "CATEGORY": "GEOGRAPHY",
  "TIME": 120,
  "POINTS_TARGET": "TEAM",
  "MEMORY_MODE": "CHACUN_SON_TOUR",
  "MEMORY_PAIRS": [
    {"ID": 1, "CARD1": {"TEXT": "France", "IS_IMAGE": false}, "CARD2": {"TEXT": "Paris", "IS_IMAGE": false}},
    {"ID": 2, "CARD1": {"IMAGE": "/question/10/memory_2_1_4521.jpg", "IS_IMAGE": true}, "CARD2": {"TEXT": "Berlin", "IS_IMAGE": false}}
  ],
  "MEMORY_CONFIG": {
    "FLIP_DELAY": 3000,
    "POINTS_PER_PAIR": 10,
    "ERROR_PENALTY": 0,
    "COMPLETION_BONUS": 20,
    "USE_TIMER": true
  },
  "ORDER": 10
}
```

**Champs MEMORY :**
- `TYPE`: `"MEMORY"` pour les jeux de paires
- `MEMORY_MODE`: Mode de jeu multi-équipes (v2.51.0, optionnel, défaut: "SOLO")
  - `"SOLO"`: Une seule équipe joue (comportement par défaut, rétrocompatible)
  - `"CHACUN_SON_TOUR"`: Rotation stricte après chaque tentative (2 cartes)
  - `"TANT_QUE_JE_GAGNE"`: L'équipe garde la main tant qu'elle trouve des paires
- `MEMORY_PAIRS`: Tableau de paires `[{ID, CARD1, CARD2}]`
  - Chaque carte : `TEXT` (string) OU `IMAGE` (chemin), avec `IS_IMAGE` (bool)
- `MEMORY_CONFIG`: Configuration du gameplay (toutes les durées en secondes)
  - `FLIP_DELAY`: Délai avant retournement si non-match (s, défaut: 3)
  - `REVEAL_DELAY`: Délai entre chaque paire révélée en fin de jeu (s, défaut: 0.5)
  - `POINTS_PER_PAIR`: Points par paire trouvée (défaut: 10)
  - `ERROR_PENALTY`: Pénalité par erreur (défaut: 0)
  - `COMPLETION_BONUS`: Bonus si toutes trouvées (défaut: 0, attribué à l'équipe qui trouve la dernière paire)
  - `USE_TIMER`: true = timer global, false = illimité
  - `MEMORIZE_TIME`: Temps de mémorisation affiché (s, défaut: 5)
  - `SHOW_DURING_MEMORIZE`: Afficher les cartes pendant la mémorisation (défaut: true)

**Calcul des points :**

Mode SOLO (v2.33.0):
```
Score = (paires_trouvées × POINTS_PER_PAIR) + COMPLETION_BONUS - (erreurs × ERROR_PENALTY)
```

Modes multi-équipes (v2.51.0):
```
Score_équipe = (paires_trouvées_par_équipe × POINTS_PER_PAIR)
COMPLETION_BONUS → attribué à l'équipe qui trouve la dernière paire
ERROR_PENALTY → global (non par équipe)
```

### Phase COUNTDOWN - Cascade Timing (v2.33.0)

Le jeu Memory utilise une phase COUNTDOWN avec animations en cascade synchronisées entre backend et frontend.

| Étape | Description | Durée |
|-------|-------------|-------|
| 1. Cascade reveal | Cartes se retournent une par une (200ms entre chaque) | `(cardCount × 200ms + 600ms)` |
| 2. Décompte visuel | Affichage 5...4...3...2...1 (MEMORIZE_TIME) | `MEMORIZE_TIME` secondes |
| 3. Cascade hide | Cartes se cachent une par une (200ms entre chaque) | `(cardCount × 200ms + 600ms)` |
| 4. Transition | Backend passe en STARTED, jeu commence | - |

**Synchronisation Backend/Frontend :**
```
Backend COUNTDOWN duration = cascade_reveal + MEMORIZE_TIME + cascade_hide
                           = ceil((cardCount × 200 + 600) / 1000) × 2 + MEMORIZE_TIME
```

**Constantes d'animation :**
```javascript
const STAGGER_DELAY = 200      // ms entre chaque carte
const FLIP_ANIMATION = 600     // ms durée animation flip
```

### GameState Memory (v2.51.0)

Champs ajoutés au GameState pour les modes multi-équipes:

```json
{
  "MEMORY_CURRENT_TEAM": "Équipe Bleue",
  "MEMORY_TEAM_PAIRS": {
    "Équipe Rouge": 2,
    "Équipe Bleue": 1,
    "Équipe Verte": 3
  },
  "MEMORY_PARTICIPATING_TEAMS": ["Équipe Rouge", "Équipe Bleue", "Équipe Verte"]
}
```

**Champs :**
- `MEMORY_CURRENT_TEAM`: Nom de l'équipe qui joue actuellement (vide en mode SOLO)
- `MEMORY_TEAM_PAIRS`: Map du nombre de paires trouvées par équipe
- `MEMORY_PARTICIPATING_TEAMS`: Liste ordonnée des équipes sélectionnées pour la partie

**Initialisation :**
- Les champs sont vides/nil en mode SOLO ou si aucune équipe n'est sélectionnée
- `MEMORY_SET_TEAMS` action WebSocket permet de définir les équipes avant le START
- Reset automatique lors du changement de question (phase PREPARE)

## Question (ARDOISE type) - v5.6.0

```json
{
  "ID": "q-ardoise-1",
  "QUESTION": "Quel est la capitale de la Belgique?",
  "ANSWER": "Bruxelles",
  "TYPE": "ARDOISE",
  "ARDOISE_KEYBOARD_TYPE": "AZERTY",
  "POINTS": 10,
  "TIME": 60,
  "MEDIA": "/question/q-ardoise-1/image.jpg",
  "ORDER": 1
}
```

**Champs ARDOISE :**
- `TYPE`: `"ARDOISE"` pour les questions réponse libre au clavier
- `ARDOISE_KEYBOARD_TYPE`: Type de clavier virtuel — `"AZERTY"` ou `"NUMPAD"` (défaut: "AZERTY")
- `ANSWER`: Réponse attendue (affichée en REVEALED, permet la correction manuelle)
- `TIME`: Durée du timer (secondes)
- `MEDIA`: Image/vidéo de la question (optionnel)

### GameState ARDOISE (v5.6.0)

Champs ajoutés au GameState pour les questions ARDOISE :

```json
{
  "ARDOISE_ANSWERS": {
    "Équipe Bleue": {
      "TEXT": "Bruxelles",
      "SUBMITTED_AT": 1716394800123456
    },
    "Équipe Rouge": {
      "TEXT": "Amsterdam",
      "SUBMITTED_AT": 1716394801000000
    }
  }
}
```

**Champs :**
- `ARDOISE_ANSWERS`: Dictionnaire `map[string]ArdoiseAnswer`
  - Clé : nom de l'équipe
  - Valeur : `ArdoiseAnswer` struct

**Structure ArdoiseAnswer :**
```go
type ArdoiseAnswer struct {
    TEXT        string // Réponse saisie par l'équipe
    SUBMITTED_AT int64  // Timestamp microseconde (µs) du dernier envoi
}
```

**Sérialisation :**
- **Jamais `omitempty`** — le champ est toujours présent dans le GameState JSON (même si vide)
- Évite les réinitialisations manquées côté frontend

**Initialisation :**
- Reset à `{}` (dictionnaire vide) lors de la transition vers `READY` (nouvelle question)
- Rempli progressivement au fur et à mesure des actions `ARDOISE_INPUT` reçues du serveur

**Action WebSocket associée :**
```json
{
  "ACTION": "ARDOISE_INPUT",
  "MSG": {
    "TEXT": "Bruxelles"
  }
}
```

Voir `WEBSOCKET_PROTOCOL.md` pour comportement complet (throttling 200ms, flush STOP/PAUSE).

---

### ArdoiseAnswer — RECEIVED / RECEIVED_HASH (v11.2, #246)

Chaque entrée de `ARDOISE_ANSWERS[équipe]` porte désormais :

| Champ | Type | Sérialisation | Rôle |
|-------|------|---------------|------|
| `TEXT` | string | toujours | Texte complet de l'équipe |
| `STARTED_AT` | number (µs) | toujours | Premier texte non vide (figé) |
| `SUBMITTED_AT` | number (µs) | toujours | Dernière modification |
| `RECEIVED` | bool | toujours, sans `omitempty` | `true` uniquement après `ARDOISE_FINAL` accepté (phase STOPPED/PAUSED) |
| `RECEIVED_HASH` | string | toujours | Empreinte FNV-1a 32 bits (8 hex) du texte final ; `""` tant que `RECEIVED = false` |

- `ARDOISE_INPUT` ne modifie jamais `RECEIVED`.
- `RECEIVED` repasse à `false` pour toutes les équipes au `CONTINUE`, et la map est recréée au
  `READY` / NEW_GAME.
- Un `ARDOISE_FINAL` qui apporte le premier texte non vide fixe `STARTED_AT`, comme un `ARDOISE_INPUT`.
- Une équipe attendue (au moins un VJoueur) sans entrée dans la map compte comme **non reçue**.

Contrats : `contracts/game-state.md` et `contracts/models.md`, section ArdoiseAnswer.

## GameState — Champs réseau (v5.7.0)

### NETWORK (v11.2.2, #267 ; admin seul depuis v11.2.3, #275)

Décrit l'état réseau du serveur. Contrat : `contracts/game-state.md` §NETWORK.

```json
{
  "NETWORK": {
    "ONLY_LOCALHOST": true,
    "IPS": [],
    "IGNORED_INTERFACES": [{ "NAME": "vEthernet (WSL)", "IP": "172.21.0.1" }],
    "CHECKED_AT": 1760000000000
  }
}
```

**Champs :**
- `ONLY_LOCALHOST`: `bool` — `true` si aucune adresse IPv4 utilisable n'est détectée (hors boucle locale `127/8`, APIPA `169.254/16` et interfaces virtuelles connues)
- `IPS`: `string[]` — adresses IPv4 retenues, dans l'ordre de `net.Interfaces()`
- `IGNORED_INTERFACES`: `{NAME, IP}[]` — IPv4 portées par une interface virtuelle connue (diagnostic affiché par l'overlay). Une interface ignorée n'empêche jamais `ONLY_LOCALHOST` de passer à `true`
- `CHECKED_AT`: `number` — instant du **dernier changement d'état** réseau, en millisecondes epoch (première détection au démarrage). Il n'avance pas lors des passages calmes du watchdog : un `UPDATE` ne porte jamais un `CHECKED_AT` plus récent sans transition. C'est pourquoi l'écran parle de « perte détectée il y a N s », et non de « vérifié il y a N s »
- Défaut : `{ONLY_LOCALHOST: false, IPS: [], IGNORED_INTERFACES: [], CHECKED_AT: 0}`
- Toujours sérialisé (jamais `omitempty`), listes jamais `null`. Non persisté : recalculé au démarrage, puis par le watchdog toutes les 30 s
- Diffusé (`UPDATE`) seulement quand `ONLY_LOCALHOST` ou `IPS` change, et renvoyé au `HELLO`, **au seul client admin** : `NETWORK` figure dans `AdminOnlyGameFields` (`internal/protocol/messages.go`, v11.2.3, #275). TV, animateur et VJoueur ne le reçoivent jamais, ni au `HELLO` ni en diffusion. Le miroir `NETWORK_ONLY_LOCALHOST` reste diffusé à tous les clients
- **Jamais envoyé aux buzzers** : exclu du sérialiseur buzzer (`SerializeForBuzzer`, liste blanche ; revue backend `code-reviewer-20261014-194259`)
- **Erreur de listage** des interfaces (`net.Interfaces()`) : l'état précédent est conservé, aucune diffusion, aucun `NETWORK_LOST` ni `NETWORK_RESTORED` ; `NETWORK_LISTING_FAILED` (WARN) est journalisé à chaque passage en échec. Au tout premier passage sans état, le réseau est considéré présent
- Ne change pas la source des heartbeats UDP ni de `resolveServerIP` (`server.GetServerIPs()`) : le critère d'alerte est plus strict que la diffusion

**Liste d'exclusion des interfaces virtuelles** (exportée par `server-go/internal/server/netdetect.go` : `VirtualInterfaceSubstrings`, `VirtualInterfacePrefixes`). Best-effort, par nom d'interface, insensible à la casse. Elle **ne vise aucune exhaustivité** : un adaptateur exotique peut manquer.

| Liste | Entrées | Correspondance |
|-------|---------|----------------|
| `VirtualInterfaceSubstrings` (Windows) | `vethernet` (ex. `vEthernet (WSL)`, `vEthernet (External)` de Hyper-V), `virtual`, `wsl`, `hyper-v`, `vmware`, `virtualbox`, `loopback` | sous-chaîne, n'importe où dans le nom |
| `VirtualInterfacePrefixes` (Linux / macOS) | `docker`, `br-`, `veth`, `virbr`, `tun`, `tap`, `wg`, `lxc`, `vmnet`, `utun` | au début du nom |

### NETWORK_ONLY_LOCALHOST (hérité, v5.6.2, #96)

Miroir exact de `NETWORK.ONLY_LOCALHOST`, conservé pour compatibilité. Aucun nouveau lecteur ne doit s'y abonner.

```json
{
  "NETWORK_ONLY_LOCALHOST": true
}
```

- `NETWORK_ONLY_LOCALHOST`: `bool`, jamais `omitempty`. Non persisté.
- Le client web ne le recopiait pas avant #267 : le bandeau de la v5.6.2 ne s'affichait donc jamais. L'alerte est désormais portée par `NETWORK` (voir ci-dessus).

---

## GameState — Métadonnées du Quiz (v6.0.0 #8, Batch 2b #137)

Champs globaux décrivant le quiz en cours. Éditables dans QuestionsPage, affichés sur l'écran TV NEW_GAME, pré-remplis dans le formulaire de génération IA.

```json
{
  "QUIZ_NAME": "Quiz Cinéma 80s",
  "QUIZ_THEME": "Cinéma français des années 80",
  "QUIZ_NOTES": "Soirée entre amis",
  "QUIZ_POPULATIONS": ["Adulte (18-64 ans)", "Senior (65+)"],
  "QUIZ_DIFFICULTIES": ["Moyen", "Difficile"],
  "QUIZ_OBJECTIVES": "Questions sur films de réalisateurs femmes",
  "QUIZ_HIDDEN_FIELDS": ["ANSWER"],
  "QUIZ_LANGUAGE": "Français"
}
```

**Champs :**

| Champ | Type | Défaut | Description | Depuis |
|-------|------|--------|-------------|--------|
| `QUIZ_NAME` | string | `""` | Titre du quiz | v4.0.0 |
| `QUIZ_THEME` | string | `""` | Thème principal du quiz | v4.0.0 |
| `QUIZ_NOTES` | string | `""` | Notes/contexte supplémentaires | v4.0.0 |
| `QUIZ_POPULATIONS` | []string | `[]` | Populations cibles (tableau, ex: `["Junior", "Ado"]`) | v6.0.0 #8, changement plural Batch 2b #137 |
| `QUIZ_DIFFICULTIES` | []string | `[]` | Difficultés visées (tableau, ex: `["Facile", "Moyen"]`) | v6.0.0 #8, changement plural Batch 2b #137 |
| `QUIZ_OBJECTIVES` | string | `""` | Objectifs/thème pédagogique de la partie (jamais transmis à `/ws/tv` ou `/ws/player`, confidentialité) | Batch 2b #137 |
| `QUIZ_HIDDEN_FIELDS` | []string | `[]` | Liste des champs question à masquer sur TV (ex: `["ANSWER"]`, jamais `omitempty`) | Batch 2b #137 |
| `QUIZ_LANGUAGE` | string | `"Français"` | Langue du quiz | v6.0.0 #8 |

**Règles d'implémentation :**

- Tous les champs sont **sans `omitempty`** — toujours sérialisés, jamais vides (chaîne vide `""` ou tableau vide `[]` autorisés)
- Éditables dans la section "Quiz" de QuestionsPage
  - **Populations & Difficultés** : sélection multiple (checkboxes) au lieu de champ texte unique (changement Batch 2b)
  - **Objectives** : champ texte libre (objectif pédagogique, jamais visible aux joueurs)
  - **Hidden Fields** : interrupteurs "Afficher sur la TV" par champ (ex: toggle "Réponse" pour masquer/afficher `ANSWER`)
- Affichés sur l'écran TV NEW_GAME en ligne compacte de badges — **tous les champs n'apparaissent que s'ils sont non-vides**
- Affichage TV : contrainte projet `overflow: hidden`, unités viewport, `flex` + `min-height: 0` (pas de scroll)
- Pré-remplissent automatiquement le formulaire de génération IA, mais **restent modifiables pour une génération précise sans affecter le global**

**Diffusion par endpoint WebSocket (Batch 2b #137) :**

- **`/ws/admin`** : Reçoit **tous les champs** sans filtrage (`QUIZ_OBJECTIVES` inclus)
- **`/ws/tv` et `/ws/player`** : Reçoivent **tous sauf `QUIZ_OBJECTIVES`** (jamais transmis, confidentialité). Reçoivent `QUIZ_HIDDEN_FIELDS` et appliquent le filtrage côté rendu (pas le serveur)

**Action WebSocket associée :**

Action `UPDATE_QUIZ_META` — sémantique **« champ absent = inchangé »** (jamais effacé si omis). Permet la rétrocompatibilité : un client antérieur envoyant seulement `NAME`/`THEME`/`NOTES` ne supprime pas les nouveaux champs.

```json
{
  "ACTION": "UPDATE_QUIZ_META",
  "MSG": {
    "NAME": "Quiz Cinéma 80s",
    "THEME": "Cinéma français des années 80",
    "NOTES": "Soirée entre amis",
    "POPULATIONS": ["Adulte (18-64 ans)", "Senior (65+)"],
    "DIFFICULTIES": ["Moyen", "Difficile"],
    "OBJECTIVES": "Questions sur films de réalisateurs femmes",
    "HIDDEN_FIELDS": ["ANSWER"],
    "LANGUAGE": "Français"
  }
}
```

**Énumérations :**

| Champ | Valeurs possibles |
|-------|-------------------|
| `QUIZ_POPULATIONS` (tableau) | `"Junior (6-12)"`, `"Ado (13-17)"`, `"Adulte (18-64 ans)"`, `"Senior (65+)"`, `"Famille"` — sélection multiple |
| `QUIZ_DIFFICULTIES` (tableau) | `"Facile"`, `"Moyen"`, `"Difficile"`, `"Expert"` — sélection multiple |
| `QUIZ_HIDDEN_FIELDS` (tableau) | `"ANSWER"` (réponse), `"MEDIA"` (image question), autres champs selon besoin TV |
| `QUIZ_LANGUAGE` | `"Français"` (par défaut), autres à venir |

**Changement Batch 2b (#137)** : Passage de champs singuliers (`QUIZ_POPULATION`, `QUIZ_DIFFICULTY`) à pluriels tableaux (`QUIZ_POPULATIONS`, `QUIZ_DIFFICULTIES`) pour sélection multiple. Ancien format rejeté par `/api/generate-questions` dès v6.1.0+.

---

## GameEvent (History)

```go
type GameEvent struct {
  Timestamp        int64   // Server timestamp (microseconds)
  QuestionID       string  // Question ID
  QuestionText     string  // Question text
  QuestionCategory string  // Question category (v2.23.0)
  EventType        string  // "POINTS_AWARDED"
  WinnerType       string  // "PLAYER" or "TEAM"
  TeamName         string  // Team name
  TeamColor        []int   // Team RGB color
  PlayerName       string  // Player name (if PLAYER)
  PlayerColor      string  // Player answer color
  Points           int     // Points awarded
}
```

### Seconde source de vérité : verrouillage du crédit animateur (v6.2.x, #170)

Depuis #170, l'historique de partie (`Engine.history` / `AddGameEvent` / `SaveHistory`) sert **deux**
consommateurs, pas un seul :

1. **PALMARÈS** (`GET /palmares`, `handlePalmares`) — filtre déjà les événements à `Points <= 0`
   (`internal/server/http.go:558`), inchangé par #170.
2. **Verrouillage du crédit côté interface animateur** (`/anim`, action `AWARDED_TEAMS`,
   `contracts/websocket-actions.md` §"Animateur") — **nouveau consommateur, aucun nouvel état**.
   Le serveur projette à la volée les événements `EventType == "POINTS_AWARDED"` de la question
   courante (`QuestionID == GameState.Question.ID` **et** `Timestamp >= GameState.GameTime`,
   regroupés par `TeamName`) pour déterminer, pour chaque équipe, si elle a déjà été créditée pour
   cette question et avec quel montant total — **tous modes confondus, quelle que soit
   l'interface d'origine du crédit** (`/admin` ou `/anim`).

**Un événement à `Points == 0` (refus explicite, geste "0 pt") est enregistré et projeté
exactement comme un crédit ordinaire** — le PALMARÈS l'écarte (montant non positif), le
verrouillage animateur le traite comme une entrée à part entière (voir
`contracts/websocket-actions.md` §"AWARDED_TEAMS" §"⚠️ `POINTS` peut valoir `0`"). Les deux
consommateurs lisent donc le **même** historique avec des filtres différents ; aucune structure
persistée n'a été ajoutée ou modifiée pour permettre ce second usage.

## Configuration System File (config.json)

```json
{
  "server": {
    "http_port": 80,
    "tcp_port": 1234,
    "websocket_path": "/ws",
    "auto_open_browsers": true,
    "debug": false
  },
  "wifi": {
    "ssid": "buzzmaster",
    "password": "BuzzMaster"
  },
  "storage": {
    "data_dir": "./data",
    "questions_dir": "./data/files/questions",
    "files_dir": "./data/files"
  },
  "ai": {
    "anthropic_api_key": "",
    "groq_api_key": "",
    "anthropic_api_key_verified": false,
    "groq_api_key_verified": false
  },
  "version": "6.1.2"
}
```

**Changements depuis v6.0.x (Milestone v6.0.x — #150, #143) :**

- **Sections `game` et `neon_effect` supprimées** — migrées vers `data/config/game-config.json` au démarrage. La migration est automatique et idempotente. Voir §Game Configuration ci-dessous.
- **Sections système conservées** : `server`, `wifi`, `storage`, `ai`. L'endpoint `/config.json` expose désormais **uniquement** la configuration système.

---

## Game Configuration File (data/config/game-config.json) - v6.0.x, #150

**Nouveau fichier** — contient les réglages de jeu, séparés de la configuration système pour être inclus dans les sauvegardes/restaurations de partie.

```json
{
  "game": {
    "default_delay": 30
  },
  "neon_effect": {
    "enabled": false,
    "mode": "bar",
    "arc_width": 60,
    "intensity_gap": 80,
    "rotation_speed": 4,
    "bar_offset": 20,
    "bar_thickness": 4,
    "arc_blur": 100,
    "glow_pulse_speed": 2,
    "glow_pulse_min": 30,
    "glow_pulse_max": 50
  }
}
```

**Champs :**

| Champ | Description |
|-------|-------------|
| `game.default_delay` | Délai par défaut des questions (secondes) |
| `neon_effect.*` | Configuration effet néon (voir §Neon Effect Configuration) |

**Accès** :
- Endpoint HTTP : `GET /game-config.json` (lecture), `POST /game-config.json` (écriture)
- Inclus dans `/backup-select?history=true` (sélectif) et `/fs-backup` (complet)
- Restauré via `POST /restore` (détection automatique)

**Migration v6.0.x (#150)** :

À la première exécution, si `config.json` porte encore les sections `game` et `neon_effect` :
- Elles sont **extraites** vers ce nouveau fichier
- **Retirées** de `config.json`
- Un log indique la migration effectuée

Si démarrage sur `config.json` déjà migré : **aucune action** (idempotent).

---

## Game State Persistence File (data/config/game_state.json) - v6.0.x, #141

**Nouveau fichier** — persiste les métadonnées du quiz entre redémarrages du serveur.

```json
{
  "version": "1.0.0",
  "data": {
    "QUIZ_NAME": "Quiz Cinéma 80s",
    "QUIZ_THEME": "Cinéma français des années 80",
    "QUIZ_NOTES": "Soirée entre amis",
    "QUIZ_POPULATIONS": ["Adulte (18-64 ans)", "Senior (65+)"],
    "QUIZ_DIFFICULTIES": ["Moyen", "Difficile"],
    "QUIZ_LANGUAGE": "Français",
    "QUIZ_OBJECTIVES": "Questions sur films de réalisateurs femmes",
    "QUIZ_HIDDEN_FIELDS": ["ANSWER"],
    "VIRTUAL_PLAYER_LIMIT": 0
  }
}
```

**Structure :**

- **`version` (string)** — Format version (`"1.0.0"` pour cette implémentation). Permet migration future si le schéma change.
- **`data` (object)** — Métadonnées persistées :
  - `QUIZ_NAME`, `QUIZ_THEME`, `QUIZ_NOTES` — Libellés informatifs du quiz
  - `QUIZ_POPULATIONS`, `QUIZ_DIFFICULTIES` — Tableau de populations/difficultés ciblées
  - `QUIZ_LANGUAGE` — Langue du quiz
  - `QUIZ_OBJECTIVES` — Objectif pédagogique (admin only, jamais transmis aux joueurs)
  - `QUIZ_HIDDEN_FIELDS` — Tableau de champs à masquer sur TV (ex: `["ANSWER"]`)
  - `VIRTUAL_PLAYER_LIMIT` — Plafond de joueurs virtuels pour cette partie

**Champs NON persistés (éphémères, réinitialisés par `NEW_GAME`) :**

- `PHASE`, `QUESTION`, `CURRENT_TIME`, `DELAY` — État du jeu en cours
- `MEMORY_*`, `MOTION_*`, `ARDOISE_ANSWERS` — État spécifique au type de question
- `QUIZ_HIDDEN_FIELDS` — **PAS** persisté (revient à `[]` défaut à chaque `NEW_GAME`, pour que les réglages TV soient oubliés entre deux parties)

**Sémantique au démarrage :**

1. Le fichier est chargé si présent (après `NEW_GAME` ou au démarrage initial)
2. Les champs sont restaurés dans le `GameState` moteur
3. À chaque `NEW_GAME`, seuls ces champs métadonnées **restent en mémoire** ; l'état éphémère est réinitialisé (règle H5 : `QUIZ_HIDDEN_FIELDS` persiste en mémoire mais réinitialisation `NEW_GAME` l'efface — ce comportement change en v6.0.x pour durable mais le contenu reste local à la session)

**Accès** :

- **Pas d'endpoint HTTP direct** — le fichier est géré par le serveur uniquement
- Inclus dans `/backup-select?history=true` (sélectif) et `/fs-backup` (complet)
- Restauré via `POST /restore` (détection automatique) — rechargement en mémoire sans redémarrage
- Supprimé par `/reset-select?history=true`

**Versionnement** :

Ce fichier est le **premier du projet à utiliser un champ `version`** — préparant toute évolution future du schéma (ajout de champs, changement de structure). Un lecteur qui reçoit une version inconnue **doit ignorer le fichier et logger un avertissement** (migration future pourra upgrader).

---

## Configuration Neon Effect (v2.46.0)

### Neon Effect Configuration (v2.46.0)

Système d'effet néon rotatif autour de l'écran TV et VPlayer avec couleur de catégorie.

**Modes d'affichage :**

| Mode | Description | Visuel |
|------|-------------|--------|
| `bar` | Tube lumineux fin avec centre blanc et arc rotatif (défaut) | Tube fixe + arc mobile au centre |
| `halo` | Bordure lumineuse large type néon classique | Conic-gradient rotatif complet |

**Champs neon_effect :**

| Champ | Type | Plage | Défaut | Description |
|-------|------|-------|--------|-------------|
| `enabled` | boolean | - | false | Active/désactive l'effet néon |
| `mode` | string | "bar" / "halo" | "bar" | Type d'effet visuel |
| `arc_width` | int | 30-180 | 60 | Largeur de l'arc lumineux en degrés |
| `intensity_gap` | int | 0-100 | 80 | Écart d'intensité (opacité zone sombre en %) |
| `rotation_speed` | float | 1-10 | 4 | Vitesse de rotation en secondes |
| `bar_offset` | int | 10-100 | 20 | Distance du tube par rapport au bord (px, mode bar) |
| `bar_thickness` | int | 2-20 | 4 | Épaisseur du tube lumineux (px, mode bar) |
| `arc_blur` | int | 0-200 | 100 | Flou de l'arc (% de bar_thickness) |
| `glow_pulse_speed` | float | 0.5-5 | 2 | Vitesse de pulsation du glow (secondes) |
| `glow_pulse_min` | int | 0-100 | 30 | Opacité minimale du glow pulsant (%) |
| `glow_pulse_max` | int | 0-100 | 50 | Opacité maximale du glow pulsant (%) |

## Modèles v11.4.0 — RAFALE alphabétique, son de décompte, catégories

Sources : `contracts/rafale.md` §15, `contracts/sound.md` §11–§13, `contracts/models.md` §SOUND, `contracts/CHANGELOG.md` (entrées 20261105 et 20261106).

### Question RAFALE — option alphabétique (#282)

| Champ | Type | Défaut | Description |
|-------|------|--------|-------------|
| `RAFALE_ALPHABETICAL` | bool, `omitempty` | `false` | Tirage par passes A→Z (une réponse par lettre et par passe). `false` = tirage stratifié inchangé |
| `RAFALE_WHEEL_LAYOUT` | string, `omitempty` | `"strip"` | Présentation TV de la roue des lettres : `strip` (bandeau) ou `arc`. Valeur vide lue comme `strip` |

Ces deux champs sont réglés **par manche** et ignorés par la carte MEMOTION RAFALE (§14). Multipart `POST /questions` : `rafale_alphabetical`, `rafale_wheel_layout`.

### GameState — lettres RAFALE (#282)

| Champ | Type | Sérialisation | Description |
|-------|------|---------------|-------------|
| `RAFALE_CURRENT_LETTER` | string | toujours | `""` hors option ; `"A"`–`"Z"` ou `"#"` |
| `RAFALE_LETTERS` | []string | toujours, jamais `nil` | Lettres A–Z ayant encore une réponse non jouée (pré-tirage compris) |

Non persistés. Réinitialisés à `stopUnsafe`, `Ready` et `InitGame`. Visibles de tous les clients web, jamais des buzzers.

### Question — son de décompte et boucle (#287, #288)

- `SOUND_LOOP` (bool, `omitempty`) : lecture en boucle du média de question. Combinable avec `SOUND_TIMER_DELAYED` (le chrono démarre à la fin du premier passage).
- Le son de décompte n'est pas un champ de question : c'est un fichier global (`decompte.wav`, défaut synthétisé de 2 s) joué pendant le compte à rebours. Il n'est jamais joué pour une question qui a un média (`SOUND`).

### config.json — nouveaux réglages (v11.4.0)

| Clé | Section | Défaut | Description |
|-----|---------|--------|-------------|
| `muted` | `sound` | `false` | Son coupé, persisté (#286). Coupe aussi le média de question et le décompte |
| `countdown_disabled` | `sound` | `false` | Décompte silencieux (#287) |
| `countdown_once` | `sound` | `false` | Décompte joué une fois au lieu d'en boucle (#287) |
| `enabled` | `lighting` | — | Champ existant (v10.0.0) ; en v11.4.0 (#286), interrupteur général explicite de l'éclairage, distinct de `sound.muted` |

Valeur zéro : son actif, décompte actif **en boucle** (`countdown_once` à zéro = boucle, §12.3). `config.json` existants restent valides.

### Catégories — nom, couleur, icône, historique (#285)

- **Sidecar `<KEY>.json`** `{ "name"?: string, "color"?: string }` : surcharge du nom et de la couleur d'une catégorie, intégrées comprises. La clé ne change jamais.
- **Icône** : fichier image des catégories personnalisées, limité à 2 Mio et contrôlé par type de contenu.
- **Historique** : lors d'une suppression, `QUESTION_CATEGORY` passe à `""` et `CATEGORY_BREAKDOWN` est fusionné dans « Sans catégorie ». Une copie `history.json.bak-<horodatage>` est écrite avant (5 conservées).
- `GET /api/categories` renvoie désormais `name` et `color` résolus, `questionCount` et `rafaleCount`.

## Modèles v11.6.0 — réglages d'ambiance par manche (#290)

Sources : `contracts/ambiance-settings.md` §3–§5, `contracts/models.md` §Manches, `contracts/game-state.md`, `contracts/websocket-actions.md` §ROUNDS_UPDATE.

### Round.AMBIANCE — surcharge partielle d'une manche

| Champ | Type | Défaut | Description |
|-------|------|--------|-------------|
| `AMBIANCE` | `Partial`, objet | `{}` (tout hérité) | Surcharge des réglages d'ambiance pendant la manche. Forme : `{ "sound": { "muted"?, "countdown": { "enabled"?, "loop"? }, "cues": { "<cue>": bool } }, "light": { "mode"? } }`. Un champ **absent** est hérité du global |

- **`rounds.json`** : clé optionnelle. Absente ⇒ `{}` (fichiers v11.2 à v11.4 inchangés). L'écriture réécrit toujours la clé explicitement.
- **`GameState.ROUNDS[]`** : toujours sérialisé (`{}` si hérité), comme les autres champs de manche.
- **`ROUNDS_UPDATE`** : `ROUNDS[].AMBIANCE` absent ⇒ surcharge conservée ; `{}` ⇒ surcharge effacée ; nouvelle manche ⇒ `{}`. Validé strictement : clé inconnue, type non booléen, `light.mode` hors `ON`/`AUTO`/`OFF`, cue absente du registre ⇒ refus `INVALID_AMBIANCE` (chemins fautifs dans `QUESTIONS`, ex. `r2:sound.cues.qcm-indce`).
- **Cycle de vie** : suit la manche (renommage, déplacement) ; disparaît avec elle (`KEEP` : les questions passent en « Sans manche », sans surcharge). « Sans manche » n'a pas d'`AMBIANCE`.
- **`sound.files`** (v11.6.0, #290, LOT-4 Batch 2) : fichiers de son propres à la manche, `{ "<cue>": "rounds/<roundID>/<cue>.wav" }`, pour les 15 bruitages et `decompte`. Stockage : `data/files/sounds/rounds/<roundID>/<cue>.wav` (nom déterministe, un fichier par manche et par cue). **`rounds.json` fait foi** : une référence sans fichier est signalée (`present:false`) et le son global est joué, jamais corrigée en silence. Écrit **uniquement** par l'API `/api/rounds/{id}/sounds` ; `ROUNDS_UPDATE` l'ignore et le recopie depuis l'existant. Résolu depuis la couche manche seulement (jamais depuis la couche directe). `GameState.ROUNDS[]` le sérialise avec le reste de `AMBIANCE`.
- **Hors modèle (D7), jamais surchargeable** : `sound.enabled`, périphérique audio, compensation de latence, `lighting.enabled`, pont Hue et ampoules, Flash. Les **fichiers** des bruitages et du décompte sont en revanche surchargeables par manche (`sound.files`).

### GameState.AMBIANCE_EFFECTIVE — réglages résolus

| Champ | Type | Description |
|-------|------|-------------|
| `AMBIANCE_EFFECTIVE` | `{ SETTINGS, SOURCES, ROUND_ID }` | `SETTINGS` : réglages effectifs (forme complète, toutes les cues). `SOURCES` : pour chaque champ, `"global"`, `"round"` ou `"direct"`. `ROUND_ID` : manche effective (`""` hors manche) |

Toujours sérialisé, sans persistance (dérivé). Recalculé à chaque changement de résolution (READY de manche, `NEW_GAME`, `RESTORE`, `ROUNDS_UPDATE`, gestes directs). Voir `docs/WEBSOCKET_PROTOCOL.md`.

### config.json — `lighting.default_mode`

| Clé | Section | Défaut | Description |
|-----|---------|--------|-------------|
| `default_mode` | `lighting` | `"AUTO"` (absent) | Mode d'éclairage global, `ON` / `AUTO` / `OFF`. `omitempty`. Réglé dans Ambiance › Lumière. Un `POST /api/lighting/mode` (popover) reste un geste direct et ne l'écrit jamais |

`config.json` existants restent valides : clé absente ⇒ `AUTO`.

## Groupes d'ambiance et zones — v11.7.0 (#225, #223)

Référence : `contracts/light-effects.md` (§2 zones, §4 format, §6 réglages, §7 API).

### config.json — `lighting.groups`

Tableau ordonné. Un groupe n'a **ni nom ni `near_teams`** : il n'est identifié que par son `id` stable et par son numéro,
qui est son rang **dans sa zone** (1-based, groupes vides compris).

| Champ | Type | Défaut | Description |
|-------|------|--------|-------------|
| `id` | String | attribué par le serveur | Identifiant **stable** (`[a-z0-9]{1,12}`, unique). Absent ou vide à l'enregistrement ⇒ le serveur en attribue un. Renommer ou déplacer un groupe ne le change pas. N'est la clé d'aucun réglage |
| `role` | String | `"salle"` (absent ou vide) | Zone du groupe : `"salle"` (zone `ambiance`), `"animateur"` ou `"public"` |
| `lights` | Array of String | `[]` | Noms d'ampoules de rôle `general`, chacune dans un seul groupe |

- `groups` absent ou `[]` ⇒ comportement v11.6.0 exact.
- **Plafond : 12 groupes par zone.** Un dépassement ⇒ `400`.
- Écriture : remplacement complet du tableau (`POST /config.json`). Refus `400` avec message lisible : ampoule inconnue, ampoule de rôle `team`, ampoule dans deux groupes, `id` en double ou mal formé, rôle inconnu, plus de 12 groupes dans une zone. Les clés `name` et `near_teams` ne sont plus acceptées (`400`) ; lues dans une configuration de QUALIF antérieure, elles sont ignorées et disparaissent au prochain enregistrement.
- Une ampoule passée en rôle `team` ou retirée de `lights` est retirée de son groupe dans la même écriture.
- Une ampoule générale **hors groupe** appartient à la zone `ambiance` (son `g0`). Elle n'entre dans les zones `animateur` ou `public` que par son groupe.
- Go : `config.LightingGroupEntry {ID, Role, Lights}` ; constantes `GroupRoleSalle = "salle"`, `GroupRoleAnimateur = "animateur"`, `GroupRolePublic = "public"` ; `LightingConfig.ZoneGroups(zone)` (tous les groupes d'une zone, vides compris), `NonEmptyGroups(zone)`, `ZoneExists(zone)`, `GroupOfLight()`.

Exemple :

```json
"lighting": {
  "groups": [
    { "id": "g3f9a1", "role": "salle",     "lights": ["BuzzHue1", "BuzzHue4"] },
    { "id": "g81c02", "role": "salle",     "lights": ["BuzzHue2"] },
    { "id": "g5d7e4", "role": "animateur", "lights": ["BuzzHue8"] },
    { "id": "g0b6c9", "role": "animateur", "lights": ["BuzzHue9"] },
    { "id": "g7a2d1", "role": "public",    "lights": ["BuzzHue11", "BuzzHue12"] }
  ]
}
```

### config.json — `lighting.effects` et `lighting.speeds` (v11.7.0, #223)

Réglage **global** par zone et par moment (`light-effects.md` §6). Dans les réglages de salle et de manche, la même donnée
est `light.effects` / `light.speeds` (voir plus bas).

| Clé | Type | Défaut | Description |
|-----|------|--------|-------------|
| `lighting.effects.<zone>.<moment>` | String | `ambiance.chrono` : `"pulsation"` ; le reste : `""` | Effet joué. `""` = aucun effet (salle : scène ordinaire ; animateur : blanc fixe ; public : zone non pilotée) |
| `lighting.speeds.<zone>.<moment>` | Number | `1` | Vitesse : `0.5`, `0.75`, `1`, `1.5` ou `2` |

- `<zone>` ∈ `ambiance`, `animateur`, `public` ; `<moment>` ∈ `chrono`, `calm`, `score`. Forme complète : neuf valeurs toujours présentes.
- Valeur d'effet : `""` ou l'`id` d'un effet du catalogue qui déclare le moment. Sinon `400`.
- Fusion par moment à l'écriture. Clé de zone, de moment ou valeur inconnue ⇒ `400`.
- **Forme à plat refusée** (`lighting.effects.<moment>` sans zone, `host_effects`, `host_speeds`) : `400`.
- **Lecture tolérante** d'une configuration de QUALIF antérieure : `lighting.effects` / `speeds` à plat sont lus comme ceux de la zone `ambiance` ; `host_effects` et `host_speeds` sont ignorés. Ils disparaissent au prochain enregistrement.

### Modèle de réglages — `light.*` (Go `ambiancecfg`, `rounds.json`, `GameState.AMBIANCE_EFFECTIVE`)

| Champ | JSON | Source globale | Par manche |
|-------|------|----------------|------------|
| `LightEffects[zone][moment]` | `light.effects.<zone>.<moment>` | `lighting.effects.<zone>.<moment>` | oui |
| `LightSpeeds[zone][moment]` | `light.speeds.<zone>.<moment>` | `lighting.speeds.<zone>.<moment>` | oui |

- Forme complète (`global`, `effective`, `AMBIANCE_EFFECTIVE`) : trois zones et trois moments toujours présents, même si la zone n'existe pas. `Partial` (manche) : seules les valeurs surchargées.
- `Sources.light.effects.<zone>.<moment>` et `Sources.light.speeds.<zone>.<moment>` ∈ `global` | `round`.
- La conversion `lighting.*` ↔ `light.*` se fait une seule fois, dans `ambiancecfg.FromConfig` / `ToConfigPatch`. `lighting.*` n'apparaît jamais dans `rounds.json` ni dans `AMBIANCE_EFFECTIVE` ; `light.*` n'apparaît jamais dans `config.json`.
- Go : `ambiancecfg.SpeedValues = {0.5, 0.75, 1, 1.5, 2}` ; `ambiancecfg.ValidSpeed(v)`.

### Zones dans l'écrivain — `lighting.ZoneState` et `LightSpec` (Go)

| Champ | Valeurs | Sens |
|-------|---------|------|
| `Area` (`lighting.Area`) | `AreaAmbiance` (zéro), `AreaHost`, `AreaPublic` | Zone de l'entrée |
| `Group` (`int`) | `0` ou `n ≥ 1` | `0` = toute la zone ; `n` = le groupe numéro n de la zone |

- `{Zone:"general"}` (les deux champs à zéro) reste l'état de la zone ambiance, toujours émis en premier.
- Une entrée `Group ≥ 1` **précise** l'entrée `Group 0` de sa zone pour ses ampoules.
- `Scene()` : blanc fixe (255) pour la zone animateur (entrée `Area: AreaHost, Group: 0`) ; **aucune entrée** pour la zone public sans effet, ni POST, ni essai.
- Un effet joué sur une zone n'émet que des entrées de cette zone. Les entrées `Group ≥ 1` ne sont émises que lorsqu'un effet réparti est joué sur la zone.
- `HostGroup(k) = -k` **n'existe plus** (révision 4).

### Pilote Hue — groupes et zones

| Zone | Groupe Hue de zone | Groupes Hue de groupe |
|------|--------------------|-----------------------|
| ambiance | `buzzmaster-general` (à partir de 2 ampoules) | `buzzmaster-general-<n>` (à partir de 3) |
| animateur | `buzzmaster-host` (à partir de 2) | `buzzmaster-host-<n>` (à partir de 3) |
| public | `buzzmaster-public` (à partir de 2) | `buzzmaster-public-<n>` (à partir de 3) |

- `hue.AreaGroupMinLights = 2` ; `hue.SubGroupMinLights = 3`.
- `LightSpec` porte `Area` et `Group`. Quand tous les groupes d'une zone ont le même état cible, une seule écriture sur le groupe de zone.
- `buzzmaster-general` exclut les ampoules des zones animateur et public. Une ampoule de ces zones ne reçoit jamais une entrée de la zone ambiance.
- Une ampoule de la zone public sans entrée émise n'est **jamais écrite**.
- Les anciens `buzzmaster-general-host<k>` disparaissent à la réconciliation.

### `GET /api/lighting/lights` — champ `group`

Chaque ampoule porte `group` : `0` (hors groupe ou ampoule d'équipe), `n ≥ 1` (groupe de la zone ambiance), `"host<k>"` (groupe k de la zone animateur) ou `"public<k>"` (groupe k de la zone public).

### `GET /api/lighting/effects` — catalogue (v11.7.0, #223)

Réponse (`light-effects.md` §7.1) :

```json
{
  "groups": { "ambiance": 4, "animateur": 2, "public": 0 },
  "effects": [
    { "id": "chenillard", "name": "Chenillard", "description": "…", "moments": ["chrono"],
      "origin": "native", "file": "natifs/chenillard.yaml", "min_groups": 3, "tick_ms": 1000, "steps": 1,
      "applicable": { "ambiance": true, "animateur": false, "public": false } }
  ],
  "errors": [ { "file": "mon-effet.yaml", "line": 12, "message": "…" } ],
  "unresolved": [ { "zone": "ambiance", "moment": "calm", "id": "mon-effet", "scope": "global" } ],
  "dir": "data/files/effects"
}
```

- `groups` : nombre de groupes **non vides** par zone. `applicable` : table par zone.
- `origin` ∈ `native` | `user` | `override`.
- `tick_ms` = `duree_tick_ms` du fichier. `steps` = nombre de pas de `pas` (sans `pre`, `dernier` ni `post`).
- Les champs `reason` et `host_applicable` n'existent plus.

### `POST /api/lighting/effects/{id}/try` et `…/try/stop` (v11.7.0, #223)

Corps : `{"zone": "ambiance", "speed": 1, "seconds": 10}` (`zone` par défaut `ambiance` ; `speed` parmi les valeurs de `SpeedValues` ; `seconds` de 1 à 20, défaut 10, ou 5 pour un effet qui ne déclare que `score`). Le bouton « Essayer sur la salle » du catalogue envoie un corps vide ou `{}` : zone ambiance, vitesse ×1. Réponse immédiate `200 {"ok": true, "duration_ms": 10000}`. Refus : `409` avec `reason` (`disabled`, `game`, `not_applicable`, `mode`), `503` pont injoignable, `400`, `404`. Jamais `502`. L'essai n'est pas persisté.

### `GET /api/lighting/effects/{id}/download`, `POST /api/lighting/effects/import`, `DELETE /api/lighting/effects/{id}` (v11.8.0, #305)

Détail normatif : `contracts/light-effects.md` §11.5 à §11.7. Routes : `contracts/http-endpoints.md`.

- **Télécharger** : `200` avec le texte du fichier (`yaml` au §11.2), natifs compris. `Content-Type: application/yaml; charset=utf-8`, `Content-Disposition: attachment; filename="<id>.yaml"`, `X-Content-Type-Options: nosniff`. `404` effet inconnu. `405` hors GET. `503` texte brut « stockage des effets indisponible » (pas de stockage derrière le gestionnaire).
- **Importer** : `multipart/form-data`, champ `files` répété (1 à 20 fichiers `.yaml` / `.yml`, 64 Ko chacun, 2 Mo au total), champ facultatif `on_conflict` = `ask` (défaut) | `replace` | `keep_both`. Réponse `200` : `{ "results": [ { "file", "status", … } ], "catalogue": {…} }`.
  - `status` ∈ `imported`, `replaced`, `renamed` (avec `new_id`), `conflict` (avec `existing`, fichier non écrit), `native` (`id` d'un effet livré, toujours refusé), `invalid` (`errors[]` : `line`, `message` ; couvre aussi les mots réservés et les noms réservés Windows `con`, `prn`, `aux`, `nul`, `com1`-`com9`, `lpt1`-`lpt9`), `too_big`, `limit`.
  - Chaque fichier est traité seul ; un seul rechargement en fin de traitement. Le nom envoyé ne sert jamais de chemin.
  - Refus global : `400` texte brut (envoi illisible, aucun fichier, plus de 20 fichiers, extension refusée, `on_conflict` invalide) ; `413` texte brut (plus de 2 Mo) ; `503` texte brut « stockage des effets indisponible » (pas de stockage derrière le gestionnaire).
- **Supprimer** : `200 {"ok": true, "catalogue": {…}}`. Un effet à vous, ou le fichier qui surcharge un natif (le natif reprend). `409 {"reason": "native"}` pour un natif. `404` effet inconnu (texte brut). `503` texte brut « stockage des effets indisponible » (pas de stockage derrière le gestionnaire). Les réglages qui citaient l'effet ne sont pas modifiés (`unresolved[]`).

### Éditeur : `GET …/{id}/source`, `POST …/draft`, `PUT …/{id}`, `POST …/draft/try` (v11.8.0, #210)

Détail normatif : `contracts/light-effects.md` §11.1 à §11.4 et §11.10. Routes : `contracts/http-endpoints.md`.
Le document d'effet (JSON d'échange, §11.1) a `variables[]` (`kind` `progression` avec `start` et `step` en expressions,
`step: null` = « suit » ; `kind` `list` avec `items`), `pre`, `steps[][]`, `last`, `post`, `loop`, `min_groups`, `tick_ms`.
Tous les champs du document sont présents, sauf, dans une action, `color` et `intensity` (action `off`) ou `off` (autres
actions). `step` d'une variable est toujours présent (`null` = « suit »).

- **`GET /api/lighting/effects/{id}/source`** : `200 {id, origin, file, read_only, yaml, effect, has_comments, custom_order, grid}`.
  `read_only` est vrai pour `native` et `override`. `grid` = document sans voisin (`editable`, `effect`, `converted[]`,
  `blocked[]`) : chaque voisin `gX±m` devient une variable qui suit `gX`. `404` effet inconnu.
- **`POST /api/lighting/effects/draft`** : corps `{effect}` **ou** `{yaml}`, plus `groups` (0 à 8 valeurs de 1 à 12) et
  `moment`. `200 {ok, errors[], effect, yaml, has_comments, custom_order, grid, moment, previews[]}`. Chaque erreur porte
  `line` (brouillon `yaml`) ou `path` (brouillon `effect`, ex. `steps[2]`, `variables[0].start`). Rien n'est écrit ni joué.
  `400` : JSON illisible, les deux clés ou aucune, `groups` hors bornes, `moment` invalide ; `413` : corps trop gros.
- **`PUT /api/lighting/effects/{id}`** : corps `{effect}` (fichier régénéré, sans commentaire) **ou** `{yaml}` (texte écrit
  tel quel, commentaires conservés), et `create: true` pour une création. `409 {reason: exists | native | limit}` ; `404`
  si `create` est absent et l'`id` inconnu ; `400` : erreurs de validation (`errors[]`) ou identifiant réservé (texte brut) ;
  `413` : trop gros ; `503` : stockage indisponible (texte brut).
- **`POST /api/lighting/effects/draft/try`** : joue un brouillon sans l'écrire, sur `zone`, `speed`, `seconds` (mêmes
  refus que `…/{id}/try` : `409` `disabled`, `game`, `not_applicable`, `mode` ; `503`). Brouillon invalide : `400
  {ok: false, errors}`. Arrêt : `POST /api/lighting/effects/try/stop`.

**Champ additif `vars`** : dans chaque trame de `GET /api/lighting/effects/{id}/preview` et des `previews` du brouillon,
le numéro réel du groupe désigné par chaque variable à ce tick (`0` = aucun) : `"vars": {"gA": 3, "gB": 2}`, `{}` sans
variable. Champ additif : le catalogue v11.7.0 est inchangé.

### `GET /api/lighting/effects/{id}/preview` — aperçu (v11.7.0, #299)

Trames calculées par le serveur (`effects.Preview`, qui appelle `Render` : rien n'est joué sur le pont). Requête : `groups` de 1 à 12 (défaut : groupes non vides de la zone ambiance, 6 s'il n'y en a pas), `moment` ∈ `chrono`, `calm`, `score` (défaut : premier moment de l'effet). Vitesse ×1. Refus : `404` effet inconnu, `400` paramètre invalide ou moment non déclaré, `405` hors GET.

```json
{ "id": "chenillard", "moment": "chrono", "groups": 6, "tick_ms": 1000,
  "duration_ms": 20000, "chrono_s": 20, "loop": true,
  "frames": [
    { "at_ms": 0, "tick": 0, "step": "pas:0",
      "groups": [ { "color": [255,255,255], "intensity": 255 }, { "color": [79,70,229], "intensity": 255 } ] } ] }
```

- **Une trame par tick**, même identique à la précédente. Si une couleur nommée change entre deux ticks, une trame de plus est insérée au même `tick` et `step`.
- `tick` : numéro du tick depuis le début de l'effet. `step` : `"pre"`, `"pas:<n>"` (rang du pas dans `pas`, à partir de 0) ou `"dernier"`. `post` n'apparaît jamais.
- `at_ms` : instant depuis le début de l'aperçu (`tick` × `tick_ms` pour une trame de tick).
- `groups` : un état par groupe, dans l'ordre g1…gN ; `color` (RGB), `intensity` (0-255). Pas de `fade_ms`.
- Groupe jamais peint par l'effet : blanc `[255,255,255]`, intensité `200` (scène ordinaire simulée, valeur d'affichage propre à l'aperçu).
- Calculé même sous `groupes_min` : c'est l'interface qui lit `applicable`.
- Aucun pas visible (tous sautés) : `200` avec `"frames": []`.
- `duration_ms` : 20 000 pour `chrono` et `calm`, 5 000 pour `score`. `chrono_s` : 20 pour `chrono`, 0 sinon. 400 trames au plus (au-delà, l'aperçu est tronqué et `duration_ms` raccourci).

### `internal/effects` — effets lumière (Go, #223)

Paquet pur (sans goroutine ni E/S réseau).

- **Types** : `Effect` (`ID`, `Name` = `nom`, `MinGroups` = `groupes_min`, `TickMs` = `duree_tick_ms`, `Loop` = `boucle`, `Vars`, `Pre`, `Steps`, `Last` = `dernier`, `Post`), `Step` (liste ordonnée d'`Action`, 1 à 16), `Action` (`Target`, `Off`, `Color`, `Pct`), `Target` (`g0`, `gN` numéro, variable et décalage), `Var` (progression ou liste), `Color` (nom vivant ou RGB fixe), `Error {File, Line, Message}`.
- **Fonctions** : `Parse` / `ParseFile` (YAML strict, `KnownFields(true)`), validation interne, `Render(e, ctx, tick)` (déterministe) et `RenderPost`, `LoadDir` (catalogue), `NewManager` / `Run` (signature du dossier vérifiée toutes les 2 s, `ReloadInterval`), `EnsureDirs` (copie `natifs/`).
- **Limites** : 64 Ko par fichier (`MaxFileBytes`), 100 fichiers (`MaxFiles`), 12 groupes (`MaxGroups`), 200 pas (`MaxSteps`), 16 actions par pas (`MaxActions`), 8 variables (`MaxVars`), incrément ±12 (`MaxIncr`), `id` et `nom` de 40 caractères, `description` de 500, `duree_tick_ms` entre 250 et 60 000 (`MinTickMs`, `MaxTickMs`).
- **Format** : `version: 2` seule acceptée ; `version: 1` est refusée avec un message dédié. Format et exemples : `docs/LIGHT_EFFECTS.md`.

## Game Flow

> **Documentation complète**: Voir [GAME_STATE_MACHINE.md](GAME_STATE_MACHINE.md) pour la spécification détaillée.

```
1. STOP (initial)
   └─► readyGame(questionId) ─► PREPARE
                                   │
2. PREPARE (waiting for buzzers)   │
   └─► All buzzers PONG ──────────►│
                                   ▼
3. READY (all buzzers ready)
   └─► startGame(delay) ─► START
                              │
4. START (timer running)      │
   ├─► Button pressed ───────►├─► PAUSE (buzzer paused)
   ├─► Timer = 0 ────────────►│
   └─► pauseAllGame() ───────►│
                              ▼
5. STOP (round ended)
   └─► revealGame() ─► Show answer
```

## MotionCard — Carte polymorphe MEMOTION (v7.0.0, #184)

### Structure MotionCard — contenu typé et contrôle plat

Une carte MEMOTION porte un **type discriminant** (`TYPE`) et un **contenu typé partagé** (`TypedContent`), tous deux embarqués à plat dans la structure card. Aucune imbrication.

```json
{
  "ID": "mc-1",
  "TYPE": "QCM",
  "RECTO_THEME": "Géographie",
  "RECTO_IMAGE": "/files/memotion/mc-1_recto.jpg",
  "DIFFICULTY": 2,
  "QUESTION_TEXT": "Quelle est la capitale de la France?",
  "QUESTION_IMAGE": "",
  "ANSWER_TEXT": "",
  "ANSWER_IMAGE": "",
  "POINTS_RULE": {
    "MODE": "STARS",
    "VALUE": 10
  },
  "QCM_ANSWERS": {
    "RED": "Londres",
    "GREEN": "Paris",
    "YELLOW": "Berlin",
    "BLUE": "Madrid"
  },
  "QCM_CORRECT": "GREEN",
  "QCM_HINTS_ENABLED": false,
  "QCM_HINT_THRESHOLD_1": 0.25,
  "QCM_HINT_THRESHOLD_2": 0.125,
  "QCM_PENALTY_1": 0.67,
  "QCM_PENALTY_2": 0.33
}
```

**Champs de la carte (structure cardinale) :**

| Champ | Type | Défaut | Description |
|-------|------|--------|-------------|
| `ID` | string | ✅ requis | Identifiant unique de la carte |
| `TYPE` | string | `"SPEEDY"` | Type de contenu : `"SPEEDY"` (défaut), `"QCM"`, `"MEMORY"`, `"ARDOISE"`. Absent ⇒ `SPEEDY` (rétrocompatibilité) |
| `RECTO_THEME` | string | ✅ requis | Thème de la face recto affichée en grille |
| `RECTO_IMAGE` | string | optionnel | Image recto (chemin `/files/...`) |
| `DIFFICULTY` | int | ✅ requis | Difficulté : 1, 2, ou 3 |
| `QUESTION_TEXT` | string | optionnel | Énoncé (SPEEDY historique) |
| `QUESTION_IMAGE` | string | optionnel | Image énoncé (SPEEDY historique) |
| `ANSWER_TEXT` | string | optionnel | Réponse texte (SPEEDY historique) |
| `ANSWER_IMAGE` | string | optionnel | Réponse image (SPEEDY historique) |
| `POINTS_RULE` | object | optionnel | Barème de points de la carte (§6.2) |
| `SOUND` | string | optionnel | Chemin du WAV de la carte (`/question/<id>/motion_<cardID>_sound_<rand4>.wav`) — v11.6.0 (#235) |
| `SOUND_TIMER_DELAYED` | bool | optionnel | Le chrono **de la carte** démarre à la fin du son (`true`) ou au début (`false`, défaut) — v11.6.0 (#235) |
| `SOUND_LOOP` | bool | optionnel | Lecture du son de la carte en boucle — v11.6.0 (#235) |

**Jamais `omitempty`** : tous les champs sont toujours sérialisés. Les champs optionnels valent `""` ou `null`, jamais absents.

**Exceptions (v11.6.0, #235)** : `POINTS_RULE` (déjà `omitempty` avant v11.6.0, `models.go`) et les champs de son de carte `SOUND`, `SOUND_TIMER_DELAYED` et `SOUND_LOOP` portent `omitempty`. Pour les champs de son de carte (comme `SOUND` sur `Question`, §Question) : une carte sans son ne les sérialise pas. Ce sont des **champs communs de carte** : ils sont conservés quel que soit le `TYPE` de la carte, hors `OwnedFields`, et préservés côté serveur par `ID` de carte lors d'une ré-édition (une carte existante sans nouveau fichier garde son son et ses réglages).

### TypedContent — contenu partagé embarqué plat

Les champs de contenu propres à un type sont **embarqués à plat** dans la même structure MotionCard. Aucun niveau d'imbrication supplémentaire.

```go
// Champs de contenu typé — embarqués plat dans MotionCard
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

**Champs par type** :

| Type | Champs embarqués | Description |
|------|------------------|-------------|
| `SPEEDY` | `ANSWER_TEXT`, `ANSWER_IMAGE` | Réponse texte et/ou image — historique |
| `QCM` | `QCM_ANSWERS` (4 options), `QCM_CORRECT` (couleur gagnante), `QCM_HINTS_ENABLED`, `QCM_HINT_THRESHOLD_1/2`, `QCM_PENALTY_1/2` | Système d'indices avec seuils et pénalités configurables pour une **question hôte** ; sur une **carte**, pas d'indices (v11.2.2, #279, voir ci-dessous) |
| `ARDOISE` *(v7.1.0)* | `ANSWER`, `ARDOISE_KEYBOARD_TYPE` | Réponse libre au clavier (AZERTY, NUMPAD) |
| `MEMORY` *(v7.1.0)* | `MEMORY_PAIRS`, `MEMORY_CONFIG`, `MEMORY_MODE` | Paires et configuration multi-équipes |

*(v11.2.2, #279, LOT-6 — décision utilisateur du 2026-10-15)* **Une carte QCM n'a pas d'indices.** À l'enregistrement (`POST /questions`), `QCM_HINTS_ENABLED`, `QCM_HINT_THRESHOLD_1/2` et `QCM_PENALTY_1/2` sont **retirés de toute carte** (`StripCardHints`, `server-go/internal/game/question_types.go`), quelle que soit leur valeur : aucune erreur, aucun code de refus (`contracts/question-types.md` §7.1). Sur une carte d'un type autre que `QCM`, un champ d'indices **non nul** est d'abord refusé en `CARD_TYPE_CONTENT_MISMATCH` (§3.2, `ValidateCardTypeContent`) ; une valeur nulle est simplement retirée. Le moteur ne déclenche aucun indice pendant une carte (`processMotionCardTick`, `server-go/internal/game/engine.go`). Une carte déjà enregistrée qui porte encore ces champs est lue et jouée sans erreur, sans indice. Les champs d'indices restent valides pour une **question hôte** QCM, inchangés.

**Rétrocompatibilité** : une carte sans `TYPE` vaut `SPEEDY` et se comporte exactement comme avant. Aucune migration de fichier.

### Verrouillage du type d'une carte (v7.0.0, #184, §3.2)

**Une carte ne peut pas changer de type une fois qu'elle porte du contenu propre à son type.**

Pas d'avertissement : c'est **interdit** côté serveur. Le verrou n'oblige l'utilisateur à **vider explicitement** le contenu propre au type avant de basculer.

| Champ de la carte | Verrouille le type ? |
|---|---|
| `RECTO_THEME`, `RECTO_IMAGE`, `DIFFICULTY`, `POINTS_RULE`, `QUESTION_TEXT`, `QUESTION_IMAGE` | ❌ **Non** — ces champs appartiennent à la carte, pas au type, et survivent intacts à toute bascule |
| Champs `OwnedFields` du type (ex: `ANSWER_TEXT` pour SPEEDY, `QCM_ANSWERS` pour QCM) | ✅ **Oui** — dès qu'un est renseigné, le type se verrouille jusqu'à vidage explicite |

**Règle serveur** : une carte reçue avec du contenu appartenant à un type différent de son `TYPE` déclaré rejette avec HTTP 400 `CARD_TYPE_CONTENT_MISMATCH`. Garantit l'intégrité sans état.

## POINTS_RULE — barème de points d'une carte (v7.0.0, #184, §6.2)

```json
"POINTS_RULE": {
  "MODE": "STARS",
  "VALUE": 10
}
```

Le barème appartient **toujours à la carte (hôte), jamais au type imbriqué.**

| `MODE` | Points attribués | Usage | Défaut |
|---|---|---|---|
| absent ou `"STARS"` | Barème par étoiles existant : `MOTION_CONFIG.POINTS_<n>_STAR` si `> 0`, sinon `DIFFICULTY → 1/3/5` | Comportement actuel, inchangé | ✅ |
| `"FIXED"` | `VALUE` si jeu gagné, sinon 0 | Carte dont la valeur est indépendante de la difficulté | — |
| `"PER_UNIT"` | `VALUE × Units` (Units = nombre d'items trouvés) | Types à progression — MEMORY au prorata (v7.1.0) | — |
| `"STARS_PRORATA"` | `points_étoiles × Units / UnitsTotal` (multiplication avant division) | Types à progression — défaut de MEMORY et RAFALE (#187) | ✅ (progression) |

**`Units` par défaut = 1** pour tout type binaire (gagné/perdu). Un type à progression rapporte son propre décompte, et son total (`UnitsTotal`).

#### Résolution du mode (v11.2.2, #190)

1. `POINTS_RULE.MODE` explicite sur la carte → appliqué tel quel.
2. Sinon, le défaut du **type courant** de la carte (`DefaultPointsRule` du registre des types, `question_types.go`) : `STARS` pour SPEEDY et QCM, `STARS_PRORATA` pour MEMORY et RAFALE. Résolu à chaque lecture, jamais recopié sur la carte.
3. Sinon, `STARS`.

Le défaut choisi dans l'éditeur n'écrit donc **jamais** `POINTS_RULE` : le champ est absent (défaut explicite = champ absent). Une règle explicite est un champ de carte : elle survit à un changement de `TYPE`.

#### Applicabilité par type et validation à l'enregistrement (v11.2.2, #190)

| Type effectif | Modes acceptés | Défaut (⇒ champ absent) |
|---|---|---|
| Binaire : `SPEEDY`, `QCM` | `STARS`, `FIXED` | `STARS` |
| Progression : `MEMORY`, `RAFALE` | `STARS_PRORATA`, `STARS`, `FIXED`, `PER_UNIT` | `STARS_PRORATA` |

- `VALUE` : entier compris entre **1 et 999**, requis pour `FIXED` et `PER_UNIT`. **Ignorée** pour `STARS` et `STARS_PRORATA` : elle peut être absente ou invalide sans refus.
- Les valeurs de `MODE` sont **sensibles à la casse** : `fixed` est refusé comme `POINTS_RULE_INVALID_MODE`.

**Ordre d'évaluation à l'enregistrement** (`POST /questions`, carte par carte), premier refus gagnant :

1. `POINTS_RULE` absent, `null`, sans `MODE`, ou `MODE` `null` / `""` : accepté (défaut du type).
2. `POINTS_RULE` non-objet, `MODE` non-chaîne, ou `MODE` hors de `STARS`, `FIXED`, `PER_UNIT`, `STARS_PRORATA` → `POINTS_RULE_INVALID_MODE`.
3. `MODE` hors des modes acceptés pour le type effectif → `POINTS_RULE_MODE_NOT_APPLICABLE`. Ce refus passe avant `VALUE_REQUIRED` : `PER_UNIT` sans `VALUE` sur SPEEDY donne `NOT_APPLICABLE`.
4. `FIXED` ou `PER_UNIT` sans `VALUE` entière entre 1 et 999 (absente, 0, 1000, négative, décimale, chaîne, `null`) → `POINTS_RULE_VALUE_REQUIRED`.
5. Mode explicite égal au défaut du type (par exemple `STARS_PRORATA` sur MEMORY) : accepté.

**Forme du refus** : réponse HTTP **400**, corps en texte brut (`text/plain`), requête entière rejetée, rien n'est écrit. Le corps suit le format `<CODE>: card <ID> (TYPE=<type effectif>) <détail>`, par exemple :

```
POINTS_RULE_MODE_NOT_APPLICABLE: card mc-7 (TYPE=SPEEDY) declares POINTS_RULE.MODE=PER_UNIT, which is not applicable to this type (accepted: STARS, FIXED)
```

`<ID>` est l'`ID` de la carte (chaîne vide si absent). Le `TYPE` est le type effectif (vide ⇒ `SPEEDY`).

- Les cartes déjà enregistrées ne sont jamais refusées à la lecture ni au jeu.

Sources : `contracts/question-types.md` §6.2 ; `ValidatePointsRule`, `AllowedPointsRuleModes` et `PointsRuleError.Error()` (`server-go/internal/game/question_types.go`) ; appel dans `handleUploadQuestion` (`server-go/internal/server/http.go`, après `ValidateCardTypeContent`).

---

## GameState.MEMOTION_ACTIVE — emplacement actif (v7.0.0, #184, §5.2)

Une seule carte MEMOTION est jouable à la fois. Son état vivant (réponses invalides, réactions, etc.) est stocké dans un emplacement unique `MEMOTION_ACTIVE`, remis à zéro à chaque sélection et vidé au retour en `GRID`.

```json
{
  "MEMOTION_ACTIVE": {
    "CARD_ID": "mc-3",
    "TYPE": "QCM",
    "STATE": {
      "QCM_INVALIDATED": ["RED", "YELLOW"]
    }
  }
}
```

**Structure** :

| Champ | Type | Description |
|-------|------|-------------|
| `CARD_ID` | string | ID de la carte en jeu — `""` hors phases SELECTED/QUESTION/REVEAL |
| `TYPE` | string | Type de la carte (`"QCM"`, `"SPEEDY"`, etc.) — `""` si aucune carte active. `"SPEEDY"` pour carte historique |
| `STATE` | object | État vivant du type — forme libre, propre à chaque type (ex: QCM invalidées, paires MEMORY trouvées) |

**Règles** :

- **Jamais `omitempty`** — toujours sérialisé, même vide (`{"CARD_ID":"","TYPE":"","STATE":{}}`)
- **Non persisté** — champ éphémère, rejoint les champs Motion* dans `state_persistence.go`
- `CARD_ID` = `MEMOTION_SELECTED` invariant (même valeur que le champ de sélection)
- `STATE` restituant l'état typé : accès via `getTypeState(gameState, hostContext)` côté JS (§5.3 du contrat)

---

## Question (MEMOTION type) - v5.0.0 — Hôte MEMOTION (structure Question historique, v7.0.0 compatible)

```json
{
  "ID": "memotion_set_1",
  "QUESTION": "Quiz Couleurs",
  "TYPE": "MEMOTION",
  "MEMOTION_MODE": "CHACUN_SON_TOUR",
  "TIME": 30,
  "MOTION_CARDS": [
    {
      "ID": "card_1",
      "TYPE": "SPEEDY",
      "RECTO_THEME": "Couleurs",
      "RECTO_IMAGE": "/files/memotion/card_1_recto.jpg",
      "DIFFICULTY": 2,
      "QUESTION_TEXT": "Couleur du ciel?",
      "ANSWER_TEXT": "Bleu"
    },
    {
      "ID": "card_2",
      "TYPE": "QCM",
      "RECTO_THEME": "Drapeaux",
      "RECTO_IMAGE": "/files/memotion/card_2_recto.jpg",
      "DIFFICULTY": 1,
      "QUESTION_TEXT": "Quel est ce drapeau?",
      "QCM_ANSWERS": {"RED": "France", "GREEN": "Italie", "YELLOW": "Allemagne", "BLUE": "Espagne"},
      "QCM_CORRECT": "RED"
    }
  ]
}
```

**Champs Question MEMOTION :**
- `TYPE`: `"MEMOTION"` pour les jeux d'hôte carte
- `MEMOTION_MODE`: Mode multi-équipes (optionnel, défaut: `"SOLO"`)
  - `"SOLO"`: Une seule équipe joue, points à l'équipe
  - `"CHACUN_SON_TOUR"`: Rotation stricte après chaque carte
  - `"TANT_QUE_JE_GAGNE"`: L'équipe garde la main tant qu'elle gagne
- `MOTION_CARDS`: Tableau de `MotionCard` — chacune suit la structure plate ci-dessus
- `TIME`: Durée timer par carte (secondes, défaut: 30)

**Cartes imbriquées** : chaque élément de `MOTION_CARDS` est une `MotionCard` complète, avec son propre `TYPE`, `TypedContent` embarqué plat, et `POINTS_RULE` optionnel.

### Structure GameState MEMOTION

```json
{
  "PHASE": "MEMORY|PREPARE|READY|START|PAUSE|STOP",
  "MEMOTION_SUBPHASE": "GRID|SELECTED|QUESTION|REVEAL",
  "MEMOTION_SELECTED": "card_1",
  "MEMOTION_ACTIVE": {
    "CARD_ID": "card_1",
    "TYPE": "QCM",
    "STATE": {
      "QCM_INVALIDATED": ["RED", "YELLOW"]
    }
  },
  "MEMOTION_CARD_STATES": {
    "card_1": "DONE",
    "card_2": "AVAILABLE",
    "card_3": "AVAILABLE"
  },
  "MEMOTION_CARD_TEAMS": {
    "card_1": "team_A"
  },
  "MEMOTION_CURRENT_TEAM": "team_B",
  "MEMOTION_PARTICIPATING_TEAMS": ["team_A", "team_B"],
  "MEMOTION_CURRENT_TEAM_COLOR": [255, 0, 0]
}
```

**Champs** :

| Champ | Type | Description |
|-------|------|-------------|
| `PHASE` | string | Phase du jeu : MEMORY, PREPARE, READY, START, PAUSE, STOP |
| `MEMOTION_SUBPHASE` | string | Sous-phase MEMOTION : GRID (affichage grille), SELECTED (plein écran recto), QUESTION (verso/énoncé), REVEAL (réponse) — jamais `omitempty` |
| `MEMOTION_SELECTED` | string | ID de la carte sélectionnée — `""` en GRID. Même valeur que `MEMOTION_ACTIVE.CARD_ID` |
| `MEMOTION_ACTIVE` | object | État vivant de la carte active (§MEMOTION_ACTIVE ci-dessus) — jamais `omitempty` |
| `MEMOTION_CARD_STATES` | object | État individuel de chaque carte (`AVAILABLE`, `DONE`, etc.) |
| `MEMOTION_CARD_TEAMS` | object | Équipe créditée par carte |
| `MEMOTION_CURRENT_TEAM` | string | Équipe jouant actuellement (rotation multi-équipes) |
| `MEMOTION_PARTICIPATING_TEAMS` | array | Liste ordonnée des équipes en jeu |
| `MEMOTION_CURRENT_TEAM_COLOR` | array | Couleur RGB de l'équipe courante |

**Card States (MEMOTION_CARD_STATES) :**

| État | Description |
|------|-------------|
| `AVAILABLE` | Carte non jouée, face recto visible en grille |
| `DONE` | Carte jouée et retournée, couleur équipe appliquée |

**Note** : `MEMOTION_SUBPHASE` décrit l'état de la session (GRID/SELECTED/QUESTION/REVEAL) — toujours sérialisé sans `omitempty`. `MEMOTION_CARD_STATES` décrit l'état d'exécution de chaque carte.

## Empreintes de session VPlayer — `vplayer_sessions.json` (v13.0.0, #319)

Référence : `contracts/vplayer-session.md` §3 et §7. Fichier dédié, **distinct de `Bumper`** : la structure `Bumper` est
sérialisée vers tous les clients, un fichier séparé ne peut donc pas fuiter par un sérialiseur oublié.

```json
{ "TOKENS": { "<bumperID>": "<sha256 hex du jeton>" } }
```

- **Seule l'empreinte SHA-256 est stockée**, jamais le jeton en clair. Le jeton fait 32 octets (`crypto/rand`), en base64url.
- Écriture atomique ; comparaison en temps constant (`crypto/subtle`).
- **Écriture synchrone** à chaque changement (émission, retrait, purge), sous le verrou du moteur, jamais différée : une
  sauvegarde en retard ne peut pas recréer un fichier supprimé par une réinitialisation.
- **Store vide = pas de fichier** : un fichier absent est lu comme un store vide. Un store vide supprime le fichier.
- Le fichier persiste au redémarrage. Il voyage avec `bumpers.json` dans les sauvegardes « Joueurs » et est retiré avec
  les joueurs (`NEW_GAME` purge, suppression d'un bumper, re-clé #122/#134).
- Un fichier **absent** ou **illisible** est traité comme vide : toutes les places repassent en « premier arrivé »
  (cas 1c). Au démarrage, après le chargement des joueurs, et à la restauration d'une sauvegarde, un WARN est
  journalisé s'il y a un fichier illisible ou corrompu **ou** au moins une place VJoueur sans empreinte. Il donne le
  **nombre** de places concernées et la cause (fichier absent, illisible ou corrompu, ou empreintes chargées). Il ne
  contient jamais d'ID, de jeton ni d'empreinte. Un fichier absent seul ne produit pas de WARN (installation neuve).
  La même règle s'applique au démarrage et à la restauration d'une sauvegarde (`LogVPlayerSessionsWarn`,
  `internal/server/vplayer_sessions_warn.go`) : absent et 0 place → silence ; chargé et 0 place → silence ;
  illisible ou corrompu → WARN, même à 0 place ; au moins une place sans empreinte → WARN.

## Bumper enrichi (v3.1.0+)

```json
{
  "ID": "AA:BB:CC:DD:EE:FF",
  "FIRMWARE_VERSION": "3.1.1",
  "IS_OUTDATED": false,
  "OTA_STATUS": "",
  "CONNECTED": true,
  "ACK_PENDING": false
}
```

- **IS_OUTDATED** : remis à `false` uniquement au reboot (réception HELLO avec nouvelle version). Ne change pas sur `OTA_PROGRESS done`.
- **CONNECTED** (v3.6.6) : `true` à la connexion WS, `false` à la déconnexion. Sans `omitempty`. Badge ⚠ jaune si `!IS_VIRTUAL && !IS_VPLAYER && !CONNECTED`. Au démarrage serveur, tous les bumpers chargés depuis disque ont `CONNECTED=false`.
- **Reconnexion rapide (v3.6.8)** : `OnBuzzerDisconnected` vérifie `IsClientConnected(mac)` avant de poser `CONNECTED=false` — reconnexion < 5 s transparente.
- **ACK_PENDING** (v3.8.0) : `true` quand le serveur attend l'ACK du buzzer (LED_SET, OTA_UPDATE, WIFI_CONFIG). Sans `omitempty`. Badge ⚠ horloge si `!IS_VIRTUAL && !IS_VPLAYER && ACK_PENDING`.

Badges frontend : `TeamCard.jsx` + `TeamsPage.jsx` (style inline React `background:#f59e0b`, SVG stroke:white).

## Question Status Values

| Statut | Description | Couleur UI |
|--------|-------------|------------|
| `AVAILABLE` | Question not yet played | Vert |
| `STARTED` | Question currently in play | Orange |
| `STOPPED` | Question was played but not revealed | Rouge |
| `REVEALED` | Answer has been shown | Gris |

## EntracteConfig et GameState.ENTRACTE (v6.5.2, #119)

### Modèle : EntracteConfig

```go
type EntracteConfig struct {
    TITLE          string `json:"TITLE"`           // Titre du panneau (défaut "ENTRACTE", sans omitempty)
    SUBTITLE       string `json:"SUBTITLE"`        // Sous-titre (défaut "Retour dans 20mn", sans omitempty)
    IMAGE_IS_CUSTOM bool  `json:"IMAGE_IS_CUSTOM"` // Image de fond présente (sans omitempty)
    PANEL_SIZE     int    `json:"PANEL_SIZE"`      // Pourcentage 20–100 (défaut 65, sans omitempty)
    ANIM_PERIOD    int    `json:"ANIM_PERIOD"`     // Durée cycle en secondes 2–30 (défaut 10, sans omitempty)
    ANIM_INTENSITY int    `json:"ANIM_INTENSITY"`  // Amplitude 0–100 (défaut 20 ; 0=désactivée, sans omitempty)
}
```

### Champ GameState.ENTRACTE

```go
type GameState struct {
    ...
    ENTRACTE              bool             `json:"ENTRACTE"`                // Pause active (sans omitempty)
    ENTRACTE_CONFIG       EntracteConfig   `json:"ENTRACTE_CONFIG"`         // Configuration courante (sans omitempty)
    ENTRACTE_CONFIG_SAVED EntracteConfig   `json:"ENTRACTE_CONFIG_SAVED"`   // Configuration gelée à l'activation (admin-only, sans omitempty)
    ...
}
```

#### Gel de la configuration à l'activation

- `ENTRACTE_CONFIG` : configuration courante, modifiable à tout moment
- `ENTRACTE_CONFIG_SAVED` : snapshot sauvegardé automatiquement dès `ENTRACTE = true`
- Pendant l'entracte : le panneau affiche `ENTRACTE_CONFIG_SAVED`, jamais la courante
- Modifications de `ENTRACTE_CONFIG` pendant une pause active : prennent effet au **prochain 
  cycle d'entracte** (après sortie + nouvelle entrée)
- Client reçoit uniquement `ENTRACTE_CONFIG` (configuration courante) dans les payloads 
  ordinaires (`UPDATE`, `HELLO`) ; `ENTRACTE_CONFIG_SAVED` n'est jamais diffusé (admin-only, 
  transparence interne)

**Motif** : éviter que des modifications pendant une pause active perturbent le panneau affiché 
sur les quatre surfaces.

**Note** : aucun `omitempty` sur ces champs — un client doit toujours savoir que 
l'entracte est **terminé** (`ENTRACTE = false`), d'où la présence du champ même à 
valeur fausse. La règle projet CLAUDE.md s'applique intégralement.

### Configuration persistée : GameSettings.Entracte

```go
type GameSettings struct {
    ...
    Entracte EntracteConfig `json:"entracte"`  // Section entracte dans game-config.json
    ...
}
```

Persistée dans `game-config.json`, reloadée au démarrage et à chaque sauvegarde. État 
(`ENTRACTE = true/false`) non persisté — propriété `ShowQRCode` est l'analogue existant.

### Filtrage par type de client

- **Admin, TV, VJoueur, Animateur** : reçoivent les deux champs `ENTRACTE` et 
  `ENTRACTE_CONFIG` via la liste de retrait existante (`SerializeForWebClient`, pas de 
  modification).
- **Buzzers** : ne reçoivent ni champ (liste d'autorisation `SerializeForBuzzer`, 
  aucune modification requise).

### Image de fond

Image unique optionnelle :
- Stockée dans `data/files/entracte/` (répertoire dédié, distinct de `data/files/`).
- Accessible via `GET /api/game/entracte-image`.
- Upload/suppression via `POST`/`DELETE /api/game/entracte-image`.
- Le champ `IMAGE_IS_CUSTOM` véhicule uniquement un booléen — jamais le chemin.
- URL stable : le client construit l'URL avec cache-buster pour forcer le rechargement après upload.

### Animation du panneau

Deux paramètres : `ANIM_PERIOD` (vitesse) et `ANIM_INTENSITY` (amplitude).

À `ANIM_INTENSITY = 0`, **aucune animation n'est déclarée** — pas seulement une 
amplitude nulle qui tournerait quand même. Le panneau reste fixe.

Sous `prefers-reduced-motion: reduce`, animation neutralisée quelle que soit la 
configuration (accessibilité, respect des préférences système).

## Question (PICTO type) - v13.0.0, #191 (LOT-1)

Hôte de question uniquement, jamais imbricable dans une carte. Référence : `contracts/picto.md` §3.1, §4.

```go
// TypedContent (server-go/internal/game/models.go)
PictoWords []string `json:"PICTO_WORDS,omitempty"` // 1 à 20 mots, secret (retiré des messages TV / tablette)
```

- **Champs réutilisés** : `TIME` (durée, 30 à 300 s, pré-remplie à 90 par l'éditeur), `POINTS`, `CATEGORY`.
- **`PICTO_WORDS`** : format d'un mot = espaces de début et de fin retirés, espaces internes compactés, 1 à 40 caractères
  (lettres accentuées, chiffres, espace, apostrophe, tiret). Aucun doublon de clé repliée dans une même question
  (« Éléphant » et « elephant » sont un doublon). Une seule implémentation, côté serveur (`server-go/internal/game/picto_words.go`).
- **Registre** : `OwnedFields` = `PICTO_WORDS`, `PICTO_SOURCE`, `PICTO_CATEGORIES`, `PICTO_DIFFICULTIES`, `MediaSlots` = aucun, `NestableInMotionCard` = `false`, `HasPlayerInput` = `true`.
- **Enregistrement** (`POST /questions`) : un refus renvoie HTTP 400 préfixé par son code (`PICTO_WORDS_INVALID`, `PICTO_TIME_INVALID`, `PICTO_SOURCE_INVALID`, `PICTO_FILTER_INVALID`) ; rien n'est écrit.

### Source Pool Picto — v13.1.0, #324 (contracts/picto.md §17.2, contracts/picto-pool.md §2 à §4)

```go
PictoSource       string   `json:"PICTO_SOURCE,omitempty"`       // "" / "WORDS" = mots saisis ; "RESERVOIR" = Pool Picto
PictoCategories   []string `json:"PICTO_CATEGORIES,omitempty"`   // filtre du pool (catégories)
PictoDifficulties []int    `json:"PICTO_DIFFICULTIES,omitempty"` // filtre du pool (1 à 3)
```

- **`PICTO_SOURCE`** : `WORDS` (ou absent) garde le comportement v13.0.0 (mots saisis, tirage libre) ; `RESERVOIR`
  tire un mot du Pool Picto. Une autre valeur est refusée à l'enregistrement (`POST /questions`, `PICTO_SOURCE_INVALID`).
- **Filtre** : exigé avec `RESERVOIR` (`PICTO_FILTER_INVALID` si vide, hors plage, ou si une catégorie est inconnue) ; il n'est pas secret.
- **Pool vide** : `START` est refusé par `POOL_EMPTY` (renvoyé en `PICTO_ERROR`) quand aucun mot n'est disponible pour le filtre. `READY` ne renvoie pas ce code : le blocage de la préparation passe par la conformité des participants.
- **Pool Picto** (`files/picto/reservoir.json`, marquage `config/picto_used.json`) : entrées `p-NNN`, `QUESTION` = mot, `ANSWER`
  toujours vide, `CATEGORY`, `DIFFICULTY`. Plafond : 5 000 entrées (`POOL_FULL`). Doublon interdit par catégorie, clé repliée
  (`DUPLICATE`).

### Question RAFALE_PICTO — v13.1.0, #318 (contracts/picto.md §17.2)

Type « Rafale Picto » (🖍️), famille Picto. Hôte de question uniquement, non imbriquable, hors générateur IA.
`PictoConfig()` lit les champs `RAFALE_PICTO_*` (le moteur ne lit jamais le préfixe).

```go
RafalePictoSource       string   `json:"RAFALE_PICTO_SOURCE,omitempty"`       // WORDS | RESERVOIR
RafalePictoWords        []string `json:"RAFALE_PICTO_WORDS,omitempty"`        // SECRET : retiré des messages TV et tablette
RafalePictoCategories   []string `json:"RAFALE_PICTO_CATEGORIES,omitempty"`
RafalePictoDifficulties []int    `json:"RAFALE_PICTO_DIFFICULTIES,omitempty"`
RafalePictoPassCost     int      `json:"RAFALE_PICTO_PASS_COST,omitempty"`    // 0 à 100 points retirés par passe ; 0 = gratuite
RafalePictoPassLimit    int      `json:"RAFALE_PICTO_PASS_LIMIT,omitempty"`   // 0 = illimitées ; 1 = une seule passe
RafalePictoPoolEnd      string   `json:"RAFALE_PICTO_POOL_END,omitempty"`     // END (absent = END) | LOOP
```

- **Champs propres** : le registre impose un champ par type (`OwnedFields`). `PICTO_*` reste à `PICTO`.
- **`TIME`, `POINTS` (par mot trouvé) et `CATEGORY` (crédit)** sont réutilisés.
- **Crédit** : `game.DefaultPointsTarget` renvoie `TEAM` pour la famille Picto, `RAFALE_PICTO` compris.
- **Registre** : `OwnedFields` = les 7 champs ci-dessus, `MediaSlots` = aucun, `NestableInMotionCard` = `false`,
  `HasPlayerInput` = `true`.
- **Enregistrement** (`POST /questions`, multipart `rafale_picto_*`) : refus `400` préfixé par son code
  (`PICTO_SOURCE_INVALID`, `PICTO_FILTER_INVALID`, `PICTO_WORDS_INVALID`, `PICTO_PASS_INVALID`, `PICTO_POOL_END_INVALID`).
  `PICTO_PASS_INVALID` : coût hors de 0 à 100, ou limite autre que 0 et 1.

### GameState de manche Rafale Picto — v13.1.0, #318 (contracts/picto.md §17.4)

Champs de la famille, sans `omitempty`, remis à vide au `START`, au changement de question, à la relance, à
`InitGameWith` et à `NEW_GAME`. Ils survivent à `stopUnsafe` et restent en `REVEALED`.

| Champ | Type | Contenu |
|---|---|---|
| `PICTO_FOUND_COUNT` | int | Mots trouvés dans la manche (0 en Picto) |
| `PICTO_FOUND_WORDS` | string[] | Mots **trouvés**, dans l'ordre (publics : dits à voix haute). Jamais un mot passé |
| `PICTO_PASS_COUNT` | int | Passes utilisées |
| `PICTO_PASSES_LEFT` | int | Passes restantes ; **−1 = illimité** (et valeur de Picto) |
| `PICTO_ROUND_POINTS` | int | Crédit suggéré : `max(0, PICTO_FOUND_COUNT × POINTS − PICTO_PASS_COUNT × RAFALE_PICTO_PASS_COST)`, calculé par le serveur |

- **`PICTO_OUTCOME`** gagne `POOL_END` (Rafale Picto : plus de mot frais et rien à reboucler). `PICTO_REVEALED_WORD` vaut
  alors `""`.

### GameState PICTO_* — v13.0.0, #192 (contracts/picto.md §5)

Tous présents dans chaque `UPDATE`, **sans `omitempty`**, tableaux jamais `null`. **Jamais persistés** (`state_persistence.go`).
Diffusés aux clients web (admin, anim, TV, tablettes) ; jamais aux buzzers.

| Champ JSON | Type | Contenu |
|---|---|---|
| `PICTO_TEAM` | string | Équipe qui dessine (`""` tant qu'elle n'est pas choisie) |
| `PICTO_TEAM_COLOR` | `[r,g,b]` | Accent de l'équipe |
| `PICTO_DRAWER` | string | ID du bumper VJoueur dessinateur (`""` sinon) |
| `PICTO_DRAWER_NAME` | string | Nom affiché du dessinateur |
| `PICTO_DRAWER_CONNECTED` | bool | Le dessinateur a une connexion `/ws/player` liée |
| `PICTO_CANDIDATES` | `{ID, NAME, CONNECTED}[]` | VJoueurs de l'équipe ; seuls les connectés sont désignables |
| `PICTO_WORDS_COUNT` | int | Nombre de mots de la question (affiché en préparation) |
| `PICTO_CANVAS_EPOCH` | int | Époque de la feuille : +1 à chaque `START` d'une manche PICTO ; en Rafale Picto, +1 à chaque nouveau mot tiré (`START`, puis chaque « Trouvé » ou « Passer » qui amène un mot ; un « Trouvé » ou « Passer » qui termine le pool, et un « Trouvé » sur le gong, ne l'incrémentent pas) ; 0 avant la première |
| `PICTO_OUTCOME` | string | `""` \| `FOUND` \| `TIMEOUT` \| `STOPPED` \| `NO_WORD` \| `POOL_END` (Rafale Picto) (issues de fin de manche, voir GAME_STATE_MACHINE « Fin de manche ») |
| `PICTO_REVEALED_WORD` | string | Mot de la manche, **seulement en `REVEALED`** ; `""` sinon |
| `PICTO_REVEALED_CATEGORY` | string | Catégorie du crédit, en `REVEALED` ; `""` sinon |
| `PICTO_POOL_AVAILABLE` | int | Mots encore tirables : pool filtré et non utilisé (source `RESERVOIR`), mots saisis (source `WORDS`) — v13.1.0, #324. En manche Rafale Picto : mots jamais montrés, plus les passés en attente si `RAFALE_PICTO_POOL_END = LOOP` |
| `PICTO_WORD_CATEGORY` | string | Catégorie du mot en cours (pool), sinon celle de la question — indice TV / anim, jamais le mot — v13.1.0, #324 |

- **Remise à vide** : la préparation (`PICTO_TEAM`, `PICTO_DRAWER`, `PICTO_CANDIDATES`) au changement de question, à
  `InitGameWith` et à `NEW_GAME`. Elle est conservée entre `PREPARE` et `READY`, et à la relance de la même question.
- `PICTO_OUTCOME`, `PICTO_REVEALED_WORD` et `PICTO_REVEALED_CATEGORY` sont remis à vide au changement de question, à la
  relance, à `InitGameWith` et à `NEW_GAME`.
- Le mot de la manche n'est **jamais** dans `GameState` avant `REVEALED`.

## Question (RAFALE type) - v8.0.0, #16

### Modèle RafaleQuestion — Élément du réservoir

```json
{
  "ID": "r-001",
  "QUESTION": "Capitale de l'Italie ?",
  "ANSWER": "Rome",
  "CATEGORY": "GEOGRAPHY",
  "DIFFICULTY": 1
}
```

**Champs** :
- `ID` : identifiant stable, unique dans le réservoir (chaîne)
- `QUESTION` : énoncé, texte seul (pas de média)
- `ANSWER` : réponse attendue, texte seul
- `CATEGORY` : réutilise l'enum `QuestionCategory` + catégories personnalisées découvertes dans `data/files/categories/`
- `DIFFICULTY` : échelle 1–3 (identique `MotionCard.Difficulty`)

**Stockage** : Fichier unique `data/files/rafale/reservoir.json` avec structure `{"QUESTIONS": [RafaleQuestion, ...]}`

**Persistance** : Typée (`LoadRafale()` / `SaveRafale()` / `SetRafalePath()` dans `internal/game/rafale_store.go`), recharger à `App.init()`.

### Flag "déjà utilisée" — Persistant

```json
{
  "USED": {
    "r-001": true,
    "r-005": true
  }
}
```

**Stockage** : Fichier `data/config/rafale_used.json`, **séparé du réservoir** intentionnellement.

**Comportement** :
- Persistant à travers redémarrages (survit fermeture/ouverture serveur)
- Réinitialisé automatiquement dans `InitGame()` (commande `NEW_GAME`) — appel `safeGo("SaveRafaleUsed", ...)`
- Édition du réservoir ne réécrira pas le flag (et inversement)
- La pioche marque la question immédiatement et persiste atomiquement

### Configuration de manche — Question type RAFALE

Réutilise la structure `Question` avec champs existants + nouveaux champs `TypedContent` :

**Champs existants réutilisés** :
- `TIME` : durée totale de la manche (secondes, défaut 120)
- `POINTS` : barème de manche (points d'une bonne réponse)
- `CATEGORY` : catégorie filtre pioche (**catégorie unique**, comme tous les types)

**Champs nouveaux** (portés par `TypedContent`, tous `omitempty`) :
```go
RafaleDifficulty   int      `json:"RAFALE_DIFFICULTY,omitempty"`    // 1–3, unique par manche
RafaleMode         string   `json:"RAFALE_MODE,omitempty"`          // SOLO|CHACUN_SON_TOUR|TANT_QUE_JE_GAGNE|MAILLON_FAIBLE
RafaleQuestionTime int      `json:"RAFALE_QUESTION_TIME,omitempty"` // secondes par question, défaut 3
RafaleMaxQuestions int      `json:"RAFALE_MAX_QUESTIONS,omitempty"` // plafond dur, défaut 100, max 100
```

**Note sur `CATEGORY`** : RAFALE réutilise le champ générique `CATEGORY` de `Question` (catégorie **unique**), exactement comme SPEEDY/QCM/MEMORY/MEMOTION/ARDOISE. Cette unification permet au frontend de lire la catégorie sur la card générique (`question.CATEGORY`) sans branche RAFALE spécifique. La pioche filtre le réservoir selon cette catégorie unique.

### Structure GameState RAFALE

```json
{
  "RAFALE_SUBPHASE": "QUESTION",
  "RAFALE_CURRENT_QUESTION": {
    "ID": "r-001",
    "QUESTION": "Capitale de l'Italie ?",
    "CATEGORY": "GEOGRAPHY",
    "DIFFICULTY": 1
  },
  "RAFALE_QUESTION_TIME": 2500,
  "RAFALE_TEAM_COUNTERS": {
    "team_A": 5,
    "team_B": 3
  },
  "RAFALE_TEAM_STREAK": {
    "team_A": 2,
    "team_B": 1
  },
  "RAFALE_TEAM_ERRORS": {
    "team_A": 1,
    "team_B": 2
  },
  "RAFALE_TEAM_BEST": {
    "team_A": 3,
    "team_B": 2
  },
  "RAFALE_CURRENT_TEAM": "team_A",
  "RAFALE_PARTICIPATING_TEAMS": ["team_A", "team_B"],
  "RAFALE_CURRENT_TEAM_COLOR": [255, 26, 26],
  "RAFALE_ASKED_COUNT": 12,
  "RAFALE_POOL_REMAINING": 38,
  "RAFALE_EXHAUSTED": false
}
```

**Champs** (tous sans `omitempty`, initialisés non-nil) :

| Champ | Type | Description |
|-------|------|-------------|
| `RAFALE_SUBPHASE` | string | État interne : `""` (inactif), `"QUESTION"` (question posée, timer actif), `"ROUND_END"` (attribution points) |
| `RAFALE_CURRENT_QUESTION` | object | Question courante **SANS la réponse attendue** (`RafaleCurrent` : ID, QUESTION, CATEGORY, DIFFICULTY uniquement) |
| `RAFALE_QUESTION_TIME` | int | Décompte timer question courant (microsecondes) |
| `RAFALE_TEAM_COUNTERS` | map | Compteur **cumulatif** réponses correctes par équipe (jamais décrémenté, sauf en MAILLON_FAIBLE) |
| `RAFALE_TEAM_STREAK` | map | Série de bonnes réponses **en cours** par équipe (remise à 0 sur mauvaise réponse, **tous modes**) |
| `RAFALE_TEAM_ERRORS` | map | Nombre cumulé de mauvaises réponses/timeouts par équipe (jamais remis à 0 en manche) |
| `RAFALE_TEAM_BEST` | map | **Max historique de STREAK** (tous modes, calculé automatiquement) — remplace l'ancien max-de-compteur-en-MAILLON |
| `RAFALE_CURRENT_TEAM` | string | Équipe active (multi-mode), vide en SOLO |
| `RAFALE_PARTICIPATING_TEAMS` | array | Équipes en jeu, ordre de rotation |
| `RAFALE_CURRENT_TEAM_COLOR` | array | Couleur RGB équipe active (utilisée pour LED + affichage) |
| `RAFALE_ASKED_COUNT` | int | Nombre total questions tirées depuis début manche |
| `RAFALE_POOL_REMAINING` | int | Questions encore disponibles (recalculé à chaque tirage) |
| `RAFALE_EXHAUSTED` | bool | `true` si pool vide pendant manche |

**Note sur les compteurs** (v8.0.0, bugfix 2026-08-30) :
- `RAFALE_TEAM_COUNTERS` : cumulatif, ne décrémente jamais (sauf MAILLON_FAIBLE qui le remet à 0)
- `RAFALE_TEAM_STREAK` : série **en cours**, remise à 0 sur mauvaise réponse dans **tous les modes**
- `RAFALE_TEAM_ERRORS` : cumulatif, jamais remis à 0
- `RAFALE_TEAM_BEST` : défini comme max(STREAK) sur toute la manche, **alimenté dans tous les modes** (pas seulement MAILLON_FAIBLE)

La distinction COUNTERS vs. STREAK permet au panneau d'équipes de l'animateur d'afficher les séries en cours (dynamique, change souvent) tandis que COUNTERS reste pour l'historique global.

**Persistance** : Tous ces champs sont **éphémères** (exclus de `PersistedGameState`). Seul `rafale_used.json` persiste.

### Types d'élément `RafaleCurrent`

```go
type RafaleCurrent struct {
    ID         string `json:"ID"`
    QUESTION   string `json:"QUESTION"`
    CATEGORY   string `json:"CATEGORY"`
    DIFFICULTY int    `json:"DIFFICULTY"`
}
```

**Invariant critique** : ce type n'a **jamais** de champ `ANSWER`. Cela garantit structurellement que la réponse attendue ne transite jamais via `GameState`, même si un refactor oublie la sérialisation spéciale `RAFALE_ANSWER`.

### Modes de jeu RAFALE

| Mode | Chaîne | Rotation | Compteur sur Mauvais |
|------|--------|----------|----------------------|
| Solo | `"SOLO"` | Aucune | N/A (pas de rotation) |
| Chacun son tour | `"CHACUN_SON_TOUR"` | À chaque réponse (V ou I) | Conservé |
| Tant que je gagne | `"TANT_QUE_JE_GAGNE"` | Réponse I uniquement | Conservé, même équipe continue sur V |
| Maillon faible | `"MAILLON_FAIBLE"` | À chaque réponse (V ou I) | Remis à 0, meilleur mémorisé |

**Scoring pendant manche** : Aucun point réel, seul compteur visible.

**Scoring en fin de manche (ROUND_END)** : Admin/anim clique équipe → `TEAM_POINTS`, valeur pré-remplie = `compteur_retenu × POINTS` (compteur_retenu = `TEAM_BEST` en MAILLON, `TEAM_COUNTERS` sinon). Ajustable avant validation.

## Modèles v12.0.0 — Roue de la Fortune (#144, #145)

Contrat : `contracts/roue.md` §3, §4, §10. Livré dans la v12.0.0.

### Question de type `ROUE` (`TypedContent`, tous `omitempty`)

| Champ JSON | Type | Règle |
|---|---|---|
| `ROUE_PHRASE` | string | Obligatoire. Phrase à deviner, enregistrée telle que saisie (espaces compactés). **Jamais** envoyée à la TV ni aux tablettes (`SecretQuestionFields`). |
| `ROUE_PRESENTATION` | string | Facultative, 80 caractères au plus. Publique. Ne peut pas contenir la phrase (comparaison repliée). |
| `ROUE_MODE` | string | `SOLO` \| `CHACUN_SON_TOUR` \| `TANT_QUE_JE_GAGNE` (défaut). `MAILLON_FAIBLE` refusé. |
| `ROUE_GAINS_RULE` | string | `WINNER_ONLY` (défaut) \| `ALL_TEAMS`. |
| `ROUE_WHEEL_LAYOUT` | string | `strip` (défaut, bandeau) \| `arc`. Forme de la roue sur la TV pour cette question. |
| `ROUE_SHOW_LETTERS` | bool | Affiche sur TV et tablettes les lettres déjà proposées. Absent = `true` ; écrit seulement pour `false`. |

Champs communs réutilisés : `CATEGORY`, bloc son de question. `ANSWER`, `POINTS` et `TIME` ne sont pas utilisés
(la phrase n'est jamais copiée dans `ANSWER`). Aucun chronomètre global. Non générable par IA.

Refus à l'enregistrement (`POST /questions`, `400`, rien n'est écrit) : `ROUE_PHRASE_EMPTY`,
`ROUE_PHRASE_INVALID_CHAR`, `ROUE_PHRASE_WORD_TOO_LONG`, `ROUE_PHRASE_TOO_LONG`, `ROUE_PRESENTATION_TOO_LONG`,
`ROUE_PRESENTATION_CONTAINS_PHRASE`, `ROUE_MODE_INVALID`, `ROUE_GAINS_RULE_INVALID`, `ROUE_WHEEL_LAYOUT_INVALID`.

Phrase : caractères admis = lettres (accents admis), chiffres, espace, `' - . , ! ? :`. Affichage en majuscules, accents
repliés. Mise en lignes : 4 lignes de 14 colonnes au plus, mots non coupés, calculée **par le serveur seul**.

### GameState ROUE (sans `omitempty`, jamais persistés)

| Champ | Type JSON | Contenu |
|---|---|---|
| `ROUE_SUBPHASE` | string | `""` \| `TURN` \| `SPINNING` \| `STOPPING` \| `LETTER` \| `LIT` \| `REVEALING` \| `ANSWER` \| `TURN_END` \| `SOLVED` \| `VOWEL_LIT` \| `VOWEL_REVEALING` (v12.1.0) |
| `ROUE_STEP` | int | 1 à 7 ; 0 hors tour (voir `GAME_STATE_MACHINE.md`) |
| `ROUE_TEAMS` | string[] | Équipes participantes, ordre de rotation |
| `ROUE_CURRENT_TEAM` | string | Équipe qui a la main (`""` hors manche) |
| `ROUE_CURRENT_TEAM_COLOR` | int[] | RGB, accent de la roue |
| `ROUE_NEXT_TEAM` | string | `ANSWER` / `TURN_END` : équipe désignée par « Équipe suivante » |
| `ROUE_NEXT_DEFAULT` | string | `ANSWER` / `TURN_END` : `SAME` ou `NEXT` (bouton conseillé) |
| `ROUE_TEAM_BANK` | map équipe → int | Cagnotte de manche |
| `ROUE_TURN_GAIN` | int | Gain du tour, pas encore ajouté à la cagnotte |
| `ROUE_BOARD` | `{ "COLS": 14, "ROWS": string[] }` | `_` = lettre cachée, `*` = cachée et éclairée (sous-phase `LIT`, étape 5 de `ROUE_STEP` ; sous-phase `VOWEL_LIT`, étape 1), autre = visible |
| `ROUE_LETTERS` | `{ "LETTER", "TEAM", "HIT" }[]` | Lettres proposées, dans l'ordre : consonnes, et voyelles depuis v12.1.0 |
| `ROUE_SHOW_LETTERS` | bool | Copie du réglage de la question |
| `ROUE_CONSONANTS_LEFT` | bool | Il reste au moins une consonne cachée |
| `ROUE_WHEEL` | objet | `LAYOUT`, `SPIN_PERIOD_MS`, `SPIN_MAX_MS`, `FLIP_INTERVAL_MS`, `SEGMENTS` (`{ID, KIND, VALUE, BONUS}`, `KIND` ∈ `value \| bankrupt \| lose_turn` — `bonus` retiré en v12.2.0 ; `BONUS` bool : marque 🎁 sur une case `value`, §17.6), `CURRENT`, `STOP` (`{TO, DURATION_MS}` ou `null`), `SPIN_UP_MS` (durée de la montée, posée au `START` = 2 × `SPIN_PERIOD_MS`, soit 1 tour, 5 s par défaut), `FULL_SPEED` (`true` seulement en `SPINNING` une fois la montée terminée ; `false` pendant la montée et hors `SPINNING`) |
| `ROUE_LAST_EVENT` | objet | `{ SEQ, KIND, TEAM, LETTER, COUNT, VALUE, GAIN }` — au plus un événement par action |
| `ROUE_WINNER` | string | Équipe qui a résolu (`""` sinon) |
| `ROUE_AWARDS` | map équipe → int | Points crédités à la résolution |

Règle de sérialisation : `ROUE_PHRASE` est retiré de `/ws/tv`, `/ws/player` (tablettes), dans toutes les phases.
Admin et animateur le reçoivent.

### Section `wheel` de `game-config.json`

Struct Go `config.WheelConfig` (`internal/config/gameconfig.go`). Une section absente donne la roue par défaut.

```json
"wheel": {
  "max_points": 1000,
  "step": 50,
  "bankrupt_count": 2,
  "lose_turn_count": 1,
  "bonus_count": 0,
  "bonus_mode": "EPHEMERAL",
  "spin_period_ms": 2500,
  "spin_max_ms": 10000,
  "stop_duration_ms": 4000,
  "flip_interval_ms": 600
}
```

| Champ | Défaut | Bornes / règle |
|---|---|---|
| `max_points` | 1000 | Entier, 1 000 000 au plus |
| `step` | 50 | Entier ≥ 1, strictement inférieur à `max_points` ; s'il ne divise pas `max_points`, il est corrigé au diviseur le plus proche (égalité : le plus petit) — réponse `step_adjusted_from` |
| `bankrupt_count` | 2 | ≥ 0 |
| `lose_turn_count` | 1 | ≥ 0 |
| — | — | 64 cases au plus, sinon `400` et rien n'est enregistré |
| `spin_period_ms` | 2500 | 1000–6000 ; hors bornes ramené à la borne. Fixe aussi la durée de la montée : `2 × spin_period_ms` (1 tour, 2 à 12 s) |
| `spin_max_ms` | 10000 | 3000–30000 |
| `stop_duration_ms` | 4000 | 1500–8000 |
| `flip_interval_ms` | 600 | 200–1500 ; non exposé dans l'interface en v12.0 |
| `bonus_count` | 0 | *(v12.1.0 LOT-2, #309)* Nombre global de marques BONUS, 0 à 4 ; absent = 0. Ne compte pas dans la limite de 64 cases (v12.2.0) ; `POST` refusé si le nombre dépasse le maximum de la roue (§17.3) |
| `bonus_mode` | `EPHEMERAL` | *(v12.2.0, #317)* `EPHEMERAL` \| `PERMANENT` ; absent = `EPHEMERAL` ; autre valeur : `400`, rien n'est écrit |

La roue (`SEGMENTS`) n'est pas saisie : elle est générée par le serveur (`internal/game/roue_wheel.go`, contrat §10.1)
et figée dans `ROUE_WHEEL` au `START`. La forme de la roue n'est pas dans la configuration : c'est `ROUE_WHEEL_LAYOUT`
de la question. `GET /game-config.json` renvoie `wheel` et `wheel_default` (lecture seule) ; `POST` remplace la section.

## Modèles v12.1.0 — Achat de voyelles (#147) et case BONUS (#308)

Contrat : `contracts/roue.md` §15. Tous les ajouts sont des champs, valeurs d'énumération et actions nouvelles ; une
question v12.0 se lit sans changement (défauts ci-dessous).

### Question de type `ROUE` (`TypedContent`, `OwnedFields`)

| Champ JSON | Type | Défaut (absent) | Règle |
|---|---|---|---|
| `ROUE_BUY_VOWELS` | bool | `true` | Achat de voyelles autorisé ; écrit seulement pour `false` |
| `ROUE_VOWEL_TIMING` | string | `BEFORE` | `BEFORE` \| `AFTER` \| `BOTH` (moment de l'achat) |
| `ROUE_VOWELS_BEFORE` | string | `MANY` | `ONE` \| `MANY`, par tour, avant de tourner |
| `ROUE_VOWELS_AFTER` | string | `MANY` | `ONE` \| `MANY`, par arrêt de la roue |
| `ROUE_VOWEL_PRICE` | int | 250 | 1 à 1 000 000 |
| `ROUE_VOWEL_GAIN` | string | `NONE` | `NONE` \| `REFUND` \| `PER_OCCURRENCE` (gain d'une voyelle présente) |
| `ROUE_BONUS_COUNT` | int | suit `wheel.bonus_count` | 0 à 4. Présent = personnalisé (0 compris) ; absent = suit le global (v12.1.0 LOT-2, §16.2) |

Refus à l'enregistrement (`400`, rien n'est écrit) : `ROUE_VOWEL_TIMING_INVALID`, `ROUE_VOWELS_BEFORE_INVALID`,
`ROUE_VOWELS_AFTER_INVALID`, `ROUE_VOWEL_PRICE_INVALID`, `ROUE_VOWEL_GAIN_INVALID`, `ROUE_BONUS_COUNT_INVALID`
(hors 0 à 4, ou plus de BONUS que le maximum de la roue, §17.3 en v12.2.0) ; composition invalide autrement : `ROUE_WHEEL_INVALID` (§16).

### GameState ROUE — champs ajoutés (sans `omitempty`, jamais persistés)

| Champ | Type JSON | Contenu |
|---|---|---|
| `ROUE_BUY_VOWELS` | bool | Copie du réglage au `START` (`false` hors manche) |
| `ROUE_VOWEL_TIMING` | string | Moment effectif, copié au `START` (`""` hors manche) |
| `ROUE_VOWELS_BEFORE` | string | Nombre effectif avant de tourner (`""` hors manche) |
| `ROUE_VOWELS_AFTER` | string | Nombre effectif après l'arrêt (`""` hors manche) |
| `ROUE_VOWEL_PRICE` | int | Prix effectif (0 hors manche) |
| `ROUE_VOWEL_GAIN` | string | Option effective (`""` hors manche) |
| `ROUE_VOWELS_LEFT` | bool | Il reste au moins une voyelle ni révélée ni proposée (pendant de `ROUE_CONSONANTS_LEFT`) |
| `ROUE_TURN_VOWEL` | bool | Une voyelle présente achetée avant de tourner a été révélée dans ce tour ; remis à `false` à chaque entrée dans un tour |
| `ROUE_STOP_VOWEL` | bool | Une voyelle présente a été achetée après l'arrêt courant ; remis à `false` à `ROUE_SPIN` et à chaque entrée dans un tour |

Les sous-phases `VOWEL_LIT` et `VOWEL_REVEALING` (`ROUE_STEP` = 1) sont ajoutées à `ROUE_SUBPHASE` : achat avant de
tourner. L'achat après l'arrêt réutilise `LIT`, `REVEALING` et `ANSWER`.

`ROUE_LETTERS` contient aussi les voyelles proposées (`ROUE_BOARD` ne montre que les voyelles présentes révélées). Une entrée est une voyelle si sa lettre est
dans `A E I O U Y` ; le calcul de `ROUE_CONSONANTS_LEFT` les ignore.

### Roue générée

- `ROUE_WHEEL.SEGMENTS[].KIND` accepte `bonus` (valeur 0, pas de gain). *Superseded en v12.2.0 : `bonus` retiré, voir section v12.2.0.* Placement et limite de 64 cases : contrat §15.2.2.
- `ROUE_LAST_EVENT.KIND` accepte `VOWEL_HIT`, `VOWEL_MISS`, `BONUS` (et `FLIP` pour une voyelle).

### Composition de la roue par question — v12.1.0 LOT-2 (#309)

Contrat : `contracts/roue.md` §16. Règle unique : **champ présent = paramètre personnalisé pour cette question ; champ
absent = le paramètre suit le réglage global** (`wheel` de `game-config.json`). Les 5 champs sont des entiers
nullables (`*int` côté Go) : `0` est une valeur personnalisée valable, distincte de « absent ».

| Champ JSON | Type | Suit le global quand absent |
|---|---|---|
| `ROUE_WHEEL_MAX_POINTS` | int | `wheel.max_points` |
| `ROUE_WHEEL_STEP` | int | `wheel.step` ; valeur enregistrée corrigée au diviseur le plus proche du maximum effectif |
| `ROUE_WHEEL_BANKRUPT_COUNT` | int | `wheel.bankrupt_count` |
| `ROUE_WHEEL_LOSE_TURN_COUNT` | int | `wheel.lose_turn_count` |
| `ROUE_BONUS_COUNT` | int | `wheel.bonus_count` |

- Les durées (vitesse, durée maximale, freinage, retournement) restent toujours globales.
- Une valeur personnalisée égale au global reste personnalisée ; seul le retour explicite au global retire le champ.
- Question LOT-1 avec `ROUE_BONUS_COUNT` seul : seul son BONUS est personnalisé, les autres paramètres suivent le global.
- `GameState` : aucun champ nouveau. `ROUE_WHEEL.SEGMENTS` reflète la composition effective, construite au `START`.
- Refus à l'enregistrement (`400`, rien n'est écrit) : `ROUE_WHEEL_INVALID` (composition invalide, sauf le seul cas BONUS) ;
  `ROUE_BONUS_COUNT_INVALID` (BONUS hors 0 à 4, ou plus de BONUS que le maximum de la roue, envoyé ou hérité du global ; règle de la v12.2.0 en §17.3, qui remplace le dépassement de 64 cases).

## Modèles v12.2.0 — BONUS sur case à points (#316) et BONUS éphémère (#317)

Contrat : `contracts/roue.md` §17 (rév. 9.1), qui prime sur §15.2 et §16 pour le nombre de cases et la case BONUS.

### Question de type `ROUE` (`TypedContent`, `OwnedFields`)

| Champ JSON | Type | Défaut (absent) | Règle |
|---|---|---|---|
| `ROUE_BONUS_MODE` | string | suit `wheel.bonus_mode` | `EPHEMERAL` \| `PERMANENT`. Présent = personnalisé ; absent = suit le global. Champ de formulaire `roue_bonus_mode` (vide = global). Refus `400 ROUE_BONUS_MODE_INVALID` |

### GameState ROUE — champ ajouté (sans `omitempty`, jamais persisté)

| Champ JSON | Type | Contenu |
|---|---|---|
| `ROUE_BONUS_MODE` | string | Mode effectif de la manche, copié au `START` (`EPHEMERAL` \| `PERMANENT`) ; `""` hors manche |

### Roue générée

- `ROUE_WHEEL.SEGMENTS[]` : `{ "ID", "KIND", "VALUE", "BONUS" }`. `BONUS` (bool, sans `omitempty`) vaut `true` pour une
  case à points marquée ; `false` pour BANQUEROUTE et PERDU. `KIND` ∈ `value | bankrupt | lose_turn` (`bonus` retiré).
- `BONUS` peut passer de `true` à `false` (mode éphémère, à la première lettre ou voyelle choisie après l'arrêt), jamais
  l'inverse : le nombre et l'ordre des cases ne changent pas pendant la manche.
- `ROUE_LAST_EVENT.KIND = BONUS` : `VALUE` = valeur de la case, `GAIN` = 0.
- Nombre de cases `N = V + B + P` : les marques BONUS ne comptent pas dans les 64 cases.
- `POST /api/roue/wheel-preview` : la réponse porte les marques d'un tirage ; un nouvel appel peut les placer ailleurs.
  Le champ `bonus_mode` est accepté et ignoré.

### Limites et refus

- Maximum de BONUS d'une roue : le plus petit de 4, de la place libre entre les cases spéciales, et de
  `X ≤ ⌊(V − B − P) / 2⌋` (contrat §17.3).
- À l'enregistrement (`game-config.json`, `POST /questions`, `wheel-preview`) : `400 ROUE_BONUS_COUNT_INVALID` si le
  nombre de BONUS dépasse ce maximum. Au `START` : réduction, jamais de refus.

### Fixture et tests

- `web/src/hooks/fixtures/roue-gamestate.312.json` : couvre `ROUE_BONUS_MODE` et le champ `BONUS` des cases.


## Question (INTRUS type) — v14.0.0, #332

Référence : `contracts/intrus.md` §3. Une question INTRUS pose un thème (`QUESTION`) et une grille de 4 à 12 propositions, avec X ≥ 1 bonnes réponses et Y ≥ 1 intrus.

```jsonc
{
  "ID": "q-123",
  "TYPE": "INTRUS",
  "QUESTION": "Capitales européennes",
  "POINTS": "2",                        // points par bonne réponse
  "TIME": "120",                        // chronomètre de manche (s) ; "0" ou absent = aucun
  "INTRUS_ITEMS": [                     // 4 à 12 propositions
    { "ID": "i1", "TEXT": "Paris", "IMAGE": "/question/q-123/intrus_i1_4821.jpg" },  // IMAGE facultative
    { "ID": "i6", "TEXT": "Sydney" }
  ],
  "INTRUS_WRONG": ["i6"],               // intrus — SECRET (jamais TV ni tablettes)
  "INTRUS_MODE": "TANT_QUE_JE_GAGNE",   // SOLO | CHACUN_SON_TOUR | TANT_QUE_JE_GAGNE ; absent = SOLO
  "INTRUS_DISPLAY": "HIDDEN",           // VISIBLE | HIDDEN ; absent = VISIBLE
  "INTRUS_MEMORIZE_DURATION": 10,       // 0 (pas de mémorisation) ou 3 à 120 s, HIDDEN seulement
  "INTRUS_SUDDEN_DEATH": true,          // absent = false
  "INTRUS_RESET": false,                // absent = false ; TANT_QUE_JE_GAGNE seulement
  "INTRUS_WRONG_PENALTY": -1            // −100..0, 0 = aucune ; ignorée avec la RAZ
}
```

Les images sont par proposition (champ `intrus_item_image_<index>` à l'upload), en nombre variable : `MediaSlots` n'est pas utilisé pour ce type. `OwnedFields` : `INTRUS_ITEMS`, `INTRUS_WRONG`, `INTRUS_MODE`, `INTRUS_DISPLAY`, `INTRUS_MEMORIZE_DURATION`, `INTRUS_SUDDEN_DEATH`, `INTRUS_RESET`, `INTRUS_WRONG_PENALTY`.

### Règles de validation et codes de refus (HTTP 400, `CODE: message`)

Appliquées côté serveur uniquement, à l'upload (`POST /questions`, multipart) :

| Règle | Code |
|-------|------|
| 4 à 12 propositions | `INTRUS_ITEM_COUNT` |
| `TEXT` après `trim` : 1 à 40 caractères (obligatoire, même avec image) | `INTRUS_ITEM_LENGTH` |
| Pas de doublon de `TEXT` (sans casse ni accents) | `INTRUS_ITEM_DUPLICATE` |
| `ID` fourni : `^[A-Za-z0-9_-]{1,32}$`, unique ; contrôlé avant toute écriture | `INTRUS_ITEM_ID_INVALID` |
| `INTRUS_WRONG` non vide, IDs existants, au moins une bonne réponse | `INTRUS_WRONG_COUNT` |
| `INTRUS_MODE` valide ou absent | `INTRUS_MODE_INVALID` |
| `INTRUS_DISPLAY` valide ou absent | `INTRUS_DISPLAY_INVALID` |
| `HIDDEN` : mémorisation entière égale à 0 (pas de phase `MEMORIZE`) ou de 3 à 120 ; 1, 2, négative, > 120 ou non entière refusée | `INTRUS_MEMORIZE_INVALID` |
| `INTRUS_RESET = true` seulement en `TANT_QUE_JE_GAGNE` | `INTRUS_RESET_MODE` |
| Image : extension autorisée (png, jpg, jpeg, gif, webp, svg), 2 Mo max par fichier, chemin dans `questions/<id>/` | `INTRUS_IMAGE_INVALID` |

`TIME` et `INTRUS_WRONG_PENALTY` invalides sont lus comme 0, sans erreur. Les `ID` absents sont attribués par le serveur (`i1`, `i2`…). Un `ID` fourni n'est jamais utilisé avant validation ; les noms de fichiers image sont construits à partir d'un ID validé (`intrus_<ID>_<aléa>.<ext>`).
