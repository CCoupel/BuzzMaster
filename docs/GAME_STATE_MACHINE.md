# BuzzControl - Machine à États du Jeu

Ce document décrit la machine à états qui gouverne le déroulement d'une partie dans BuzzControl.

## États du Jeu (Phases)

| Phase | Description | Badge Timer |
|-------|-------------|-------------|
| **STOPPED** | État initial ou après arrêt du jeu. Aucune question active. | *(aucun)* |
| **PREPARE** | Question sélectionnée, en attente des PONG des buzzers. | `PREPARATION` (orange) |
| **READY** | Tous les buzzers ont répondu PONG, prêt à démarrer. | `PRET` (cyan) |
| **STARTED** | Jeu en cours, chronomètre actif. | `EN COURS` (vert) |
| **PAUSED** | Jeu en pause, chronomètre suspendu. | `PAUSE` (bleu) |
| **REVEALED** | Réponse affichée. | `REPONSE` (violet) |

## Diagramme des États

```
                    ┌─────────────────────────────────────┐
                    │                                     │
                    ▼                                     │
┌─────────┐ click ┌─────────┐  tous PONG  ┌───────┐      │
│ STOPPED │─quest─►│ PREPARE │────reçus───►│ READY │      │
└────┬────┘       └────▲────┘             └───┬───┘      │
     │                 │  ▲                   │          │
     │                 │  │            click START       │
     │                 │  │                   │          │
     │  ┌──────────┐   │  │                   ▼          │
     │  │ REVEALED │◄──┼──┼────────────┌─────────┐       │
     │  └────┬─────┘   │  │            │ STARTED │◄──┐   │
     │       │         │  │            └────┬────┘   │   │
     │       │         │  │                 │        │   │
     │       │         │  └─click question──┘        │   │
     │       │         │                    │        │   │
     ▲       │         │              click PAUSE    │   │
     │ click │         │                    │        │   │
     │REPONSE│         │                    ▼        │   │
     │       │         │               ┌────────┐    │   │
     │       │         │               │ PAUSED │────┘   │
     │       ▼         │               └───┬────┘ click  │
     └───────┴─────────┴───ou timer=0──────┘    CONTINUE │
                       │                                 │
                       └────────click question───────────┘
```

## Tableau des Transitions

| État Courant | État Cible | Événement | Comportement Admin | Comportement Joueur (TV) |
|--------------|------------|-----------|-------------------|-------------------------|
| **STOPPED** | PREPARE | Click question | Question mise en évidence (bordure bleue), équipes/joueurs grisés, boutons START/PAUSE/REPONSE désactivés | Efface l'écran, affiche "PREPAREZ-VOUS" |
| **REVEALED** | PREPARE | Click question | Idem ci-dessus | Idem ci-dessus |
| **PREPARE** | PREPARE | Click autre question | Change de question, renvoie PING, boutons inchangés | Réaffiche "PREPAREZ-VOUS" |
| **PREPARE** | PREPARE | Réception PONG | Le joueur concerné reprend sa couleur. L'équipe reprend sa couleur quand TOUS ses joueurs ont envoyé PONG. Boutons inchangés (désactivés) | Pas de changement |
| **PREPARE** | READY | Tous PONG reçus **ET participants conformes** | Bouton START devient actif. PAUSE/REPONSE restent désactivés | "PREPAREZ-VOUS" clignote |
| **READY** | PREPARE | Sélection participants non conforme (#172) | Retour automatique en attente, motif d'incompatibilité affiché | Réaffiche "PREPAREZ-VOUS" |
| **READY** | PREPARE | Click autre question | Change de question, renvoie PING, retour en attente des PONGs | Réaffiche "PREPAREZ-VOUS" |
| **READY** | STARTED | Click START | Bouton START devient STOP (actif). Bouton PAUSE actif. REPONSE désactivé. Timer démarre | Affiche la question + média. Chronomètre démarre |
| **STARTED** | PAUSED | Click PAUSE | STOP reste actif. PAUSE devient CONTINUE (actif). REPONSE désactivé | Chronomètre en pause (clignote) |
| **PAUSED** | STARTED | Click CONTINUE | STOP reste actif. CONTINUE devient PAUSE (actif). REPONSE désactivé | Chronomètre reprend |
| **STARTED** | STOPPED | Click STOP | STOP désactivé. PAUSE désactivé. REPONSE actif | Chronomètre arrêté, question visible (sans réponse) |
| **PAUSED** | STOPPED | Click STOP | STOP désactivé. PAUSE désactivé. REPONSE actif | Chronomètre arrêté, question visible (sans réponse) |
| **STARTED** | STOPPED | Timer = 0 | STOP désactivé. PAUSE désactivé. REPONSE actif | Chronomètre à 00:00, question visible (sans réponse) |
| **PAUSED** | STOPPED | Timer = 0 | STOP désactivé. PAUSE désactivé. REPONSE actif | Chronomètre à 00:00, question visible (sans réponse) |
| **STOPPED** | REVEALED | Click REPONSE | STOP désactivé. PAUSE désactivé. REPONSE désactivé | Affiche la réponse |

## Affichage TV par État

| État | Affichage TV (Question normale) | Affichage TV (Question QCM) |
|------|--------------------------------|----------------------------|
| **STOPPED** (initial) | Écran vide / Logo | Écran vide / Logo |
| **PREPARE** | "PREPAREZ-VOUS" fixe | "PREPAREZ-VOUS" fixe |
| **READY** | "PREPAREZ-VOUS" clignotant | "PREPAREZ-VOUS" clignotant + **4 réponses QCM affichées** |
| **STARTED** | Question + média + chronomètre actif | Question + média + chronomètre + 4 réponses QCM |
| **PAUSED** | Question + média + chronomètre clignotant | Question + média + chronomètre clignotant + 4 réponses QCM |
| **STOPPED** (après jeu) | Question + média + chronomètre arrêté (SANS réponse) | Question + média + chronomètre arrêté + 4 réponses QCM |
| **REVEALED** | Question + média + **RÉPONSE** | Question + média + **bonne réponse en couleur, mauvaises grisées** |

### Affichage TV — Forçage au Lancement d'une Manche (#240)

L'affichage TV (sélecteur Jeu/Équipes/Joueurs/Palmarès, champ `state.Page`, action WebSocket `REMOTE`) est **remis automatiquement sur "Jeu"** (valeur `GAME`) lors du lancement d'une manche, pour s'assurer que les joueurs voient le contenu de jeu sans action supplémentaire de l'animateur. Forçage appliqué à :
- **Entrée PREPARE** : sélection ou changement de question (tous types) ;
- **Passage READY → STARTED** : clic START, StartImmediate, fin du compte à rebours 3-2-1 ;
- **CONTINUE après PAUSE** : reprise de la question (décision utilisateur) ;
- **Départ d'une carte MEMOTION** ou **tirage RAFALE d'une carte** (validé par l'utilisateur en QUALIF v11.1.0.14).

**Pas de forçage sur** : PAUSE (l'affichage peut rester sur Équipes pendant une pause), REVEAL, STOP, retour automatique READY→PREPARE (#172), NEW_GAME, aucune autre transition.

**Pas un verrou** : après le forçage, l'animateur peut toujours rebasculer manuellement sur Équipes/Joueurs/Palmarès via le bouton du sélecteur TV en `/admin` ou l'action `REMOTE`. **Exception** : un changement de vue manuel envoyé **pendant le compte à rebours 3-2-1** est écrasé à son terme (`actualStart()` re-force `GAME` avant la transition STARTED).

**Impact** : serveur uniquement (Go moteur) ; aucun nouveau champ, aucun changement de protocole, aucun impact BuzzClick. Le VPlayer suit le même `state.Page` et bascule automatiquement.

## États des Boutons Admin

| État | START/STOP | PAUSE/CONTINUE | REPONSE |
|------|------------|----------------|---------|
| **STOPPED** (initial) | Désactivé | Désactivé | Désactivé |
| **PREPARE** | Désactivé | Désactivé | Désactivé |
| **READY** | START (actif) | Désactivé | Désactivé |
| **STARTED** | STOP (actif) | PAUSE (actif) | Désactivé |
| **PAUSED** | STOP (actif) | CONTINUE (actif) | Désactivé |
| **STOPPED** (après jeu) | Désactivé | Désactivé | **Actif** |
| **REVEALED** | Désactivé | Désactivé | Désactivé |

> **Note**: Le bouton REPONSE n'est actif que dans l'état STOPPED après qu'une question ait été jouée (transition depuis STARTED ou PAUSED).

## Messages Broadcast (WebSocket/TCP)

| Transition | Message Broadcast | Destinataires |
|------------|-------------------|---------------|
| → PREPARE | PING | Buzzers (TCP) |
| → READY | READY | Web clients + Buzzers |
| → STARTED | START | Web clients + Buzzers |
| → PAUSED | PAUSE | Web clients + Buzzers |
| → STOPPED | STOP | Web clients + Buzzers |
| → REVEALED | REVEAL | Web clients |

## Gestion des Équipes/Joueurs

### Phase PREPARE
- Tous les joueurs et équipes sont grisés (en attente de PONG)
- À la réception d'un PONG d'un joueur :
  - Le joueur reprend sa couleur
  - L'équipe reprend sa couleur **uniquement** quand **tous** ses joueurs ont envoyé leur PONG

### Transition PREPARE → READY
- Se déclenche automatiquement quand **tous les buzzers connectés ont répondu PONG**
- **ET** que la sélection des équipes participantes est **conforme** aux règles du mode (#172)
- Si aucun buzzer n'est connecté, la transition est immédiate (si conformité OK)

### Règles de Conformité des Participants (#172)

La sortie de `PREPARE` vers `READY` dépend désormais de deux critères indépendants : les buzzers physiques ET la sélection des équipes.

**Pour les modes simples (SPEEDY, QCM, ARDOISE) :** Aucun changement — au moins une équipe active requise, déjà le cas auparavant.

**Pour les modes de sélection :**

| Type | Critère | Exemple | Comportement |
|------|---------|---------|--------------|
| **MEMORY SOLO** | Exactement 1 équipe sélectionnée | `["Red"]` | Permis → READY, sinon reste PREPARE |
| **MEMORY multi** (CHACUN_SON_TOUR, TANT_QUE_JE_GAGNE) | Au moins 2 équipes sélectionnées | `["Red", "Blue"]` | ≥2 → READY ; <2 → PREPARE |
| **MEMOTION** | Au moins 1 équipe sélectionnée | `["Red"]` | ≥1 → READY ; 0 → PREPARE |
| **Type inconnu** | Permissif | N/A | Toujours permis (défaut sûr) |

### Retour Arrière READY → PREPARE (#172)

Si la sélection des participants cesse d'être conforme **alors que la phase est `READY`**, la question repasse automatiquement en `PREPARE` :
- **Quand cela arrive** : un administrateur retire une équipe de la sélection (ex. en MEMORY SOLO, passer de 1 équipe à 0, ou en MEMORY multi, de 2 équipes à 1)
- **Jamais depuis une phase de jeu** : `STARTED`, `PAUSED`, `COUNTDOWN`, `REVEALED` restent insensibles aux changements de sélection
- **Comportement** : le motif d'attente est affiché à la régie et sur la tablette animateur (`#172 Bloc C`)
- **Remise en conformité** : dès que la sélection redevient valide, repasse automatiquement en `READY` sans geste supplémentaire

### Verrou des équipes pendant une question (v11.2, #249)

Le drapeau `TEAMS_LOCKED` suit la question, pas la phase :

| Moment | `TEAMS_LOCKED` |
|--------|----------------|
| Démarrage du serveur | `false` |
| `Ready()` (sélection d'une question, `PREPARE`) | `true` |
| `STARTED`, `PAUSED`, `STOPPED` de cette question | `true` |
| `Reveal()` (`REVEALED`) | `false` |
| `NEW_GAME` / `InitGame` | `false` |

- Une question abandonnée (jamais révélée, sélectionnée par erreur en `PREPARE`/`READY`) garde le verrou
  jusqu'à la sélection suivante ou jusqu'à `NEW_GAME`. Depuis `PREPARE`/`READY`, `REVEALED` n'est pas
  atteignable.
- Verrou actif : renommage et suppression d'équipe refusés (`TEAMS_UPDATE_REFUSED`). Ajout, couleur et
  affectation de joueurs restent permis.
- Hors verrou : renommage reporté sous la nouvelle clé ; suppression = effacement des états de jeu de
  l'équipe, historique conservé avec `TEAM_DELETED`.

Contrats : `contracts/game-state.md` §`TEAMS_LOCKED`, `contracts/websocket-actions.md` §UPDATE.

## Manches et entractes de manche (v11.2, #245)

- **Déroulé** : la règle de parcours est celle de `NEXT_QUESTION` (`contracts/websocket-actions.md`). Une entrée `ENTRACTE` est
  une entrée comme une autre : « à suivre » la propose, qu'elle soit manuelle, programmée ou une entracte automatique de manche.
- **`ROUND_CONTEXT`** (position de la question courante dans les manches) : calculé à `READY`, après `ROUNDS_UPDATE`, `DELETE` et `NEW_GAME`.
  `FIRST_OF_ROUND` sert au titre de manche affiché sur la TV en READY.
- **Entracte** : `ENTRACTE_SET{ACTIVE:true}` reste réservé à l'admin (manuel). L'anim peut seulement terminer l'entracte
  (`ENTRACTE_SET{ACTIVE:false}`), ce qui n'est jamais bloqué, même pendant `LAUNCH_LOCK`.
- **Suppression pendant le jeu** : `ROUNDS_UPDATE{DELETED_ROUNDS{DELETE}}` est refusé (`QUESTION_IN_PROGRESS`) si la question courante
  est concernée et que la phase est `PREPARE`, `READY`, `COUNTDOWN`, `STARTED` ou `PAUSED`. Au repos (`STOPPED`, `REVEALED`, `NEW_GAME`), la suppression est permise. `KEEP` n'est jamais concerné.

## Fenêtre « déjà crédité » — GameTime (v11.2, #256)

`GameTime` (horodatage µs) borne les crédits de la question courante qui comptent comme « déjà créditée ». Un crédit
`POINTS_AWARDED` compte seulement s'il a un horodatage ≥ `GameTime` et concerne la question courante.

`GameTime` est posé à :
- la **création du moteur** (démarrage du serveur) : l'historique rechargé n'est compté pour aucune question tant qu'elle
  n'a pas été sélectionnée ou lancée ;
- **`Ready()`** (sélection de la question, `PREPARE`) : une question rejouée ne retient plus les crédits de la manche précédente ;
- **`actualStart()`** et **`StartImmediate()`** (START) : la fenêtre repart du départ réel.

`NEW_GAME` (`InitGameWith`) ne réécrit pas `GameTime` : la prochaine sélection le remet.

## Type de jeu RAFALE (v8.0.0, #16)

### Vue d'ensemble

RAFALE n'ajoute **aucune phase** à la machine à états principale (STOPPED/PREPARE/READY/COUNTDOWN/STARTED/PAUSED/REVEALED). C'est un **nouveau `QuestionType`** qui suit le patron MEMOTION : il porte une configuration de manche et génère des **sous-phases** internes.

**Option alphabétique (v11.4.0, #282)** : sans nouvelle phase. Le tirage suit des passes A→Z (une réponse par lettre et par passe), construites au début de la manche et consommées par le tirage ; le pré-tirage de la question suivante (§13.4) utilise le même tirage. `RAFALE_CURRENT_LETTER` et `RAFALE_LETTERS` sont posés à chaque question et réinitialisés comme les autres champs RAFALE (`contracts/rafale.md` §15.4–§15.5).

**Décompte sonore (v11.4.0, #287)** : le son de décompte n'est pas une phase. Il démarre avec le chrono de réponse (rappel `OnAnswerTimerStarted`), suit PAUSE/CONTINUE (pause et reprise) et s'arrête à l'expiration, au STOP, au REVEAL, à NEW_GAME et quand le son est coupé (`contracts/sound.md` §12). En RAFALE, il est déclenché par manche, jamais par question.

### Sous-phases RAFALE

Au lieu d'une seule question avec une seule réponse, RAFALE enchaîne les questions automatiquement jusqu'à expiration du timer. Deux sous-phases gouvernent ce comportement :

| Sous-phase | Description | Durée | Comportement |
|---|---|---|---|
| **QUESTION** | Question courante affichée, timer question actif (~3 s) | ~3 s | L'animateur valide/invalide, ou timer=0 → réponse invalide |
| **ROUND_END** | Manche terminée, équipes attendent attribution des points | indéfini | Admin/anim clique une équipe → `TEAM_POINTS`, revient à STOPPED |

```
Début manche RAFALE (phase=STARTED)
    ↓
[QUESTION] — timer manche actif (~120 s), timer question actif (~3 s)
    ↓
    ├─ VALIDE → compteur++, rotation si applicable, pioche suivante
    │
    ├─ INVALIDE → rotation si applicable, pioche suivante
    │
    ├─ Timer question → 0 (identique à INVALIDE)
    │
    └─ Timer manche → 0 OU pool épuisé OU plafond MAX_QUESTIONS
                         ↓
                    [ROUND_END]
                         ↓
                    Admin clique équipe (TEAM_POINTS) → fin manche

```

### Champs GameState RAFALE (tous présents, aucun `omitempty`)

```go
RAFALE_SUBPHASE          RafaleSubPhase  // "" | "QUESTION" | "ROUND_END"
RAFALE_CURRENT_QUESTION  RafaleCurrent   // {ID, QUESTION, CATEGORY, DIFFICULTY} (JAMAIS ANSWER)
RAFALE_QUESTION_TIME     int             // décompte timer question courant (ms)
RAFALE_TEAM_COUNTERS     map[string]int  // compteur cumulatif réponses correctes (jamais décrémenté sauf MAILLON)
RAFALE_TEAM_STREAK       map[string]int  // série bonnes réponses EN COURS (reset à 0 sur mauvaise, tous modes)
RAFALE_TEAM_ERRORS       map[string]int  // nombre cumulé mauvaises réponses/timeouts (jamais reset)
RAFALE_TEAM_BEST         map[string]int  // max historique de STREAK (tous modes, calculé auto)
RAFALE_CURRENT_TEAM      string          // équipe jouant (multi-mode)
RAFALE_PARTICIPATING_TEAMS []string      // liste équipes (ordre de rotation)
RAFALE_CURRENT_TEAM_COLOR []int          // RGB couleur équipe active
RAFALE_ASKED_COUNT       int             // nombre total de questions tirées
RAFALE_POOL_REMAINING    int             // questions encore disponibles
RAFALE_EXHAUSTED         bool            // true si pool vide pendant manche
```

**Note sur les compteurs** (v8.0.0, bugfix 2026-08-30) :
- `RAFALE_TEAM_STREAK` et `RAFALE_TEAM_ERRORS` sont **nouveaux** (panneau d'équipes enrichi)
- `RAFALE_TEAM_BEST` est **redéfini** : max(STREAK) au lieu de max(COUNTERS) en MAILLON uniquement — désormais alimenté dans **tous les modes**
- COUNTERS vs. STREAK : distinction permet affichage panneaux (séries dynamiques vs. cumulatif)

**Persistance** : tous ces champs sont **éphémères** (exclus de `PersistedGameState`). Seul `rafale_used.json` persiste.

### Actions WebSocket spécifiques RAFALE

**Client → Serveur** (allow-list fermée) :
- `RAFALE_VALIDATE` (admin+anim) : réponse jugée correcte
- `RAFALE_INVALIDATE` (admin+anim) : réponse jugée incorrecte
- `RAFALE_SET_TEAMS` (admin) : sélection équipes + ordre de rotation

**Serveur → Client** :
- `RAFALE_ANSWER` (admin+anim uniquement) : `{ID, ANSWER}` — réponse attendue, jamais via `GameState`
- `RAFALE_TICK` (tous) : `{QUESTION_TIME}` — décompte timer question (payload léger)
- `UPDATE_TIMER` (tous) : décompte timer manche (réutilise action existante, inchangée)

### Modes de jeu RAFALE

| Mode | Rotation | Compteur sur Mauvais |
|---|---|---|
| **SOLO** | Aucune | N/A (pas de rotation) |
| **CHACUN_SON_TOUR** | À chaque réponse (V ou I) | Gardé, équipe suivante |
| **TANT_QUE_JE_GAGNE** | Réponse I uniquement | Gardé, même équipe continue |
| **MAILLON_FAIBLE** | À chaque réponse | Remis à 0, meilleur mémorisé |

**Attribution de points** : aucun point réel pendant manche. Fin de manche → sous-phase `ROUND_END`, l'admin clique équipe → action `TEAM_POINTS` (valeur pré-remplie = compteur_retenu × barème_manche, ajustable).

### Épuisement du réservoir

Si la pool devient vide avant expiration du timer de manche :
- `RAFALE_EXHAUSTED = true`
- Sous-phase → `ROUND_END`
- Timer de manche arrêté, message explicite à l'animateur
- **Jamais de reproposition** d'une question déjà vue

### Pré-validations avant démarrage

Avant `START`, l'admin voit :
- **Nombre de questions disponibles** pour filtres catégories + difficulté actuels
- **Besoin estimé** = `ceil(durée_manche / temps_par_question)` (majorant)
- **Trois états d'alerte** :
  - 🔴 Bloquant : `disponibles == 0` → démarrage refusé
  - 🟠 Avertissement : `disponibles < besoin_estimé` → démarrage autorisé, risque fin anticipée
  - ✅ Neutre : `disponibles ≥ besoin_estimé` → OK

**Plafond dur** : `RAFALE_MAX_QUESTIONS` (défaut 100, maximum 100). Fin manche si atteint, même si timer tourne encore.

## Implémentation

### Backend (Go)
- Fichier: `server-go/internal/game/engine.go`
- Les phases sont définies comme constantes: `PhaseStopped`, `PhasePrepare`, `PhaseReady`, `PhaseStarted`, `PhasePaused`, `PhaseRevealed`
- Sous-phases RAFALE : `RafaleSubPhaseQuestion`, `RafaleSubPhaseRoundEnd` (constantes `internal/game/models.go`)

#### Verrou de phase sur `Engine.Start()` (#172)
La méthode `Engine.Start()` refuse toute phase autre que `READY` :
```go
if e.state.Phase != PhaseReady {
    // Log + return sans rien modifier
}
```
**Conséquence** : une partie démarrée est nécessairement conforme, et le reste (car `SetMemoryParticipatingTeams` et `SetMotionParticipatingTeams` n'acceptent que PREPARE/READY, interdites une fois `STARTED` atteint).

**`ForceReady()` (fonction de débogage, admin)** : saute l'attente des PONG mais **respecte toujours** la conformité des participants — voir arbitrage G du plan #172.

## Type de jeu ROUE — Roue de la Fortune (v12.0.0, #144, #145)

Contrat de référence : `contracts/roue.md`. Livré dans la v12.0.0 (moteur, actions, configuration, éditeur et écrans) ;
procédure de partie complète : `tests/procedures/roue/partie/`.

### Vue d'ensemble

Comme RAFALE, ROUE n'ajoute **aucune phase** à la machine principale (STOPPED / PREPARE / READY / COUNTDOWN /
STARTED / PAUSED / REVEALED). C'est un `QuestionType` (`ROUE`) dont le déroulement interne est porté par
`ROUE_SUBPHASE` pendant `STARTED`. Une question ROUE = une manche = une phrase à deviner.

- **Tour** : les 7 étapes jouées par l'équipe qui a la main, du lancer de la roue à « Tour suivant » / « Équipe suivante ».
- **Cagnotte de manche** : gain temporaire par équipe (`ROUE_TEAM_BANK`). Aucun score n'est modifié pendant la manche ;
  le crédit n'intervient qu'à la résolution (`ANSWER` → `SOLVED`, `ROUE_ANSWER`).
- **Le serveur tire la case** au moment où l'arrêt est demandé (buzz de l'équipe qui a la main, `ROUE_STOP`, ou durée
  maximale `SPIN_MAX_MS` comptée après la montée). Les écrans n'ont aucune horloge à synchroniser : ils animent à réception.
- **Montée** : `SPINNING` se déroule en deux temps, distingués par `ROUE_WHEEL.FULL_SPEED`. La montée dure
  `SPIN_UP_MS` (1 tour : `2 × SPIN_PERIOD_MS`, 5 s par défaut) ; pendant ce temps, personne ne peut arrêter la roue (`ROUE_STOP` refusé `NOT_FULL_SPEED`,
  appui ignoré). À la fin de la montée, `FULL_SPEED = true` : l'arrêt devient possible.

### Sous-phases (`ROUE_SUBPHASE`)

| Sous-phase | `ROUE_STEP` | Description |
|---|---|---|
| `""` | 0 | Hors tour (manche non démarrée ou `SOLVED`) |
| `TURN` | 1 | Roue prête, en attente du lancer (ou, si plus aucune consonne, des boutons de fin) |
| `SPINNING` | 2 | Roue qui tourne ; montée (`FULL_SPEED = false`, 1 tour) puis pleine vitesse (`FULL_SPEED = true`) ; arrêt au buzz, à `ROUE_STOP` ou après `SPIN_MAX_MS`, seulement en pleine vitesse |
| `STOPPING` | 3 | Case tirée (`STOP = {TO, DURATION_MS}`), freinage ; effet appliqué à la fin du freinage |
| `LETTER` | 4 | Attente d'une consonne (`ROUE_LETTER`) — l'équipe l'annonce à voix haute avant |
| `LIT` | 5 | Consonne présente : ses cases sont éclairées (`*`), retournement à l'admin / l'animateur |
| `REVEALING` | 5 | Retournement des cases, une toutes les `FLIP_INTERVAL_MS` (minuterie serveur) |
| `ANSWER` | 6 | Étape « Réponse » : `ROUE_ANSWER` (un bouton) ou directement un bouton de l'étape 7 |
| `TURN_END` | 7 | Fin du tour : gain ajouté à la cagnotte ; `ROUE_NEXT` avec `HAND` = `SAME` ou `NEXT` |
| `SOLVED` | 0 | Phrase résolue ou dévoilée (`ROUE_REVEAL`) ; fin de manche, action `STOP` existante |
| `VOWEL_LIT` | 1 | *(v12.1.0)* Voyelle achetée **avant de tourner** : ses cases sont éclairées, retournement à l'admin / l'animateur |
| `VOWEL_REVEALING` | 1 | *(v12.1.0)* Retournement de la voyelle achetée avant de tourner ; fin → `TURN` (même équipe) |

> **Numérotation de `ROUE_STEP`** : le contrat fixe les étapes 1 à 7 sans chiffrer `LETTER`, `LIT` et `SOLVED`. Le
> backend affecte `LETTER` = 4, `LIT` et `REVEALING` = 5, `SOLVED` = 0 (fonction `roueStepOf`,
> `internal/game/roue.go`). Ces valeurs sont les valeurs livrées.

### Achat de voyelles et case BONUS (v12.1.0, #147, #308)

Contrat : `contracts/roue.md` §15. Les réglages de voyelles sont par question ; sans réglage, la manche se joue comme
en v12.0, **sauf l'achat de voyelles, activé par défaut** (moment « avant de tourner »). Le nombre de marques BONUS suit le
réglage global `wheel.bonus_count` (0 par défaut) tant qu'une question ne le personnalise pas (§16).

**Achat avant de tourner** (`ROUE_VOWEL_TIMING` = `BEFORE` ou `BOTH`, étape 1) — la voyelle est payée, puis :

```
TURN ─ROUE_BUY_VOWEL (présente)─► VOWEL_LIT ─ROUE_FLIP─► VOWEL_REVEALING ─fin du retournement─► TURN (même équipe)
  └─ROUE_BUY_VOWEL (absente)─► TURN_END   (voyelle perdue, tour perdu)
```

- Au retour en `TURN`, `ROUE_TURN_VOWEL` vaut `true` : « Réponse validée » est ouverte à l'étape 1.
- Avec `ROUE_VOWELS_BEFORE` = `ONE`, une seule voyelle par tour (`VOWEL_LIMIT_REACHED` ensuite).
- Le lancer de roue (`ROUE_SPIN`) referme cette fenêtre : l'achat « avant » ne revient qu'au `TURN` suivant.

**Achat après l'arrêt** (`ROUE_VOWEL_TIMING` = `AFTER` ou `BOTH`) — la voyelle **remplace la consonne** de l'étape 4 :

```
LETTER ─ROUE_BUY_VOWEL (présente)─► LIT ─ROUE_FLIP─► REVEALING ─fin─► ANSWER (étape 6)
  └─ROUE_BUY_VOWEL (absente)─► TURN_END   (tour perdu)
ANSWER (ROUE_STOP_VOWEL) ─ROUE_BUY_VOWEL (présente, si ROUE_VOWELS_AFTER = MANY)─► LIT …
```

- `ROUE_STOP_VOWEL` vaut `true` après une voyelle présente achetée à l'arrêt ; aucune consonne n'est alors acceptée
  jusqu'au prochain lancer. L'étape 6 propose « Acheter une autre voyelle » en `MANY`.
- Une case BANQUEROUTE ou TOUR PERDU mène à `TURN_END` : aucun achat « après » sur ces cases. Une case à points marquée BONUS
  se joue comme une case à points (v12.2.0, voir ci-dessous).
- Avec `AFTER` ou `BOTH`, la roue peut être lancée sans consonne restante tant qu'un achat après l'arrêt reste possible.

**Gain et débit** : la cagnotte de manche est débitée du prix à l'achat, dans tous les cas. Le gain d'une voyelle présente
(`ROUE_VOWEL_GAIN`) est crédité à la cagnotte au retournement (`FLIP`), aux deux moments. Une voyelle absente fait perdre
le tour. Aucun score de partie n'est modifié avant la résolution.

**Case BONUS** (v12.2.0, #316 / #317 ; contrat `roue.md` §17) — un BONUS n'est plus une case de la roue : c'est une marque
(`SEGMENTS[].BONUS`) posée sur une case à points, qui garde sa valeur. Arrêt sur une case marquée : pas de nouveau tour,
l'équipe joue la case comme une case à points (`LETTER`, ou achat de voyelle après l'arrêt). Événement `BONUS`
`{ TEAM, VALUE }` à la place de `LAND_VALUE` ; aucun point pour le BONUS lui-même. Le cadeau est géré hors système par
l'animateur.

**Mode du BONUS** (`ROUE_BONUS_MODE`, copié au `START`) : `EPHEMERAL` (défaut) ou `PERMANENT`. En éphémère, à la première
action acceptée qui quitte `LETTER` (`ROUE_LETTER`, `ROUE_BUY_VOWEL`), le serveur passe la marque de la case à `false`
pour le reste de la manche ; la manche suivante tire une nouvelle roue. En permanent, la marque reste et chaque arrêt
rejoue le cas ci-dessus. Une action refusée ne consomme rien. Après l'arrêt sur une case marquée, l'équipe ne peut pas passer la main : `ROUE_PASS` est refusé `WRONG_SUBPHASE` (sous-phase `LETTER`). « Passer la main » n'est proposé qu'au `TURN` (étape 1) : côté écran, `canPass` (`roueState.js`) exige `TURN`.

**Événements `ROUE_LAST_EVENT` ajoutés** : `VOWEL_HIT` (achat présent, débit), `VOWEL_MISS` (achat absent, fin de tour),
`BONUS` (arrêt sur une case marquée BONUS, v12.2.0). `FLIP` est émis aussi pour une voyelle retournée.

### Les 7 étapes et le bandeau

| Étape | Nom affiché | Qui agit |
|---|---|---|
| 1 | Lancer la roue | Admin ou animateur : `ROUE_SPIN` |
| 2 | Arrêt de la roue | Buzz de l'équipe qui a la main (buzzer ou tablette), `ROUE_STOP` (« Forcer l'arrêt »), ou durée maximale |
| 3 | Affichage de la case | Serveur : case tirée, freinage |
| 3 bis | *(à voix haute)* | L'équipe annonce une consonne — aucun appareil, aucun changement d'état |
| 4 | Sélection de la consonne | Admin ou animateur : `ROUE_LETTER` |
| 5 | Affichage des cases | Admin ou animateur : `ROUE_FLIP` (« Retourner les cases ») — jamais automatique |
| 5 bis | *(à voix haute)* | L'équipe propose une réponse, ou n'en propose pas |
| 6 | Réponse | Admin ou animateur : `ROUE_ANSWER` (« Réponse validée », **un seul bouton** — la réponse est un bonus) |
| 7 | Fin du tour | Admin ou animateur : `ROUE_NEXT` avec `HAND` = `SAME` (« Tour suivant ») ou `NEXT` (« Équipe suivante ») |

```
START ─► 1 TURN ─ROUE_SPIN─► 2 SPINNING ─buzz / ROUE_STOP / durée max─► 3 STOPPING ─fin du freinage─┐
           ▲                                                                                         │
           │        case valeur ─► 4 LETTER ─ROUE_LETTER (présente)─► LIT ─ROUE_FLIP─► REVEALING ─► 6 ANSWER
           │        Banqueroute / Tour perdu ───────────────┐      (absente / déjà proposée)   │         │ juste
           └──────────── ROUE_NEXT ──────────────────── 7 TURN_END ◄───────────────────────────┴── fausse / aucune
                                                                                          SOLVED ◄─────┘
   toute sous-phase ─ROUE_REVEAL─► SOLVED (sans gagnant)          SOLVED ─STOP (action existante)─► STOPPED
```

### Boutons de fin de tour (étape 7)

L'admin ou l'animateur décide. Le serveur indique seulement le bouton **conseillé** (`ROUE_NEXT_DEFAULT`) :

| Mode | Lettre trouvée | Pas de lettre trouvée (absente, déjà proposée, Banqueroute, Tour perdu, plus de consonne) |
|---|---|---|
| `SOLO` | `SAME` (seul bouton) | `SAME` (seul bouton) |
| `CHACUN_SON_TOUR` | `NEXT` | `NEXT` |
| `TANT_QUE_JE_GAGNE` | `SAME` | `NEXT` |

« Équipe suivante » (`ROUE_NEXT_TEAM`) = équipe suivante dans la rotation (`rotateTeam`). En `SOLO`, `NEXT` est refusé.

### Règle « un événement par action »

`ROUE_LAST_EVENT` ne porte qu'un événement ; une action en émet au plus un (`SEQ` augmente de 1) :

- l'entrée en `TURN_END` provoquée par une **cause** (`LETTER_MISS`, `LETTER_REPEAT`, `BANKRUPT`, `LOSE_TURN`) ne
  émet **que l'événement de cause** : la fin de tour se lit dans `ROUE_SUBPHASE = TURN_END`, pas dans l'événement ;
- l'événement `TURN_END` n'est émis que par `ROUE_NEXT` reçu en `ANSWER`, ou en `TURN` sans consonne restante ;
- `ROUE_NEXT` reçu en `TURN_END` n'émet aucun événement.

Kinds : `SPIN | LAND_VALUE | BANKRUPT | LOSE_TURN | LETTER_HIT | LETTER_MISS | LETTER_REPEAT | FLIP | ANSWER_OK | TURN_END | PASS | REVEAL`, plus `VOWEL_HIT | VOWEL_MISS | BONUS` (v12.1.0).

### Transitions principales

| Depuis | Déclencheur | Effet |
|---|---|---|
| `START` | — | Plateau construit, cagnottes à 0, `ROUE_WHEEL` figé (copie de la configuration), main à la première équipe, `TURN` |
| `TURN` | `ROUE_SPIN` (si consonnes restantes, ou sans consonne quand un achat après l'arrêt est possible, v12.1.0) | `SPINNING`, `FULL_SPEED = false`, minuterie de montée `SPIN_UP_MS` armée (la durée maximale n'est pas encore armée) |
| `SPINNING` (montée) | Fin de `SPIN_UP_MS` | `FULL_SPEED = true`, minuterie `SPIN_MAX_MS` armée à cet instant |
| `SPINNING` (montée) | `ROUE_STOP` (admin ou animateur) | Refusé `NOT_FULL_SPEED`, état et minuterie de montée inchangés |
| `SPINNING` (montée) | Appui `BUTTON` (joueur, buzzer, tablette) | Ignoré en silence |
| `SPINNING` (pleine vitesse) | Buzz de l'équipe qui a la main, `ROUE_STOP`, fin de `SPIN_MAX_MS` | Tirage uniforme d'une case, `STOPPING`, `FULL_SPEED = false` |
| `STOPPING` | Fin de `DURATION_MS` | Application de la case : valeur → `LETTER` ; Banqueroute → cagnotte à 0, `TURN_END` ; Tour perdu → `TURN_END` ; case à points marquée BONUS → `LETTER` (événement `BONUS`, v12.2.0 : plus de nouveau tour) |
| `LETTER` | `ROUE_LETTER` | Présente → `LIT` ; absente ou déjà proposée → `TURN_END` ; voyelle ou non-lettre → refus, reste en `LETTER` |
| `LIT` | `ROUE_FLIP` | `REVEALING` ; événement `FLIP` avec `COUNT` |
| `REVEALING` | Fin de `COUNT × FLIP_INTERVAL_MS` | `ANSWER` |
| `TURN` | `ROUE_BUY_VOWEL` (moment `BEFORE` / `BOTH`, présente) | Débit du prix, `VOWEL_LIT` ; événement `VOWEL_HIT` (v12.1.0) |
| `TURN` | `ROUE_BUY_VOWEL` (absente) | Débit, `TURN_END`, événement `VOWEL_MISS` (v12.1.0) |
| `VOWEL_LIT` | `ROUE_FLIP` | `VOWEL_REVEALING` ; crédit du gain, événement `FLIP` (v12.1.0) |
| `VOWEL_REVEALING` | Fin de `COUNT × FLIP_INTERVAL_MS` | `TURN` (même équipe), `ROUE_TURN_VOWEL` = `true`, aucun événement (v12.1.0) |
| `LETTER` | `ROUE_BUY_VOWEL` (moment `AFTER` / `BOTH`, présente) | Débit, `ROUE_STOP_VOWEL` = `true`, `LIT` (v12.1.0) |
| `LETTER` | `ROUE_BUY_VOWEL` (absente) | Débit, `TURN_END`, `VOWEL_MISS` (v12.1.0) |
| `ANSWER` | `ROUE_BUY_VOWEL` (si `ROUE_STOP_VOWEL` et moment `AFTER` / `BOTH`, `ROUE_VOWELS_AFTER` = `MANY`, présente) | Débit, `ROUE_STOP_VOWEL` = `true`, `LIT` (v12.1.0) ; avec `ROUE_VOWELS_AFTER` = `ONE` : refus `VOWEL_LIMIT_REACHED` |
| `ANSWER` | `ROUE_ANSWER` | Réponse validée : gain ajouté à la cagnotte, `SOLVED`, crédit ; aussi depuis `TURN` quand `ROUE_TURN_VOWEL` (v12.1.0) |
| `ANSWER` / `TURN` sans consonne | `ROUE_NEXT {HAND}` | Gain ajouté, `TURN_END` (ou `TURN`), main selon `HAND` |
| `TURN` | `ROUE_PASS` (hors `SOLO`) | Rotation immédiate, cagnotte conservée |
| toute sous-phase sauf `SOLVED` | `ROUE_REVEAL` | `SOLVED` sans gagnant, aucun crédit |
| `SOLVED` | `STOP` existant | Fin de manche, nettoyage (`stopUnsafe`) |

Appuis ignorés sans effet ni diffusion : buzzer d'une autre équipe, appui hors `SPINNING`, second appui pendant
`STOPPING`. En mode `ROUE`, un appui ne pose pas le statut `PAUSE` d'un buzzer.

### Minuteries, pause et annulation

- Quatre minuteries serveur : montée (`SPIN_UP_MS`), durée maximale de rotation (`SPIN_MAX_MS`, armée seulement à la fin
  de la montée, donc arrêt automatique à `SPIN_UP_MS + SPIN_MAX_MS` après le lancer), freinage (`STOP.DURATION_MS`),
  retournement (`COUNT × FLIP_INTERVAL_MS`). Chacune porte une génération ; une minuterie périmée ne fait rien.
- `PAUSE` suspend la minuterie en cours (montée, durée maximale, freinage ou retournement ; une seule est armée à la fois
  par manche). Une montée suspendue reprend pour sa durée restante, `FULL_SPEED` reste `false` ;
  `CONTINUE` les reprend. Toute action `ROUE_*` est refusée en phase `PAUSED`.
- Toutes les minuteries sont annulées à l'arrêt de manche, à `ROUE_REVEAL` et à `NEW_GAME`.
- Entracte : les actions `ROUE_*` sont refusées (comportement par défaut de la liste blanche d'entracte).

### Champs GameState ROUE

Tous présents, **sans `omitempty`**, jamais `null` pour les maps et tableaux, **jamais persistés** (remis à vide dans
`Ready`, `stopUnsafe` et `InitGameWith`). Diffusés à admin, animateur, TV et tablettes ; jamais aux buzzers.
Liste complète et types : `docs/DATA_MODELS.md` § « Modèles v12.0.0 — Roue de la Fortune » et § « Modèles v12.1.0 ».

```go
ROUE_SUBPHASE            string         // "" | TURN | SPINNING | STOPPING | LETTER | LIT | REVEALING | ANSWER | TURN_END | SOLVED | VOWEL_LIT | VOWEL_REVEALING (v12.1.0)
ROUE_STEP                int            // 1..7 (0 hors tour)
ROUE_TEAMS               []string       // ordre de rotation
ROUE_CURRENT_TEAM        string         // équipe qui a la main
ROUE_NEXT_TEAM           string         // ANSWER / TURN_END seulement
ROUE_NEXT_DEFAULT        string         // SAME | NEXT (bouton conseillé), ANSWER / TURN_END seulement
ROUE_TEAM_BANK           map[string]int // cagnotte de manche
ROUE_TURN_GAIN           int            // gain du tour, pas encore ajouté à la cagnotte
ROUE_BOARD               RoueBoard      // { COLS: 14, ROWS: [...] } — "_" caché, "*" caché éclairé (sous-phases LIT et VOWEL_LIT)
ROUE_LETTERS             []RoueLetter   // lettres proposées : consonnes, et voyelles depuis v12.1.0 (LETTER, TEAM, HIT)
ROUE_CONSONANTS_LEFT     bool
ROUE_WHEEL               RoueWheel      // LAYOUT, durées, SPIN_UP_MS, FULL_SPEED, SEGMENTS, CURRENT, STOP
ROUE_LAST_EVENT          RoueEvent      // SEQ, KIND, TEAM, LETTER, COUNT, VALUE, GAIN
ROUE_WINNER              string
ROUE_AWARDS              map[string]int
// v12.1.0 (#147) — voir DATA_MODELS.md
ROUE_BUY_VOWELS         bool
ROUE_VOWEL_TIMING       string
ROUE_VOWELS_BEFORE      string
ROUE_VOWELS_AFTER       string
ROUE_VOWEL_PRICE        int
ROUE_VOWEL_GAIN         string
ROUE_VOWELS_LEFT        bool
ROUE_TURN_VOWEL         bool
ROUE_STOP_VOWEL         bool
```

### Actions WebSocket ROUE

Détail (payloads, émetteurs, codes d'erreur) : `docs/WEBSOCKET_PROTOCOL.md` § « ROUE ». Résumé : `ROUE_SET_TEAMS`,
`ROUE_SPIN`, `ROUE_STOP`, `ROUE_LETTER`, `ROUE_BUY_VOWEL` (v12.1.0), `ROUE_FLIP`, `ROUE_ANSWER`, `ROUE_NEXT`, `ROUE_PASS`, `ROUE_REVEAL`
(client → serveur) ; `ROUE_ERROR` (serveur → émetteur seul). L'arrêt par les joueurs passe par l'action `BUTTON`
existante : aucun changement de protocole BuzzClick.

### Implémentation (Go)

- `internal/game/roue.go` : sous-phases, minuteries, transitions, crédit (sans logique dans `engine.go`).
- `internal/game/roue_board.go` : repli des accents, mise en lignes, validation de la phrase.
- `internal/game/roue_vowels.go` : achat de voyelles, réglages et débit (v12.1.0, contrat §15.1).
- `internal/game/roue_bonus.go` : arrêt sur une case marquée BONUS et consommation de la marque en éphémère (v12.2.0, contrat §17).
- `internal/game/roue_wheel.go` : construction de la roue (§10.1 du contrat), correction du pas.
- `cmd/server/roue.go` : `handleRoueAction`, rappels LED, ambiance et sons (hors `main.go`).

## Type de jeu PICTO — manche en préparation et dessin (v13.0.0, #192, #193)

Référence : `contracts/picto.md` §5, §6.1 à §6.3, §8, §9. Le type réutilise les phases existantes ; il n'en ajoute aucune.

### Préparation — `PREPARE` / `READY`

- Choisir l'équipe (`PICTO_SET_TEAM`) puis le dessinateur, par choix direct ou tirage (`PICTO_SET_DRAWER`, `PICTO_DRAW_DRAWER`),
  depuis l'admin ou l'animateur. Le dessinateur doit être un VJoueur connecté de l'équipe.
- `PREPARE → READY` exige une équipe, une durée de 30 à 300 s et au moins un mot. Le dessinateur n'est **pas** exigé à ce stade.
- `START` est **refusé** sans dessinateur connecté (`PICTO_ERROR NO_DRAWER`) : la phase ne change pas.
- Le mot n'est remis à personne pendant la préparation.

### Lancement — `COUNTDOWN` → `STARTED`

Au passage en `STARTED`, sous le verrou du moteur :
1. `PICTO_CANVAS_EPOCH` +1, et le journal de feuille est vidé.
2. Tirage libre du mot parmi les mots de la question (aucune mémoire entre manches). Sans mot (question modifiée à la main entre `READY` et `START`) : la manche reçoit l'issue `NO_WORD` et s'arrête aussitôt (`STOPPED`), sans mot envoyé.
3. `PICTO_WORD` est envoyé au seul dessinateur et à l'admin / animateur. Le mot n'entre pas dans `GameState`.

### Dessin — `STARTED`

- Seul le VJoueur dessinateur émet `PICTO_STROKES`. Le serveur vérifie l'émetteur, l'époque et la forme, puis ajoute la
  trame au journal et la relaie à la TV, à l'admin et à l'animateur. **Aucun `UPDATE` n'est émis pour un trait** et le moteur
  ne voit que l'époque.
- Les appuis `BUTTON` sont ignorés pendant la manche (buzzers et tablettes).
- En `PAUSED`, la feuille est verrouillée : `PICTO_STROKES` est refusé.

### Fin de manche — issues `PICTO_OUTCOME`

| Issue | Déclencheur | Transition | Crédit proposé |
|---|---|---|---|
| `FOUND` | `PICTO_FOUND` (admin, anim) en `STARTED` ou `PAUSED`, ou en `STOPPED` après `TIMEOUT` (réponse sur le gong) | arrêt puis révélation dans **la même action** : `REVEALED` | ligne de crédit à l'équipe, pré-remplie aux points de la question |
| `TIMEOUT` | fin du chronomètre global | `STOPPED`, mot **pas encore affiché** | « 0 pt » seulement, sauf si « Trouvé » suit |
| `STOPPED` | arrêt de la manche par `STOP` | `STOPPED`, puis révélation | « 0 pt » seulement |
| `NO_WORD` | aucun mot au `START` | `STOPPED` immédiat, puis révélation sans mot | aucun |

- Une issue posée n'est jamais remplacée, sauf `TIMEOUT` → `FOUND` (la réponse arrive sur le gong).
- `PICTO_FOUND` est refusé (`WRONG_PHASE`) hors de ces cas. Deux « Trouvé » simultanés (admin et anim) ne créent qu'une seule issue.

### Révélation — `REVEALED`

- `PICTO_REVEALED_WORD` et `PICTO_REVEALED_CATEGORY` sont posés en `REVEALED`, quelle que soit l'issue. C'est le **seul**
  moment où le mot entre dans `GameState`.
- La feuille reste affichée jusqu'au changement de question. Le dessinateur garde sa feuille, verrouillée.
- La TV et les tablettes affichent le **mot seul**. Le crédit se voit par l'animation de points commune, sans « Trouvé par »
  propre à Picto.

### Relance de la question

- L'admin sélectionne de nouveau la question : retour en `PREPARE`. L'équipe et le dessinateur sont conservés (changeables),
  l'issue, le mot révélé et le journal sont vidés.
- Au `START` suivant, un nouveau tirage libre a lieu et la feuille repart vierge (nouvelle époque). La tablette du
  dessinateur revient à l'écran de préparation, puis reçoit le mot au `START`.

### LED de l'équipe qui dessine

- Pendant la préparation et la manche, les buzzers de l'équipe qui dessine sont allumés en fixe à leur couleur ; les autres
  équipes sont en veille (atténuées). En pause, tous sont atténués. Hors manche PICTO, la couleur habituelle est utilisée.
- Un appui sur un buzzer est ignoré pendant la manche, quelle que soit la LED.

### Champs `GameState` PICTO (tous présents, aucun `omitempty`, jamais persistés)

Liste complète et règles de remise à vide : `docs/DATA_MODELS.md`, section « GameState PICTO_* ».

## Type de jeu RAFALE_PICTO — Rafale Picto (v13.1.0, #318)

Référence : `contracts/picto.md` §17. Le type ajoute **aucune phase** : la manche vit dans `STARTED` (↔ `PAUSED`).
Les mots se succèdent à l'intérieur de `STARTED`, avec une nouvelle époque de feuille à chaque mot.

### Déroulé en `STARTED`

| Déclencheur | Émetteurs | Effet |
|---|---|---|
| `PICTO_FOUND {EPOCH}` | admin, anim | `PICTO_FOUND_COUNT` +1, mot ajouté à `PICTO_FOUND_WORDS`, puis **mot suivant** |
| `PICTO_PASS {EPOCH}` | admin, anim (le dessinateur annonce la passe à voix haute) | refusée (`PASS_LIMIT_REACHED`) si plus de passe. Sinon `PICTO_PASS_COUNT` +1, `PICTO_PASSES_LEFT` −1 (sauf −1 = illimité), le mot entre dans la file des passés, puis **mot suivant** |
| Fin du chronomètre | serveur | `PICTO_OUTCOME = TIMEOUT`, `STOPPED` |

**Mot suivant** (dans la même action, sous verrou) : époque +1 et journal vidé, tirage d'un mot jamais montré dans la
manche, `PICTO_WORD` au dessinateur, à l'admin et à l'anim, puis `UPDATE`.

### Tirage et fin de pool

1. Pas de mot frais :
   - `RAFALE_PICTO_POOL_END = LOOP` et file des passés non vide → le plus ancien mot passé revient (FIFO). Un mot trouvé ne revient jamais ;
   - sinon → `PICTO_OUTCOME = POOL_END`, `STOPPED` ; la révélation est un geste de l'admin ou de l'anim (« Révéler »).
2. Aucun mot au tout premier tirage : `NO_WORD`, comme en Picto.

### Issues et révélation

| Issue | Déclencheur | Suite |
|---|---|---|
| `TIMEOUT` | chronomètre | `STOPPED`. Un « Trouvé » sur le gong compte le mot et révèle dans la même action (issue reste `TIMEOUT`) |
| `STOPPED` | `STOP` | `STOPPED`, puis révélation |
| `POOL_END` | plus de mot | `STOPPED`, puis révélation |
| `NO_WORD` | aucun mot au départ | inchangé |

- En `REVEALED` : `PICTO_REVEALED_WORD` = le mot en cours non trouvé (`""` après `POOL_END`). Les mots passés ne sont jamais publiés.
- **Crédit manuel** pré-rempli à `PICTO_ROUND_POINTS` (plancher 0), quelle que soit l'issue, équipe présélectionnée.
- **Relance** : compteurs, file et mots trouvés remis à zéro ; avec le pool, les mots déjà tirés restent « utilisés ».

## Chronomètre de Réponse Configurable (v11.1.0, #219)

### Vue d'ensemble

À partir de v11.1, le chronomètre de réponse (durée des phases `STARTED` / `PAUSED` sur une question) peut être configurable par question pour les types **SPEEDY, QCM, ARDOISE** : chaque question choisit si le son attaché démarre **simultanément** avec le chronomètre ou si le chronomètre démarre **à la fin du son**.

### Deux branches : Simultané vs Différé

#### Mode Simultané (défaut : `SOUND_TIMER_DELAYED = false`)

**Flux** :
1. Transition `→ STARTED` (admin clique START)
2. Son (s'il existe) et chronomètre démarrent **ensemble**
3. Le chronomètre ne s'arrête jamais avant sa durée normale, même si le son termine plus tôt
4. Résultat : une question de 30s reste jouable 30s même si le son ne dure que 5s

**Cas d'usage** : Question avec musique de fond, son court (cloche/gong) pour signaler l'arrêt, indicee audio QCM.

#### Mode Différé (`SOUND_TIMER_DELAYED = true`)

**Flux** :
1. Transition `→ STARTED` (admin clique START)
2. Son démarre (s'il existe)
3. Chronomètre reste **figé au temps plein** (affiché comme "⏳ Le chrono démarre à la fin du son" en mode différé)
4. À la fin naturelle du son **OU** arrêt manuel de l'animateur (action `QUESTION_SOUND {COMMAND: STOP}`), le chronomètre démarre
5. Résultat : une question SPEEDY de 30s avec son de 10s se joue effectivement en 10s + 30s = 40s total

**Comportements critiques** :
- **PAUSE du jeu** : le son se met en pause ; chronomètre reste figé jusqu'à CONTINUE
- **CONTINUE du jeu** : le son reprend sans coupure, chronomètre reprend son décompte depuis où il avait figé
- **Aucune lecture démarrée ne fige jamais le chronomètre** (Rule CA12 — Non-blocage) :
  - Son désactivé globalement : chronomètre démarre **immédiatement**
  - Enceinte indisponible : chronomètre démarre **immédiatement**
  - Fichier son illisible : chronomètre démarre **immédiatement**
  - Lecteur matériel ne support pas le format : chronomètre démarre **immédiatement**

**Règle normative** : Une question en mode différé ne doit **jamais** rester gelée ; la dégradation (absence de son) est préférée au blocage.

### Champs GameState (v11.1.0)

```go
QUESTION_SOUND_STATE  string  // "IDLE" | "PLAYING" | "PAUSED" (état de la lecture du son)
ANSWER_TIMER_WAITING  bool    // true si chronomètre est figé en attente de fin du son (mode différé uniquement)
```

**Sérialisation** : **Jamais `omitempty`** — toujours présents dans GameState (évite pertes d'état côté frontend).
- `QUESTION_SOUND_STATE` = "IDLE" par défaut (no sound attached, or sound finished)
- `ANSWER_TIMER_WAITING` = false par défaut (timer running or no sound)

### Champ GameState — propriétaire du son (v11.6.0, #235)

```go
QUESTION_SOUND_OWNER  string  // "" | "HOST" | "CARD:<cardID>" | "ENTRACTE" (propriétaire du média sonore courant)
```

- `HOST` = son de la question (tous types, hôte MEMOTION compris) ; `CARD:<cardID>` = son de la carte MEMOTION retournée ; `ENTRACTE` = son d'entracte.
- **Sérialisation** : **Jamais `omitempty`** — toujours présent dans GameState. Par défaut `""` (IDLE).
- Éphémère comme `QUESTION_SOUND_STATE` : la valeur suit le média courant, elle est remise à `""` à l'arrêt ou à la fin du média. Le champ est posé par l'adaptateur `cmd/server/question_sound.go` via `SetQuestionSoundOwner` (`internal/game/engine.go`), selon `contracts/game-state.md`.

### Champ GameState — réglages d'ambiance effectifs (v11.6.0, #290)

```go
AMBIANCE_EFFECTIVE  { SETTINGS, SOURCES, ROUND_ID }   // réglages résolus : global ← manche ← geste direct
```

- `SETTINGS` : réglages effectifs (forme complète) ; `SOURCES` : `"global"`, `"round"` ou `"direct"` pour chaque champ ; `ROUND_ID` : manche effective (`""` hors manche).
- **Sérialisation** : toujours présent, jamais `omitempty`. Non persisté (dérivé).
- Recalculé et diffusé à chaque changement de résolution : changement de manche à la mise en prêt d'une question, `NEW_GAME`, `RESTORE`, `ROUNDS_UPDATE`, gestes directs (`POST /config.json` sound/lighting, `POST /api/lighting/mode`).

### Actions WebSocket pour Son (v11.1.0)

**Client (Admin + Animateur) → Serveur** (allow-list `admin`, `anim`) :

```json
{
  "ACTION": "QUESTION_SOUND",
  "MSG": {
    "COMMAND": "PLAY" | "PAUSE" | "RESUME" | "STOP"
  }
}
```

| Commande | Description | Appliqué sur | Résultat |
|----------|-------------|---|---|
| `PLAY` | Rejouer depuis le début | Son actuellement IDLE, PLAYING ou PAUSED | Arrête lecture courante, redémarre depuis 0 |
| `PAUSE` | Mettre en pause | Son PLAYING uniquement | Son figé, chronomètre différé reste aussi figé |
| `RESUME` | Reprendre | Son PAUSED uniquement | Reprend lecture sans coupure, chronomètre reprend |
| `STOP` | Arrêter définitivement | Son PLAYING ou PAUSED | Arrêt complet, libère chronomètre si différé |

**Serveur → Client** (broadcast à tous) :
- `UPDATE` : `QUESTION_SOUND_STATE` + `ANSWER_TIMER_WAITING` diffusés à chaque changement d'état du son ou du chronomètre

### Couplage aux Transitions de Phase

| Transition | Comportement Son | Comportement Chronomètre Différé |
|---|---|---|
| `→ STARTED` | Démarre immédiatement si son existe et mode simultané ; figé si mode différé | Si mode simultané : démarre ; si mode différé : reste figé |
| `→ PAUSED` | Mis en pause | Reste figé (ne change pas d'état) |
| `→ CONTINUED` (depuis PAUSED) | Reprend sans coupure | Reprend depuis où il avait figé |
| `→ STOPPED` ou timer=0 | Arrêt propre | N/A (manche terminée) |
| `REVEAL` | Arrêt immédiat | N/A (manche terminée) |
| `→ READY` (nouvelle question) | Réinitialisation : `QUESTION_SOUND_STATE="IDLE"` | Réinitialisation : `ANSWER_TIMER_WAITING=false` |

### Affichage Frontend — Mention CA15

Sur les trois surfaces (`/admin`, `/anim`, `/tv`), si `ANSWER_TIMER_WAITING = true` :
- **TV (`PlayerDisplay.jsx`)** : mention "⏳ Le chrono démarre à la fin du son" en `position: absolute` dans la zone timer (hauteur fixe, aucun impact sur flux, contrainte TV STATIQUE)
- **Admin (`GamePage.jsx`)** : même mention en ligne normale (pas de contrainte de hauteur)
- **Animateur (`AnimPage.jsx`)** : même mention en ligne normale (pas de contrainte de hauteur)

### Cycle de vie son par étape moteur

```go
// À la transition STARTED, si son attaché :
maybeStartDeferredTimerUnsafe()  // Lance le chronomètre selon SOUND_TIMER_DELAYED
if !q.SoundTimerDelayed {
    e.startTimer()  // Mode simultané : chronomètre démarre immédiatement
} else {
    // Mode différé : chronomètre attend. Libération par :
    // 1. Fin naturelle du son (callback MediaPlayer.onNaturalEnd)
    // 2. Action QUESTION_SOUND {STOP} manuelle de l'animateur
    // 3. Dégradation (son désactivé, enceinte indisponible, fichier illisible)
}

// À la transition CONTINUE (depuis PAUSED) :
maybeResumeDeferredTimer()  // Si différé et était figé, reprend depuis la pause

// À toute transition STOP/REVEAL/READY :
releaseDeferredTimer()  // Libère si chronomètre était figé
```

## Gate Média : Lancement Bloqué (T0) — v11.1 Addendum (#219/#236/#237)

### Frontière T0/T1

La machine à états applique **deux garde-fous distincts** contre les problèmes audio :

- **T0 (avant lancement)** : **Gate de conformité à PREPARE→READY** — validation préalable, blocage du lancement si la question porte un média indisponible. Critique : empêche de démarrer une question sans audio en mode différé (chronomètre figé pour toujours).
- **T1 (pendant la lecture)** : **Dégradation à STARTED** — aucun blocage ; tentative de lecture, filet de dernier recours si le fichier est cassé. La question démarre quand même en mode différé, le chronomètre se libère immédiatement.

### Trois motifs de blocage

Lors de la transition `PREPARE → READY`, une branche supplémentaire de `participantsConform()` évalue la disponibilité du média. Trois motifs de refus possibles :

| Motif | Code | Condition | Utilisateur voit | Remède |
|-------|------|-----------|-------------------|--------|
| **Média désactivé globalement** | `DISABLED` | Son global OFF (switch `/admin/ambiance`) | "Le son est désactivé" | Activer le son → transition réussit |
| **Enceinte indisponible** | `OUTPUT` | Appareil audio non initialisé au démarrage du serveur | "L'enceinte n'est pas disponible" | Brancher/redémarrer enceinte, redémarrer serveur |
| **Fichier son cassé** | `FILE` | Fichier illisible (corrompu, déplacé, droits insuffisants, format non supporté) | "Le fichier son est indisponible" | Réuploader le fichier, redémarrer serveur |

**Seulement si** la question porte un son attaché (champ `Question.SOUND` non vide). Une question sans son passe la gate automatiquement.

### Champs GameState additionnels (v11.1 addendum)

```go
QUESTION_SOUND_UNAVAILABLE  string  // "" | "DISABLED" | "OUTPUT" | "FILE"
SOUND_GATE_BYPASSED         bool    // true = admin a débloqué via Ctrl+clic
```

**Sérialisation** : **Jamais `omitempty`** — toujours présents dans GameState.
- `QUESTION_SOUND_UNAVAILABLE` = `""` par défaut (media disponible ou absent)
- `SOUND_GATE_BYPASSED` = `false` par défaut (pas de bypass activé)

### Cycle de vie du motif d'indisponibilité

1. **À chaque PONG reçu en PREPARE** (`handlePong`) : `refreshQuestionSoundAvailability()` réévalue le motif — peut passer de `DISABLED` à `""` si l'audio est réactivé entre deux PONGs.
2. **Transition PREPARE→READY échouée** : si motif non vide, `participantsConform()` retourne `false` + motif (ex: `DISABLED`). Le frontend reçoit le motif et l'affiche.
3. **Transition PREPARE→READY réussie** : motif remis à `""`, `SOUND_GATE_BYPASSED` remis à `false`.
4. **À la transition STOP ou arrivée en REVEALED** : motif remis à `""`.

### Contournement administrateur — Ctrl+Clic

Un **administrateur uniquement** peut déverrouiller manuellement une question bloquée par la gate son via `FORCE_READY` (action WebSocket existante, comportement étendu) :

**Geste** : Maintenir **Ctrl + clic sur la question** (dans `/admin/GamePage.jsx`).

**Résultat** :
- Flag `SOUND_GATE_BYPASSED` posé à `true`
- Branche son de `participantsConform()` contournée (seule cette branche, les autres gardes — participants conformes, MEMORY SOLO — restent actives)
- Transition `PREPARE → READY` réussit malgré `QUESTION_SOUND_UNAVAILABLE ≠ ""`
- À la transition `READY → STARTED` ou `→ STOPPED` ou `→ REVEALED`, le flag est remis à `false`

**Restrictions explicites** :
- Geste **jamais disponible sur `/anim`** (interface animateur, allow-list ne permet pas `FORCE_READY`)
- Geste **ne contourne jamais les critères participants** (ex: MEMORY SOLO sans équipe reste bloquée, même avec Ctrl+clic sur la question)

### Frontend Admin (React)
- Fichier: `server-go/web/src/pages/GamePage.jsx`
- Les états des boutons sont calculés en fonction de `gameState.phase`

### Frontend Joueur (React)
- Fichier: `server-go/web/src/pages/PlayerDisplay.jsx`
- L'affichage est conditionné par `gameState.phase`

### Frontend Animateur (React) — v6.2.x
- Fichier: `server-go/web/src/pages/AnimPage.jsx` (page `/anim`), zone conduite `AnimConductPanel.jsx`
- Conduite en direct des transitions de phase depuis une tablette (LANCER/PAUSE/CONTINUER/STOP/RÉPONSE), au même titre que `/admin` — voir `docs/REACT_INTERFACE.md` §"Layout AnimPage"
- **Depuis #159 (v6.2.0.27), l'animateur peut également agir directement sur l'état de jeu en mode MEMORY** : la grille (`AnimMemoryGrid.jsx`) permet de retourner les cartes du doigt sur sa tablette, action `FLIP_MEMORY_CARD` (auparavant réservée à `tv`/`vplayer`). C'est le premier mode où l'interface animateur modifie l'état de jeu (paires trouvées, erreurs, tour de l'équipe active) au-delà de la conduite de phase et du crédit de points — voir `docs/WEBSOCKET_PROTOCOL.md` §"Liste blanche entrante" pour le détail de cet élargissement de capacité. Le choix des équipes participantes (`MEMORY_SET_TEAMS`) reste réservé à `/admin`.

## États du Chronomètre (Timer)

Le chronomètre affiche différents états visuels :

| État | Affichage | Animation | Couleur |
|------|-----------|-----------|---------|
| **Normal** | `MM:SS` | Barre de progression verte | Vert |
| **Urgent** (≤10s) | `MM:SS` | Barre orange, shine rapide | Orange |
| **Critique** (≤5s) | `MM:SS` | Pulsation, ombre rouge | Rouge |
| **Pause** | `MM:SS` | Clignotement opacité | Bleu |

### Barre de progression

- **>50%** : Vert (`--success`)
- **25-50%** : Orange (`--warning`)
- **<25%** : Rouge (`--error`)

## ENTRACTE — État Transverse (v6.5.2, #119)

### Concept

`ENTRACTE` est un **booléen transverse** de `GameState`, indépendant du cycle de question. 
Il représente une **pause globale** de la partie (déjeuner, changement de salle, annonce) :

- Quand actif (`ENTRACTE = true`) :
  - Les **quatre surfaces** (TV, VJoueur, admin, animateur) affichent un **panneau 
    estompé** au-dessus du contenu existant.
  - Aucune action de jeu (`START`, `READY`, `REVEAL`, etc.) n'est acceptée.
  - Seules les actions de maintenance sont autorisées (`ENTRACTE_SET`, `HELLO`, etc.).
  - **LEDs des buzzers éteintes**.

- Quand inactif (`ENTRACTE = false`) :
  - Comportement normal — le cycle de question reprend.
  - LEDs restaurées à l'état correspondant à la phase courante.

### Phases autorisées pour l'entrée en entracte

| Phase | Autorisée | Motif |
|---|---|---|
| `STOPPED` | ✅ Oui | Aucune question en cours |
| `PREPARE` | ✅ Oui | Aucune question en cours |
| `READY` | ✅ Oui | Aucune question en cours |
| `NEW_GAME` | ✅ Oui | Transition avant question, pas de manche active |
| `REVEALED` | ✅ Oui | Question finie, scoring en cours — moment naturel pour annoncer une pause |
| `COUNTDOWN` | ❌ Non | Compte à rebours avant lancement — question imminente |
| `STARTED` | ❌ Non | Manche en cours — ne jamais couper une manche active |
| `PAUSED` | ❌ Non | Manche temporairement arrêtée — toujours en cours |
| `ENROLL` | ❌ Non | Écran d'inscription — QR code visible, le masquer serait contre-productif |

### Sortie de l'entracte

La **sortie est autorisée depuis n'importe quelle phase** — on ne doit jamais rester 
coincé en entracte.

### Configuration gelée à l'activation

À l'entrée en entracte, la configuration courante est **sauvegardée et gelée** dans 
`ENTRACTE_CONFIG_SAVED` — la configuration du panneau ne change plus pendant toute la 
durée de l'entracte. Les modifications apportées pendant une pause active (titre, 
animation, etc.) prennent effet au **prochain cycle d'entracte**, pas immédiatement.

Configuration persistée dans `game_state.json` (cycle de vie `QUIZ_*`), partie intégrante 
de la partie en cours — pas une section globale de réglages.

## Historique

| Version | Date | Changements |
|---------|------|-------------|
| 2.9.1 | 2026-01 | Fix deadlock callbacks, cohérence noms phases frontend/backend |
| 2.9.0 | 2026-01 | Ajout transitions PREPARE→PREPARE et READY→PREPARE pour changer de question |
| 2.8.0 | 2026-01 | Refonte complète de la machine à états |

---

## Phase NEW_GAME (v4.0.1 / v4.0.4)

**Phase NEW_GAME** : état transitoire déclenché par l'entrée « 🚀 Lancer la partie » du menu Préparation (admin, #253 ; v11.2 : depuis toutes les phases, voir ci-dessous).
- Reset selon les options (v11.2, #243). Sans option (clients antérieurs) : scores teams + joueurs à 0, historique vide, tous statuts questions → AVAILABLE, question sélectionnée → nil
- Transition : `NEW_GAME → PREPARE` automatique à la sélection de la première question
- TV (`/tv`) : affiche l'écran "NOUVELLE PARTIE À VENIR" avec métadonnées du quiz

### Options de purge au lancement (v11.2, #243)

| Option | Effet |
|--------|-------|
| `PURGE_SCORES` | Scores des équipes et des joueurs à 0, historique des points effacé |
| `RESET_QUESTIONS` | Toutes les questions « à jouer », réservoir RAFALE à zéro |
| `PURGE_PLAYERS` | Joueurs des tablettes supprimés (exige `PURGE_SCORES`, sinon `NEW_GAME_REFUSED`) |
| `PURGE_TEAMS` | Équipes supprimées (même chemin que #249), joueurs conservés sans équipe |

- **Toujours**, quelles que soient les options : tous les minuteurs sont arrêtés, le son de question est arrêté,
  la question en cours s'arrête, `TEAMS_LOCKED` revient à `false`. La phase passe à `NEW_GAME` sans repasser
  par `STOPPED`.
- Ordre d'application côté serveur, sous un seul verrou : minuteurs → `PURGE_TEAMS` → `PURGE_PLAYERS` →
  `PURGE_SCORES` → `RESET_QUESTIONS` → remise à zéro des états de jeu.
- **Statut de la question interrompue** (sans `RESET_QUESTIONS`) : `PREPARE`, `READY`, `COUNTDOWN` → `AVAILABLE` ;
  `STARTED`, `PAUSED` → `STOPPED` (jouée, interrompue) ; `STOPPED`, `REVEALED` → inchangé.
- **Son de question** : arrêté après la remise à zéro. Un tick de chrono en vol est ignoré après le `NEW_GAME`.
- **LED et ambiance** : à chaque `NEW_GAME` appliqué, quelles que soient les options.
- **Joueurs purgés** : leurs connexions sont déliées dans le hub.
- **`SCORE_CHANGE`** (#252) : remis à zéro (`SEQ` = 0) à chaque NEW_GAME, comme au démarrage.
- **Verrou de lancement** (#253) : la popup pose `LAUNCH_LOCK` au nom de son poste. Pendant le verrou, les actions de conduite, de points et d'équipes sont suspendues pour tous les postes. Le `NEW_GAME` du propriétaire le libère au moment où il est appliqué, avant la remise à zéro, dans le même traitement. Un `NEW_GAME` d'une autre connexion est refusé (`LAUNCH_IN_PROGRESS`). Libération aussi à l'annulation, à la déconnexion, ou après 45 s sans renouvellement.
- **Entracte** : `NEW_GAME` est refusé (`NEW_GAME_REFUSED { REASON: "ENTRACTE_ACTIVE" }`) ; sortir de l'entracte d'abord.
- Contrat : `contracts/websocket-actions.md` §NEW_GAME et §NEW_GAME_REFUSED.

**Métadonnées de quiz** (v4.0.1) :
- `quiz_name`, `quiz_theme`, `quiz_notes` — champs GameState, sans `omitempty`, persistés
- Mis à jour via `UPDATE_QUIZ_META` (payload : `NAME`, `THEME`, `NOTES`)

**Fonds d'écran NEW_GAME** (v4.0.4) :
- Stockés dans `data/files/new-game-backgrounds/` + `backgrounds.json` — `[]Background{Path, Duration, Opacity}`
- `POST /new-game-backgrounds` | `PUT /new-game-backgrounds` | `DELETE /new-game-backgrounds?file=xxx`
- Sérialisé en `new_game_backgrounds` dans GameState et CONFIG_UPDATE (jamais `omitempty`)
- Fallback : dégradé animé (violet→bleu→cyan→rose→ambre, 9s infini)

**Actions WebSocket** :
```json
{ "ACTION": "NEW_GAME", "MSG": {} }
{ "ACTION": "UPDATE_QUIZ_META", "MSG": { "NAME": "Mon Quiz", "THEME": "Science", "NOTES": "..." } }
```

Refus NEW_GAME si phase ≠ STOPPED : `{ "ACTION": "REMOTE", "MSG": { "error": "..." } }`

**Fichiers clés** : `engine.go` (`InitGame()`), `models.go` (champs QuizName/Theme/Notes/NewGameBackgrounds), `main.go` (handlers + loadNewGameBackgrounds), `PlayerDisplay.jsx` (écran TV NEW_GAME)

---

## Type de question ARDOISE (v5.6.0 / Milestone v5.6.x)

**Type de question** : `ARDOISE` — réponse libre au clavier (joueur virtuel VPlayer)

### Comportement de la machine d'états

La machine d'états ARDOISE suit le **même cycle que QUIZ** avec le discriminant `question.TYPE === "ARDOISE"`.

**Cycle ARDOISE** :
1. Admin sélectionne question ARDOISE → `PREPARE` : VPlayer envoie PING
2. Tous PONGs reçus → `READY`
3. Admin clique START → `STARTED` : clavier VPlayer **actif** (inputs traités + envoyés)
4. Admin clique STOP ou timer expire → `STOPPED`
5. Admin clique REPONSE → `REVEALED` : affiche réponses équipes + bonne réponse

### Affichage TV et clavier VPlayer

| Phase | Affichage question | Clavier VPlayer | État inputs |
|-------|-------------------|-----------------|------------|
| **PREPARE** | "PREPAREZ-VOUS" | Affiché | Verrouillé (phase ≠ STARTED) |
| **READY** | "PREPAREZ-VOUS" clignote | Affiché | Verrouillé (phase ≠ STARTED) |
| **STARTED** | Question ARDOISE texte + média | Affiché | **Actif** (inputs traités + envoyés) |
| **PAUSED** | Question + chronomètre clignotant | Affiché | Verrouillé (phase ≠ STARTED) |
| **STOPPED** | Question + chronomètre arrêté (SANS réponse) | Affiché | Verrouillé (phase ≠ STARTED) |
| **REVEALED** | Question + **BONNE RÉPONSE** + réponses équipes | Masqué | Verrouillé |

**Règle clavier VPlayer** :
- Clavier **toujours affiché** dès que `question.TYPE === "ARDOISE"` (y compris PREPARE/READY/countdown)
- Clavier **actif** (inputs acceptés + envoyés au serveur) **uniquement** lors de `phase === "STARTED"`
- Clavier **verrouillé** (inputs ignorés localement) dès que phase quitte STARTED (STOP, PAUSE, REVEALED)

### Nouveau champ GameState : ARDOISE_ANSWERS

Dictionnaire équipe → réponse saisie.

```go
ARDOISE_ANSWERS map[string]ArdoiseAnswer

type ArdoiseAnswer struct {
    TEXT        string // Texte saisi par l'équipe
    SUBMITTED_AT int64  // Timestamp microseconde (µs), moment du dernier input envoyé
}
```

**Sérialisation** : **Jamais `omitempty`** — toujours présent dans GameState (évite réinitialisations manquées côté frontend).

**Initialisation** : 
- À chaque nouvelle question (dans `Ready()`) : reset `ARDOISE_ANSWERS = {}`
- Rempli au fur et à mesure des `ARDOISE_INPUT` reçus du serveur

### Actions WebSocket ARDOISE

```json
{ "ACTION": "ARDOISE_INPUT", "MSG": { "TEXT": "Paris" } }
```

**Envoi VPlayer** (throttling + flush forcé) :
- **Throttlé 200ms** : texte complet envoyé toutes les 200ms
- **Flush forcé** sur STOP/PAUSE : dès que le serveur envoie STOP ou PAUSE, l'input en cours est envoyé immédiatement au serveur
- **Verrouillage** : aucun envoi post-REVEALED

Voir `WEBSOCKET_PROTOCOL.md` pour détails complets.

---

### Garde REVEAL et accusés finaux (v11.2, #246)

Pour une question ARDOISE, la transition vers `REVEAL` est **gardée** :

- **Phases** : `STOPPED` (et `PAUSED`, comme `engine.Reveal()` existant). Les finals sont acceptés en
  `STOPPED` ou `PAUSED`.
- **Garde** : sans `FORCE: true`, le REVEAL est refusé tant qu'une équipe attendue n'a pas
  `ARDOISE_ANSWERS[équipe].RECEIVED = true`. Une tablette hors ligne bloque aussi. Refus : la phase
  reste inchangée, et l'émetteur reçoit `REVEAL_REFUSED`.
- **Forçage** : `FORCE: true` révèle immédiatement. Les équipes manquantes gardent leur dernier texte,
  avec `RECEIVED = false`. Un `WARN ARDOISE_REVEAL_FORCED` est journalisé.
- **`CONTINUE`** (retour en `STARTED`) : `RECEIVED` repasse à `false` pour toutes les équipes.
- **PAUSE** : les finals déjà reçus sont conservés.
- **Invariant** : le **texte** (`TEXT`) de `ARDOISE_ANSWERS` ne change que par `ARDOISE_INPUT`, `ARDOISE_FINAL`,
  `Ready()` ou NEW_GAME. Toute autre modification est journalisée en `ERROR ARDOISE_STATE_DIVERGED`.
  (`CONTINUE` ne touche que `RECEIVED` / `RECEIVED_HASH`.)
- Hors ARDOISE : la machine d'états est inchangée, `FORCE` est ignoré.

Séquence type :

```
STARTED --STOP--> STOPPED  (tablettes envoient ARDOISE_FINAL, renvoi 1/s jusqu'à l'accusé)
STOPPED --REVEAL (sans FORCE, équipe attendue non reçue)--> STOPPED  + REVEAL_REFUSED
STOPPED --REVEAL (toutes reçues, ou FORCE: true)--> REVEALED
PAUSED  --CONTINUE--> STARTED   (RECEIVED remis à false)
```

Contrats : `contracts/websocket-actions.md` §REVEAL, §ARDOISE_FINAL ; `contracts/game-state.md`.

## Type de jeu MEMOTION (v5.0.0 et v7.0.0)

Jeu de cartes à 3 faces avec grille interactive, difficulté configurable et mode équipe. À partir de v7.0.0, les cartes MEMOTION supportent plusieurs types de questions imbriquées (QCM, SPEEDY, ARDOISE, MEMORY) avec un système de points configurable.

### Structure MotionCard (historique + v7.0.0)

```json
{
  "ID": "mc-1",
  "TYPE": "QCM",
  "RECTO_THEME": "Thème de la carte",
  "RECTO_IMAGE": "/files/questions/img_recto.jpg",
  "DIFFICULTY": 2,
  "POINTS_RULE": { "MODE": "STARS", "VALUE": 0 },
  "QUESTION_TEXT": "Question ou énigme",
  "QUESTION_IMAGE": "/files/questions/img_question.jpg",
  "ANSWER_TEXT": "Réponse ou explication",
  "ANSWER_IMAGE": "/files/questions/img_answer.jpg",
  "QCM_ANSWERS": {"1": "Opt A", "2": "Opt B", "3": "Opt C", "4": "Opt D"},
  "QCM_CORRECT": "1"
}
```

#### Champ `TYPE` (v7.0.0)
- **Absent ou `""`** → défaut `SPEEDY` (rétrocompatibilité)
- **Valeurs acceptées** : `SPEEDY` | `QCM` | `ARDOISE` | `MEMORY`
- **Interdit** : `MEMOTION` (profondeur 1 — une carte ne porte jamais une autre carte)
- **Validation** : l'enregistrement refuse les types non-imbriquables ou invalides

#### Champ `POINTS_RULE` (v7.0.0)
```jsonc
"POINTS_RULE": { "MODE": "STARS" | "STARS_PRORATA" | "FIXED" | "PER_UNIT", "VALUE": 10 }
```

| `MODE` | Points attribués | Usage |
|---|---|---|
| absent / `STARS` | Barème par étoiles existant : `MOTION_CONFIG.POINTS_<n>_STAR` si `> 0`, sinon `DIFFICULTY` → 1/3/5 | Défaut des types binaires (SPEEDY, QCM) — comportement actuel, inchangé |
| `STARS_PRORATA` | `points_étoiles × Units / UnitsTotal` | Défaut des types à progression (MEMORY, RAFALE, #187) |
| `FIXED` | `VALUE` si équipe gagnante, sinon 0 | Carte dont la valeur ne dépend pas de sa difficulté |
| `PER_UNIT` | `VALUE × Units` | Types à progression (MEMORY au prorata, #187 v7.1.0) |

**Résolution (v11.2.2, #190)** : `MODE` explicite sur la carte > défaut du type courant (registre `DefaultPointsRule`, résolu à chaque appel) > `STARS` (`engine.go`, `motionCardPointsForOutcome`). Le défaut choisi dans l'éditeur n'écrit pas `POINTS_RULE` : le champ est absent. Applicabilité des modes par type et refus HTTP 400 à l'enregistrement : voir `docs/DATA_MODELS.md`, section POINTS_RULE.

**Parité d'affichage (v11.2.2, #190)** : le montant de la carte est affiché sur les surfaces qui en affichent déjà un (zoom anim, bandeau anim, bouton de crédit anim, panneau admin GamePage). Les grilles anim et TV restent en ★ seules, sans montant (décision utilisateur du 2026-10-15, `docs/mockup/DECISIONS.md`, section `admin_question_editor`). Le serveur reste seule autorité sur le crédit réel.

**Non-régression** : les 9 questions MEMOTION existantes ne portent pas ce champ, donc valent STARS → comportement inchangé.

### Champ `MEMOTION_ACTIVE` (v7.0.0)

État vivant unique du type imbriqué actif. Réinitialisé à chaque `MEMOTION_SELECT`, vidé au retour en `GRID`.

```jsonc
"MEMOTION_ACTIVE": {
  "CARD_ID": "mc-3",          // "" hors SELECTED/QUESTION/REVEAL
  "TYPE": "QCM",              // "" hors emplacement actif ; "SPEEDY" pour une carte historique
  "STATE": {                  // état vivant du type — forme libre, propre au type ; {} pour une carte QCM (#279)
    "QCM_INVALIDATED": ["RED", "YELLOW"]   // jamais alimenté pour un hôte carte QCM depuis #279
  }
}
```

**Caractéristiques** :
- **Jamais `omitempty`** — règle projet, toujours sérialisé même vide (`{"CARD_ID":"","TYPE":"","STATE":{}}`)
- **Non persisté** — rejoint `Motion*` dans `state_persistence.go`
- **Un seul emplacement** — pas de dictionnaire par carte, une seule carte jouable à la fois

**`CARD_ID`** :
- `""` en sous-phases `MEMORIZE`, `GRID`, hors jeu MEMOTION
- ID de la carte (chaîne `"mc-3"`) en `SELECTED`, `QUESTION`, `REVEAL`
- Synchronisé avec `MEMOTION_SELECTED` toujours

**`TYPE`** :
- Type de la carte active (discriminant du contenu de `STATE`)
- `""` quand `CARD_ID` est vide

**`STATE`** :
- Structure propre au type — ex. `{"QCM_INVALIDATED": [...]}` pour une question hôte QCM. **Carte QCM : `{}`** pendant toute la carte (v11.2.2, #279, `contracts/game-state.md`, `contracts/question-types.md` §7.1)
- Vide (`{}`) quand aucune carte n'est active
- Remis à zéro à chaque sélection de nouvelle carte

### Contexte d'hôte normalisé — `HostContext` (v7.0.0)

Une implémentation de type (composant QCM, SPEEDY, ARDOISE, MEMORY) ne lit **jamais** `PHASE` ou `MEMOTION_SUBPHASE` directement. Elle reçoit de son hôte un triplet normalisé.

```go
type HostContext struct {
    Playable     bool   // les entrées sont acceptées, le contenu est en jeu
    Revealed     bool   // la réponse est montrée
    TimerRunning bool   // un chronomètre décompte pour cette manche
    CardID       string // "" pour l'hôte question ; ID de carte pour l'hôte carte MEMOTION
}
```

**Table de dérivation — implémentée côté Go et JavaScript de manière identique** :

| Hôte | `Playable` | `Revealed` | `TimerRunning` |
|---|---|---|---|
| **Question** | `PHASE == STARTED` | `PHASE == REVEALED` | `PHASE == STARTED` **ET** `CURRENT_TIME > 0` |
| **Carte MEMOTION** | `MEMOTION_SUBPHASE == QUESTION` | `MEMOTION_SUBPHASE == REVEAL` | `MEMOTION_SUBPHASE == QUESTION` **ET** `CURRENT_TIME > 0` |
| **Aucun** (GRID, MEMORIZE, SELECTED, PREPARE, READY…) | `false` | `false` | `false` |

**`CardID`** — règle unique :
- Toujours `MEMOTION_SELECTED` (jamais de condition)
- `""` hors jeu MEMOTION ou en `GRID`/`MEMORIZE`/`SELECTED`
- ID de carte en `QUESTION` et `REVEAL`

**`TimerRunning` — jamais dérivé du ticker serveur** :
- Uniquement de `CURRENT_TIME > 0` dans l'état de jeu courant
- Un ticker serveur (`Engine.timer`) n'est jamais sérialisé ni observable côté client
- Convention en production depuis #160 : `AnimPage.jsx` utilise `gameState.timer > 0`

**Non sérialisé** — recalculé côté Go et JavaScript à partir de `PHASE` et `MEMOTION_SUBPHASE`, tous deux déjà présents. Économie de charge utile. Contrepartie : chaque côté porte un test dont les cas sont nommés à l'identique (voir tests de dérivation).

### Contrainte de profondeur 1

**Une carte MEMOTION ne peut pas porter le type `MEMOTION`.**

Cette contrainte est structurelle et validée à trois points :
1. **À l'enregistrement** : `handleUploadQuestion` refuse `TYPE="MEMOTION"` avec HTTP 400
2. **À la sélection** : `SelectMotionCard` ignore silencieusement les tentatives d'imbrication récursive (défense en profondeur)
3. **Dans le registre** : `MEMOTION` n'a pas `NestableInMotionCard = true`, marqué explicitement `false`

Motif : une grille de cartes imbriquées dans une carte imbriquée dans une grille crée une récursion sans fin. Une carte MEMOTION n'est jamais elle-même un hôte MEMOTION.

### Subphases MEMOTION

| Subphase | Description | `HostContext` (`Playable`/`Revealed`/`TimerRunning`) |
|----------|-------------|---|
| `MEMORIZE` | *(Secret Mode)* Toutes les cartes RECTO visibles + timer décompte. Sélection impossible. | `F / F / F` |
| `GRID` | Grille de cartes RECTO (ou coordonnées en Secret Mode), prêtes à sélectionner | `F / F / F` |
| `SELECTED` | Carte zoomée plein écran (RECTO thème + points). Pas de timer. | `F / F / F` |
| `QUESTION` | Face VERSO (question) plein écran, timer actif (si `CURRENT_TIME > 0`) | `T / F / T*` |
| `REVEAL` | Face REVEAL (réponse) plein écran, admin attribue points | `F / T / F` |

**Note** : `QUESTION` avec timer expiré (CURRENT_TIME = 0) → `TimerRunning = false` même si `MEMOTION_SUBPHASE == QUESTION`

### Secret Mode — Subphase MEMORIZE (v5.5.0)

Activé si `MOTION_MEMORIZE_DURATION > 0` sur la question MEMOTION.

**Machine d'états Secret Mode :**
```
STARTED → MEMORIZE (timer MOTION_MEMORIZE_DURATION s) → [timer expiré] → GRID → SELECTED → QUESTION → REVEAL → GRID
```

**Comportement :**
- `MEMORIZE` : toutes les cartes affichées face RECTO, timer `CURRENT_TIME` décrémente (même format que QUESTION), sélection de carte refusée (`NOT_IN_GRID_SUBPHASE`)
- Transition `MEMORIZE → GRID` : automatique à expiration, aucune action admin requise
- Phase `GRID` en Secret Mode : coordonnées (A1, B2…) remplacent les thèmes sur les cartes verso ; l'admin voit la liste coordonnée↔thème pour guider les joueurs
- Rétrocompatibilité : `MOTION_MEMORIZE_DURATION = 0` (ou absent) → démarrage direct en `GRID` (comportement v5.0+)

### États visuels des cards MEMOTION

Structure commune à tous les jeux :
- `zone-timer` : 10vh (chronomètre + barre de progression)
- Zone de jeu : 90vh restants

**État 1 — RECTO UNPLAYED/SELECTED** (carte sur la grille, non jouée ou sélectionnée)
- Layout grid : 1/6 titre | 4/6 image | 1/6 étoiles
- Titre (RECTO_THEME) : centré horizontalement, 1/6 hauteur carte
- Image (RECTO_IMAGE) : 4/6 hauteur carte, object-fit: contain
- Étoiles (DIFFICULTY) : centrées horizontalement, 1/6 hauteur carte
- Fond : dégradé violet foncé
- Carte selected : pulsing glow blanc

**État 2 — SELECTED fullscreen** (carte sélectionnée, zoom plein écran avant flip)
- Même layout que RECTO (1/6 | 4/6 | 1/6)
- Même contenu : RECTO_THEME + RECTO_IMAGE + étoiles
- Occupe 90vh sous le timer (top: 10vh → bottom: 0)
- Fond : même violet que la carte

**État 3 — VERSO QUESTION** (plein écran, après flip)
- Zone question (1/6 × 90vh = ~15vh) : QUESTION_TEXT
- Zone media (4/6 × 90vh = ~60vh) : QUESTION_IMAGE
- Zone réponses (1/6 × 90vh = ~15vh) : vide

**État 4 — VERSO RÉPONSE** (plein écran, après révélation)
- Zone question (1/6) : QUESTION_TEXT (rappel)
- Zone media (4/6) : ANSWER_IMAGE (ou ANSWER_TEXT si pas d'image)
- Zone réponses (1/6) : ANSWER_TEXT (si image présente) ou vide

**État 5 — RECTO DONE** (carte jouée, retour sur la grille)
- Même layout que RECTO (1/6 | 4/6 | 1/6)
- Fond : couleur de l'équipe gagnante (au lieu de violet)
- Footer : étoiles + nom de l'équipe côte à côte
- Taille : 80% (scale 0.8) pour indiquer que la carte a été jouée

### Champs GameState MEMOTION (sans omitempty)
- `MEMOTION_ACTIVE` : état vivant du type imbriqué — voir §"Champ `MEMOTION_ACTIVE`" ci-dessus (v7.0.0)
- `MEMOTION_SUBPHASE` : `""` | `"MEMORIZE"` | `"GRID"` | `"SELECTED"` | `"QUESTION"` | `"REVEAL"` — `MEMORIZE` ajouté en v5.5.0 (Secret Mode)
- `MEMOTION_SELECTED` : ID carte sélectionnée (`""` en GRID) — même valeur que `MEMOTION_ACTIVE.CARD_ID`
- `MEMOTION_CARD_STATES` : map[string]string → `"UNPLAYED"` | `"SELECTED"` | `"QUESTION"` | `"REVEALED"` | `"DONE"`
- `MEMOTION_CARD_TEAMS` : map[string]string → teamName quand DONE
- `MEMOTION_CURRENT_TEAM` : équipe active
- `MEMOTION_PARTICIPATING_TEAMS` : []string
- `MEMOTION_CURRENT_TEAM_COLOR` : [3]int RGB

### Flux de jeu (5 étapes + gestion `MEMOTION_ACTIVE`)

1. **GRID → SELECTED** : Admin sélectionne une carte depuis la preview TV (clic sur carte `UNPLAYED`)
   - Action : `MEMOTION_SELECT` `{"CARD_ID": "mc-3"}`
   - Transitions : `MEMOTION_SUBPHASE = "SELECTED"`, `MEMOTION_SELECTED = "mc-3"`
   - **`MEMOTION_ACTIVE` initialisé** : `{"CARD_ID": "mc-3", "TYPE": <type de la carte>, "STATE": {}}`

2. **SELECTED → QUESTION** : Admin clique "Démarrer"
   - Action : `MEMOTION_FLIP`
   - Transitions : `MEMOTION_SUBPHASE = "QUESTION"`, `CURRENT_TIME = QUESTION.TIME`, timer démarre
   - **`MEMOTION_ACTIVE.STATE` alimenté** selon le type. Une carte QCM n'a pas d'indices (#279) : aucun `QCM_HINT` n'est déclenché ni diffusé pendant la carte, et `STATE` reste `{}`, y compris pour une carte stockée qui porterait encore des champs d'indices

3. **QUESTION contrôle-temps** : Timer décroît ou arrêt manuel
   - Action : `MEMOTION_STOP_TIMER` (optionnel, si arrêt avant expiration)
   - État : `MEMOTION_SUBPHASE` reste `"QUESTION"`, `CURRENT_TIME` s'arrête
   - **`MEMOTION_ACTIVE.STATE` figé** à l'instant de l'arrêt

4. **QUESTION → REVEAL** : Admin clique "RÉVÉLER"
   - Action : `MEMOTION_REVEAL`
   - Transitions : `MEMOTION_SUBPHASE = "REVEAL"`, timer arrêté (via `StopMotionCardTimer()`)
   - État : réponse affichée, `HostContext.Revealed = true`
   - **`MEMOTION_ACTIVE.STATE` inchangé** (contient l'historique de la manche)

5. **REVEAL → GRID** : Admin clique "Perdu" ou bouton équipe gagnante
   - Action : `MEMOTION_DONE` `{"CARD_ID": "mc-3", "WINNER_TEAM": "team_A", "UNITS": 1}`
   - Transitions : retour `MEMOTION_SUBPHASE = "GRID"`, `MEMOTION_SELECTED = ""`, carte marquée DONE
   - Points attribués selon `MotionCard.POINTS_RULE` du barème de la carte
   - **`MEMOTION_ACTIVE` réinitialisé** : `{"CARD_ID": "", "TYPE": "", "STATE": {}}`

**Annulation depuis SELECTED** : `MEMOTION_DONE` avec `WINNER_TEAM=""` → carte retourne UNPLAYED, `MEMOTION_ACTIVE` vidé.

### Modes de jeu
- `SOLO` : une seule équipe joue
- `CHACUN_SON_TOUR` : rotation après chaque carte
- `TANT_QUE_JE_GAGNE` : conserve le tour si victoire

### Actions WebSocket

```json
{ "ACTION": "MEMOTION_SELECT",    "MSG": { "CARD_ID": "mc-1" } }
{ "ACTION": "MEMOTION_FLIP",      "MSG": {} }
{ "ACTION": "MEMOTION_STOP_TIMER","MSG": {} }
{ "ACTION": "MEMOTION_REVEAL",    "MSG": {} }
{ "ACTION": "MEMOTION_DONE",      "MSG": { "CARD_ID": "mc-1", "WINNER_TEAM": "team_A", "UNITS": 1 } }
{ "ACTION": "MEMOTION_SET_TEAMS", "MSG": { "TEAMS": ["team_A", "team_B"] } }
```

**Champ `UNITS` (v7.0.0)** :
- **Optionnel**, défaut `1`
- Rapporte le nombre d'unités gagnées (pour types à progression : MEMORY au prorata, #187 v7.1.0)
- Utilisé par barème `POINTS_RULE.MODE == "PER_UNIT"` : points = `VALUE × UNITS`
- Types simples (QCM, SPEEDY, ARDOISE) : toujours `1` (gagné/perdu)

**Invariant de portée** (v7.0.0, #184) :
- Toute action typée **hors `MEMOTION_DONE`** ignore `MOTION_CARD_ID` (toutes les actions MEMOTION actuelles en dépendent)
- `MEMOTION_DONE` contient explicitement `CARD_ID` pour fermer la manche en cours
- Un `MEMOTION_DONE` avec `CARD_ID` différent de `MEMOTION_SELECTED` est refusé (error `CARD_SCOPE_MISMATCH`)

### Timer par carte

- **Démarrage** : `MEMOTION_FLIP` (durée = `CURRENT_TIME` du type imbriqué de la carte)
- **Arrêt manuel** : `MEMOTION_STOP_TIMER` → `CURRENT_TIME` reste figé, subphase reste `QUESTION`
- **Arrêt automatique** : `MEMOTION_REVEAL` ou expiration timer=0 → `StopMotionCardTimer()`
- **Impact `HostContext`** : `TimerRunning` dérivé uniquement de `MEMOTION_SUBPHASE == QUESTION` **ET** `CURRENT_TIME > 0`
  - Timer = 0 en QUESTION → `TimerRunning = false`, même si subphase n'a pas changé
  - Timer actif en SELECTED → `TimerRunning = false` (subphase seule contrôle)

### Animations TV (framer-motion)
- GRID→SELECTED : `layoutId` shared → zoom automatique depuis position grille
- Carte en grille masquée (`visibility: hidden`) quand sélectionnée (évite doublon)
- SELECTED→QUESTION : `AnimatePresence` `initial={{ rotateY: -90 }}`
- QUESTION→REVEAL : `AnimatePresence` `initial={{ rotateY: 90 }}` (direction opposée)
- DONE→GRID : `layoutId` anime le retour vers la grille

### Fichiers clés

**Backend (Go)**

- `engine.go` : `SelectMotionCard`, `FlipMotionCard`, `RevealMotionCard`, `DoneMotionCard`, `StopMotionCardTimer` + nouveau (v7.0.0) : gestion `MEMOTION_ACTIVE`, calcul points selon `POINTS_RULE`
- `models.go` : struct `MotionCard` (ajout champs `TYPE`, `POINTS_RULE` v7.0.0), `GameState.MEMOTION_ACTIVE` (v7.0.0), `TypedContent` embarqué (v7.0.0), `HostContext` (v7.0.0), `CardScope` (v7.0.0)
- `question_types.go` : registre des types (v7.0.0, #184), liste `TypeDescriptor`, validation imbrication
- `messages.go` : `ActionMotionSelect/Flip/StopTimer/Reveal/Done/SetTeams`, nouveau (v7.0.0) : parsing `UNITS` en `MEMOTION_DONE`, portée actions via `MOTION_CARD_ID`
- `http.go` : parser `MOTION_MEMORIZE_DURATION` (v5.5.0), nouveau (v7.0.0) : parser `TYPE` et `POINTS_RULE` de carte, valider non-régression JSON
- `main.go` : handlers `handleMotion*`, nouveau (v7.0.0) : calcul HostContext côté serveur (tests de dérivation)
- `state_persistence.go` : `MEMOTION_ACTIVE` **exclue** de la persistance (non-persisté, v7.0.0)

**Frontend (React)**

- `GamePage.jsx` : panneaux admin GRID/SELECTED/QUESTION/REVEAL, nouveau (v7.0.0) : affichage type carte, barème en leçon
- `PlayerDisplay.jsx` : vues TV, animations, nouveau (v7.0.0) : résolution HostContext local, pas de dépendance PHASE/MEMOTION_SUBPHASE directe
- `QuestionsPage.jsx` : éditeur carte, nouveau (v7.0.0) : champ `TYPE`, verrou type selon `OwnedFields`, barème `POINTS_RULE`
- `utils/hostContext.js` : **nouveau** (v7.0.0) — fonction `resolveHostContext(gameState)` partagée par tous les composants de type
- `utils/typeState.js` : **nouveau** (v7.0.0) — résolution `getTypeState(gameState, hostContext)` : question vs carte
- `utils/questionTypeMeta.js` : enregistrement client des types (v7.0.0, #184)
- `AnimPage.jsx` / `AnimConductPanel.jsx` / `AnimMotionGrid.jsx` : nouveau (v7.0.0) : utilisation HostContext au lieu de `phase` en prop
- `utils/motionRules.js` : matrice gestes MEMOTION, nouveau (v7.0.0) : dépendance HostContext.Playable plutôt que `phase === QUESTION`

**Tests (v7.0.0, #184)**

- `game_engine_test.go` : test dérivation HostContext (cas identiques côté Go et JS)
- `models_test.go` : test imbrication (profondeur 1), test verrou type, test non-régression JSON
- `typeState.test.js` : test dérivation HostContext JS (cas identiques côté Go)
- `motion_actions_test.go` : test portée actions, invariant `CARD_SCOPE_MISMATCH`

## Type de jeu INTRUS — manche « trouver les bonnes réponses sans tomber sur les intrus » (v14.0.0, #332)

Référence : `contracts/intrus.md` (rév. 8). La machine d'états principale est inchangée (`PREPARE → READY → COUNTDOWN → STARTED → STOPPED → REVEALED`) ; le jeu se déroule en `STARTED`, avec la sous-phase `INTRUS_SUBPHASE`.

### Sous-phases (`INTRUS_SUBPHASE`)

| Sous-phase | Quand | Sortie |
|------------|-------|--------|
| `MEMORIZE` | `INTRUS_DISPLAY = HIDDEN` et `INTRUS_MEMORIZE_DURATION` de 3 à 120 s : toutes les faces montrées. **Absente si la durée vaut 0** | Minuterie échue → `GRID` (jamais `OnTimeUp` ni `Stop`) |
| `GRID` | Grille en jeu : l'équipe qui a la main désigne une proposition | Chaque désignation reste en `GRID` ; la manche passe en `REVEALED` seulement sur une fin de manche |

`INTRUS_SUBPHASE` ne prend plus la valeur `REVEAL` **[rév. 8]** : il n'y a plus d'étape entre deux désignations. En `VISIBLE`, la manche entre directement en `GRID` au `STARTED`. En `HIDDEN` avec `INTRUS_MEMORIZE_DURATION = 0`, c'est pareil : pas de `MEMORIZE`, grille face cachée dès le `STARTED`.

### Désignation immédiate

Une désignation acceptée applique, dans la même action et sous le même verrou : le verdict (`GOOD` / `WRONG`), le compteur de manche de l'équipe (`INTRUS_ROUND_POINTS`), la série et le MAX (RAZ), l'élimination (mort subite), le test de fin de manche, puis le passage de main et la RAZ éventuelle. La désignation suivante est acceptée aussitôt. Il n'y a ni « Continuer » ni « Révéler » ni « Annuler ».

Rien n'est crédité au score d'équipe pendant la manche (aucun `SCORE_CHANGE`, aucun `POINTS_AWARDED` émis par le moteur INTRUS).

### Concurrence — `SEQ` et `STALE_SELECTION` **[rév. 8]**

`INTRUS_LAST_RESULT.SEQ` est incrémenté à chaque désignation acceptée (0 au `START`). `INTRUS_SELECT` porte le `SEQ` affiché par le client au moment du toucher ; s'il est absent ou différent du courant, refus `STALE_SELECTION`. Deux touchers quasi simultanés sont sérialisés sous `e.mu` : le premier l'emporte, le second reçoit `STALE_SELECTION`.

### Modes de jeu et passage de main (`INTRUS_MODE`)

| Mode | Après une bonne réponse | Après un intrus |
|------|-------------------------|-----------------|
| `SOLO` | garde la main | garde la main (sauf élimination) |
| `CHACUN_SON_TOUR` | équipe suivante | équipe suivante |
| `TANT_QUE_JE_GAGNE` | garde la main | équipe suivante |

« Équipe suivante » = la suivante dans `INTRUS_PARTICIPATING_TEAMS` en sautant les équipes éliminées, à partir de l'équipe courante (même si elle vient d'être éliminée) — helper `nextActiveTeam`.

### Points et compteur de manche — sans RAZ

Bonne réponse : `+POINTS` ; intrus : `INTRUS_WRONG_PENALTY` (≤ 0). Les deux s'ajoutent à `INTRUS_ROUND_POINTS[équipe]`, qui peut devenir négatif.

### Mort subite (`INTRUS_SUDDEN_DEATH`)

Un intrus élimine l'équipe qui l'a désigné (`INTRUS_ELIMINATED_TEAMS`). Une équipe éliminée n'a plus la main. En mort subite multi-équipes, la dernière équipe active continue seule.

### Fin de manche — sans RAZ

Testée à chaque désignation, dans cet ordre :
1. Plus aucune équipe active → `ALL_ELIMINATED` (en SOLO avec mort subite : dès le premier intrus).
2. Plus de bonne réponse à trouver (`GOOD_FOUND = GOOD_TOTAL`) → `ALL_GOOD_FOUND`.
3. Plus d'intrus à trouver (`WRONG_FOUND = WRONG_TOTAL`) → `ALL_WRONG_FOUND`.

### Fin de manche — option RAZ (`INTRUS_RESET`, `TANT_QUE_JE_GAGNE` seulement)

- À chaque changement d'équipe, la grille en jeu repasse `UNPLAYED` et la série de chaque autre équipe repasse à 0 ; le MAX reste acquis.
- Une série = une prise de main : une bonne réponse la prolonge ; un intrus la remet à 0 et fait passer la main.
- Le MAX (meilleure série, en points) alimente `INTRUS_ROUND_POINTS` par différence à chaque nouveau record. Pas de pénalité avec la RAZ.
- `TEAM_COMPLETED` : une équipe sélectionne toutes les bonnes réponses dans sa série — fin immédiate à la désignation, elle est seule gagnante.
- `ALL_ELIMINATED`, `TIME_UP`, `ADMIN` : gagnante(s) = plus grand MAX (ex æquo possible ; MAX nul pour tous = aucune gagnante).
- « Plus d'intrus à trouver » ne termine pas la manche avec RAZ.

### Gagnantes proposées et crédit de fin de manche **[rév. 8]**

`INTRUS_WINNERS` (en `REVEALED`) est une **proposition** : la ou les équipes au plus grand `INTRUS_ROUND_POINTS`, s'il est > 0 (ex æquo possibles), avec ou sans RAZ. Rien n'est crédité par le moteur. À l'entrée en `REVEALED`, la page Jeu admin présélectionne ces équipes (`utils/awardPreselect.js`) et pré-remplit le montant de chacune à son `INTRUS_ROUND_POINTS` ; l'animateur voit le même montant (`AnimCreditControl`). L'admin ou l'animateur confirme (il peut décocher, modifier), puis « Attribuer les points » → `TEAM_POINTS_BATCH` existant (animation `TvPointsAward`, historique, palmarès). Jamais une équipe déjà créditée, jamais un montant ≤ 0.

### Option RAZ — verdict visible 1,5 s **[rév. 8]**

Affichage purement visuel, côté client : quand un nouveau `SEQ` arrive et que la card désignée n'est plus dans l'état de son verdict (RAZ dans la même action), TV, aperçu régie et tablettes gardent la face de verdict 1,5 s, puis appliquent l'état reçu. Il ne bloque aucune saisie.

### Chronomètre global

`TIME > 0` : le chronomètre de manche démarre à l'entrée en `GRID` (au `STARTED` en `VISIBLE` et en `HIDDEN` sans mémorisation, à la fin de la mémorisation en `HIDDEN` avec une durée de 3 à 120 s). Il tourne sans interruption entre deux désignations. À l'expiration, `OnTimeUp` puis `INTRUS_END_REASON = TIME_UP` et révélation dans la même action. `TIME = 0` : pas de chronomètre.

### Refus (`ACTION_REFUSED`)

Dans l'ordre : `NOT_STARTED`, `WRONG_SUBPHASE`, `STALE_SELECTION`, `ITEM_NOT_FOUND`, `TEAM_ELIMINATED`, `NOT_YOUR_TURN`, `ITEM_ALREADY_PLAYED`. Pendant `PAUSED`, toute action INTRUS est refusée ; un appui sur un buzzer est ignoré.

### Fin et révélation — `REVEALED`

Toutes les cards passent face visible. Sans RAZ, la grille dévoilée est la grille globale ; avec RAZ, c'est la grille en jeu au moment de la fin. Les propositions non jouées sont dévoilées (équipe vide). `INTRUS_END_REASON` et `INTRUS_WINNERS` sont renseignés.

### Champs `GameState` INTRUS

14 champs, tous présents, jamais `omitempty`, non persistés : `INTRUS_SUBPHASE`, `INTRUS_ORDER`, `INTRUS_CARD_STATES`, `INTRUS_CARD_TEAMS`, `INTRUS_CURRENT_TEAM`, `INTRUS_CURRENT_TEAM_COLOR`, `INTRUS_PARTICIPATING_TEAMS`, `INTRUS_ELIMINATED_TEAMS`, `INTRUS_LAST_RESULT` (dont `SEQ`), `INTRUS_COUNTS`, `INTRUS_TEAM_SERIES`, `INTRUS_ROUND_POINTS`, `INTRUS_WINNERS`, `INTRUS_END_REASON`. Détail : `contracts/intrus.md` §4.
