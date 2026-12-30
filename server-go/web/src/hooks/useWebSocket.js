import { useState, useEffect, useCallback, useRef } from 'react'
import { createPictoCanvasStore } from '../components/picto/pictoCanvasStore'

const RECONNECT_INTERVAL = 5000
// #118 (F5) — dispersion : ±30% autour de RECONNECT_INTERVAL, pour éviter que
// tous les VJoueurs ne se reconnectent en cadence après une coupure
// collective (redémarrage de point d'accès).
const RECONNECT_JITTER_RATIO = 0.3

// #118 (F1, R6) — surveillance de liaison passive. Le client n'émet AUCUN
// battement périodique : il surveille seulement l'arrivée de messages
// (n'importe lequel, HEARTBEAT compris — voir handleMessage). Le serveur émet
// HEARTBEAT { INTERVAL_MS, DEAD_LINK_TIMEOUT_MS } sur son ticker par client
// existant (writePump).
//
// #130 — chemin nominal : DEAD_LINK_TIMEOUT_MS est désormais transmis en
// valeur ABSOLUE par le serveur (contrat liveness-timing.md §3) — c'est lui
// qui fixe le seuil de liaison morte quand il est présent et valide (voir
// deadLinkTimeoutMsRef, case 'HEARTBEAT'). Les deux constantes ci-dessous ne
// sont plus le chemin nominal : elles restent le REPLI contractuel, utilisé
// tant qu'aucun DEAD_LINK_TIMEOUT_MS valide n'a été reçu (serveur antérieur à
// #130, ou valeur aberrante ignorée par la garde de robustesse) — dans ce
// cas le seuil se déduit de la cadence INTERVAL_MS annoncée (repli
// intermédiaire), ou de FALLBACK_HEARTBEAT_INTERVAL_MS si même celle-ci n'est
// encore jamais arrivée (repli total, cadence supposée au moment de #118).
const FALLBACK_HEARTBEAT_INTERVAL_MS = 3000
const HEARTBEAT_MISS_THRESHOLD = 3
// Fréquence à laquelle on VÉRIFIE le délai écoulé — indépendante de la
// cadence du battement lui-même. #130 : 1000 → 500ms — au seuil nominal de
// 4000ms (contrat), une granularité de 1000ms aurait étalé la détection sur
// 4,0-5,0s au lieu de 4,0-4,5s.
const LIVENESS_CHECK_INTERVAL_MS = 500

// #319 — le jeton de session (PLAYER_CONNECT / PLAYER_CONNECTED) n'entre jamais dans la console du navigateur.
function redactToken(msg) {
  return msg && typeof msg === 'object' && msg.TOKEN ? { ...msg, TOKEN: '[masqué]' } : msg
}

function nextReconnectDelay() {
  const jitter = RECONNECT_INTERVAL * RECONNECT_JITTER_RATIO
  return RECONNECT_INTERVAL + (Math.random() * 2 - 1) * jitter
}

// v6.1.0 (#137, contract game-state.md risque R2) — un GameState diffusé porte
// toujours QUIZ_POPULATIONS/QUIZ_DIFFICULTIES/QUIZ_HIDDEN_FIELDS comme
// tableaux (jamais null côté serveur), mais un serveur partiellement déployé
// ou un message malformé pourrait envoyer autre chose : une valeur absente ou
// d'un type inattendu devient [] plutôt que de casser l'itération côté TV.
function normalizeQuizArray(value) {
  return Array.isArray(value) ? value : []
}

// #267 (v11.2.2) — état réseau du serveur (contrat game-state.md §NETWORK) :
// {ONLY_LOCALHOST, IPS[], IGNORED_INTERFACES[{NAME, IP}], CHECKED_AT}. Toujours sérialisé par
// le serveur, mais un serveur plus ancien n'envoie que le booléen hérité NETWORK_ONLY_LOCALHOST
// (#96, miroir de NETWORK.ONLY_LOCALHOST) : on s'y replie, sans jamais le lire si NETWORK est là.
const DEFAULT_NETWORK = { ONLY_LOCALHOST: false, IPS: [], IGNORED_INTERFACES: [], CHECKED_AT: 0 }

function mapNetwork(net, legacyOnlyLocalhost, prev) {
  if (net && typeof net === 'object') {
    return {
      ONLY_LOCALHOST: net.ONLY_LOCALHOST === true,
      IPS: normalizeQuizArray(net.IPS),
      IGNORED_INTERFACES: normalizeQuizArray(net.IGNORED_INTERFACES),
      CHECKED_AT: Number.isFinite(net.CHECKED_AT) ? net.CHECKED_AT : 0,
    }
  }
  if (typeof legacyOnlyLocalhost === 'boolean') {
    return { ...(prev ?? DEFAULT_NETWORK), ONLY_LOCALHOST: legacyOnlyLocalhost }
  }
  return prev ?? DEFAULT_NETWORK
}

// INTRUS (v14.0.0, #332, contracts/intrus.md §4): zero values of the 14 GameState fields (rév. 8: INTRUS_SELECTED removed, INTRUS_ROUND_POINTS added)
// (the UPDATE reducer reads each field explicitly; a field absent keeps its previous value, as for MEMOTION).
export const INTRUS_STATE_DEFAULTS = {
  INTRUS_SUBPHASE: '',
  INTRUS_ORDER: [],
  INTRUS_CARD_STATES: {},
  INTRUS_CARD_TEAMS: {},
  INTRUS_CURRENT_TEAM: '',
  INTRUS_CURRENT_TEAM_COLOR: [],
  INTRUS_PARTICIPATING_TEAMS: [],
  INTRUS_ELIMINATED_TEAMS: [],
  INTRUS_LAST_RESULT: { SEQ: 0, ID: '', TEAM: '', RESULT: '', POINTS: 0, SERIES_LOST: false },
  INTRUS_COUNTS: { GOOD_FOUND: 0, GOOD_TOTAL: 0, WRONG_FOUND: 0, WRONG_TOTAL: 0 },
  INTRUS_TEAM_SERIES: {},
  INTRUS_WINNERS: [],
  INTRUS_ROUND_POINTS: {}, // team -> round counter, NOT credited to the score (rév. 8)
  INTRUS_END_REASON: '',
}

export default function useWebSocket(endpoint = '/ws/admin') {
  const [status, setStatus] = useState('disconnected')
  const [gameState, setGameState] = useState({
    phase: 'STOPPED',
    timer: 30,
    totalTime: 30,
    countdownTime: 0,
    gameTime: 0,
    question: null,
    remote: 'GAME',
    backgrounds: [],
    currentBackgroundIndex: 0, // Server-synchronized
    memoryFlippedCards: [], // Server-synchronized flipped Memory cards (max 2)
    memoryMatchedPairs: [], // Server-synchronized matched pair IDs (permanent)
    memoryErrors: 0, // Server-synchronized error count (non-matches)
    MEMORY_CURRENT_TEAM: null, // Current team playing in multi-team Memory
    MEMORY_CURRENT_TEAM_COLOR: null, // RGB color array of current team
    MEMORY_PAIR_OWNERS: {}, // Map of pairId -> teamName for matched pairs
    MEMORY_TEAM_PAIRS: {}, // Map of teamName -> pairCount
    MEMORY_TEAM_ERRORS: {}, // Map of teamName -> errorCount
    MEMORY_PARTICIPATING_TEAMS: [], // List of participating team names
    // MEMOTION fields (v5.0.0)
    MEMOTION_SUBPHASE: '', // 'MEMORIZE' | 'GRID' | 'SELECTED' | 'QUESTION' | 'REVEAL' | ''
    MEMOTION_SELECTED: '', // ID of active card
    MEMOTION_CARD_STATES: {}, // Map of cardID -> 'UNPLAYED'|'QUESTION'|'REVEALED'|'DONE'
    MEMOTION_CARD_TEAMS: {}, // Map of cardID -> teamName (winner)
    // #184/B-F6 — emplacement actif MEMOTION (contrat question-types.md §5.2) :
    // {CARD_ID, TYPE, STATE}, jamais omitempty côté serveur. Consommé par
    // utils/typeState.js::getTypeState (hôte carte, cardId !== "").
    MEMOTION_ACTIVE: { CARD_ID: '', TYPE: '', STATE: {} },
    MEMOTION_CURRENT_TEAM: '', // Currently playing team
    MEMOTION_CURRENT_TEAM_COLOR: [], // RGB array of current team
    MEMOTION_PARTICIPATING_TEAMS: [], // Selected participating teams
    // INTRUS fields (v14.0.0, #332, contracts/intrus.md §4) — defaults = the server's zero values (never omitempty)
    ...INTRUS_STATE_DEFAULTS,
    qcmInvalidated: [], // Server-synchronized invalidated QCM answers (e.g., ["RED", "YELLOW"])
    virtualPlayerCount: 0, // Server-synchronized virtual player count (ENROLL phase)
    virtualPlayerLimit: 20, // Server-synchronized virtual player limit
    enrollmentActive: false, // Whether enrollment is currently open
    showQRCode: false, // Whether QR code should be displayed on TV
    // ENTRACTE (v6.5.2, #119) — pause globale, même nature éphémère que showQRCode.
    entracte: false, // true for the whole duration of the pause
    // #249 (v11.2) — liste des équipes verrouillée pendant une question : ni renommage
    // ni suppression (le serveur refuse). Toujours sérialisé côté serveur.
    TEAMS_LOCKED: false,
    // #252 (v11.2) — dernière modification de score : un nouveau SEQ avec DISPLAY=false est une
    // correction cachée (les écrans prennent les scores comme référence SANS animation).
    SCORE_CHANGE: { SEQ: 0, DISPLAY: true, TEAMS: [], PLAYERS: [] },
    // #253 (v11.2) — verrou de la popup « Lancer la partie » : tant que ACTIVE, le serveur suspend les
    // actions de jeu ; OWNER = identifiant de la connexion admin propriétaire.
    LAUNCH_LOCK: { ACTIVE: false, OWNER: '', SINCE: 0, EXPIRES_AT: 0 },
    // #267 (v11.2.2) — état réseau du serveur (alerte « serveur sans réseau », admin uniquement).
    NETWORK: DEFAULT_NETWORK,
    // #245 (v11.2) — manches du quiz (liste ordonnée {ID, NAME}, diffusée à tous les clients) et place de la
    // question courante dans ses manches (calculée par le serveur ; la TV n'a pas la liste des questions).
    ROUNDS: [],
    // #290 (v11.6.0) — réglages d'ambiance résolus { SETTINGS, SOURCES, ROUND_ID } ; null tant que non reçu.
    AMBIANCE_EFFECTIVE: null,
    ROUND_CONTEXT: { ROUND_ID: '', ROUND_INDEX: 0, ROUND_COUNT: 0, POSITION: 0, TOTAL: 0, FIRST_OF_ROUND: false },
    // ENTRACTE_CONFIG — configuration DIFFUSÉE au panneau (gelée pendant une
    // pause active, corrections C4). entracteConfigSaved (ci-dessous) est la
    // configuration ENREGISTRÉE, toujours à jour, admin-only — c'est elle que
    // lit le formulaire d'édition (QuestionsPage.jsx), jamais entracteConfig.
    entracteConfig: {
      TITLE: 'ENTRACTE',
      SUBTITLE: 'Retour dans 20mn',
      IMAGE_IS_CUSTOM: false,
      PANEL_SIZE: 65,
      ANIM_PERIOD: 10,
      ANIM_INTENSITY: 20,
      TRANSITION_MS: 2000,
    },
    entracteConfigSaved: {
      TITLE: 'ENTRACTE',
      SUBTITLE: 'Retour dans 20mn',
      IMAGE_IS_CUSTOM: false,
      PANEL_SIZE: 65,
      ANIM_PERIOD: 10,
      ANIM_INTENSITY: 20,
      TRANSITION_MS: 2000,
    },
    quizName: '', // Quiz name (v4.0.0)
    quizTheme: '', // Quiz theme (v4.0.0)
    quizNotes: '', // Quiz free-text notes (v4.0.0)
    quizPopulations: [], // Quiz target populations, multi-value (v6.1.0, #137 — replaces quizPopulation string)
    quizDifficulties: [], // Quiz difficulties, multi-value (v6.1.0, #137 — replaces quizDifficulty string)
    quizLanguage: '', // Quiz language (v6.0.0, #8)
    quizObjectives: '', // Quiz global objectives (v6.1.0, #137) — admin-only, never sent to /ws/tv or /ws/player
    quizHiddenFields: [], // Fields hidden from the TV NEW_GAME screen (v6.1.0, #137), subset of THEME/POPULATIONS/DIFFICULTIES/LANGUAGE
    newGameBackgrounds: [], // Multi-image backgrounds for NEW_GAME screen (v4.0.4)
    // ARDOISE fields (v5.6.0)
    ARDOISE_ANSWERS: {}, // Map of teamName -> { TEXT, SUBMITTED_AT }
    // RAFALE fields (v8.0.0, #16/#107 — contrat rafale.md §4). Jamais nil
    // côté serveur (règle projet "pas d'omitempty") — initialisés ici en
    // conséquence : maps/tableaux vides, jamais null. RAFALE_ANSWER n'est
    // PAS un champ GameState (contrat §2.3 — fuite ardoise_leak_128) : voir
    // l'état `rafaleAnswer` séparé plus bas, alimenté par l'action dédiée.
    RAFALE_SUBPHASE: '', // '' | 'QUESTION' | 'ROUND_END'
    RAFALE_CURRENT_QUESTION: { ID: '', QUESTION: '', CATEGORY: '', DIFFICULTY: 0 },
    RAFALE_QUESTION_TIME: 0, // décompte question (~3s), alimenté par RAFALE_TICK
    RAFALE_TEAM_COUNTERS: {}, // Map teamName -> compteur de manche (PAS un score réel)
    RAFALE_TEAM_BEST: {}, // Map teamName -> maximum historique de RAFALE_TEAM_STREAK (tous modes, redéfini 2026-08-30)
    RAFALE_TEAM_STREAK: {}, // Map teamName -> série de bonnes réponses EN COURS (remise à 0 sur erreur, tous modes)
    RAFALE_TEAM_ERRORS: {}, // Map teamName -> nombre cumulé de mauvaises réponses/timeouts (jamais remis à 0)
    RAFALE_CURRENT_TEAM: '',
    RAFALE_PARTICIPATING_TEAMS: [],
    RAFALE_CURRENT_TEAM_COLOR: [],
    RAFALE_ASKED_COUNT: 0,
    RAFALE_POOL_REMAINING: 0,
    RAFALE_EXHAUSTED: false,
    // #282 (v11.4.0) — option Alphabétique : lettre courante publique + lettres encore à jouer
    RAFALE_CURRENT_LETTER: '',
    RAFALE_LETTERS: [],
    // ROUE fields (v12.0.0, #144 — contrat roue.md §4). Jamais nil côté serveur : défauts vides, jamais null.
    // Diffusés à admin/anim/TV/tablette ; la phrase n'y figure jamais (§9, seulement QUESTION.ROUE_PHRASE admin/anim).
    ROUE_SUBPHASE: '',
    ROUE_STEP: 0,
    ROUE_TEAMS: [],
    ROUE_CURRENT_TEAM: '',
    ROUE_CURRENT_TEAM_COLOR: [],
    ROUE_NEXT_TEAM: '',
    ROUE_NEXT_DEFAULT: '',
    ROUE_TEAM_BANK: {},
    ROUE_TURN_GAIN: 0,
    ROUE_BOARD: { COLS: 14, ROWS: [] },
    ROUE_LETTERS: [],
    ROUE_SHOW_LETTERS: true,
    ROUE_CONSONANTS_LEFT: true,
    // Achat de voyelles (v12.1.0, #147, contrat roue.md §15.1.2) — sans eux `ROUE_BUY_VOWELS === true` ne vaut jamais (#312)
    ROUE_BUY_VOWELS: false,
    ROUE_VOWEL_TIMING: '',
    ROUE_VOWELS_BEFORE: '',
    ROUE_VOWELS_AFTER: '',
    ROUE_VOWEL_PRICE: 0,
    ROUE_VOWEL_GAIN: '',
    ROUE_BONUS_MODE: '',
    ROUE_VOWELS_LEFT: true,
    ROUE_TURN_VOWEL: false,
    ROUE_STOP_VOWEL: false,
    ROUE_WHEEL: { LAYOUT: 'strip', SPIN_PERIOD_MS: 2500, SPIN_UP_MS: 0, FULL_SPEED: false, SPIN_MAX_MS: 10000, FLIP_INTERVAL_MS: 600, SEGMENTS: [], CURRENT: -1, STOP: null },
    ROUE_LAST_EVENT: { SEQ: 0, KIND: '', TEAM: '', LETTER: '', COUNT: 0, VALUE: 0, GAIN: 0 },
    ROUE_WINNER: '',
    ROUE_AWARDS: {},
    // PICTO fields (v13.0.0, #192/#193 — contrat picto.md §5). Jamais null côté serveur ; le mot de la manche n'y figure
    // jamais (action dédiée PICTO_WORD), seulement PICTO_REVEALED_WORD en REVEALED.
    PICTO_TEAM: '',
    PICTO_TEAM_COLOR: [],
    PICTO_DRAWER: '',
    PICTO_DRAWER_NAME: '',
    PICTO_DRAWER_CONNECTED: false,
    PICTO_CANDIDATES: [],
    PICTO_WORDS_COUNT: 0,
    PICTO_CANVAS_EPOCH: 0,
    PICTO_OUTCOME: '',
    PICTO_WORD_CATEGORY: '', // v13.1.0 : indice public (catégorie du mot en cours, pool) — picto.md §17
    PICTO_POOL_AVAILABLE: 0,
    // Rafale Picto (v13.1.0, #318, picto.md §17.4) : état de manche de la famille, jamais null ; PICTO_FOUND_WORDS = mots trouvés seulement
    PICTO_FOUND_COUNT: 0,
    PICTO_FOUND_WORDS: [],
    PICTO_PASS_COUNT: 0,
    PICTO_PASSES_LEFT: -1, // −1 = illimité
    PICTO_ROUND_POINTS: 0,
    PICTO_REVEALED_WORD: '',
    PICTO_REVEALED_CATEGORY: '',
    // Son de la question (v11.1, #219, contrats game-state.md/sound.md §10).
    // Jamais omitempty côté serveur (règle projet) : les défauts ci-dessous
    // sont les valeurs zéro correctes ("aucune lecture en cours" / "le
    // chronomètre n'est pas différé"), pas des repères d'absence de données.
    QUESTION_SOUND_STATE: 'IDLE', // 'IDLE' | 'PLAYING' | 'PAUSED'
    ANSWER_TIMER_WAITING: false, // true tant que le chronomètre différé attend la fin du son (CA15)
    // Addendum média indisponible (v11.1, #219/#236/#237, contrat sound.md
    // §10.8/game-state.md) — même discipline "jamais omitempty" : "" est la
    // valeur zéro correcte de QUESTION_SOUND_UNAVAILABLE (aucun motif), pas
    // une absence de donnée.
    QUESTION_SOUND_UNAVAILABLE: '', // '' | 'DISABLED' | 'OUTPUT' | 'FILE'
    SOUND_GATE_BYPASSED: false,
  })
  const [teams, setTeams] = useState({})
  const [bumpers, setBumpers] = useState({})
  const [questions, setQuestions] = useState({})
  // #285 : dernier CATEGORIES_CHANGED { categories, change, ts } (consommé par useCategories)
  const [categoriesPush, setCategoriesPush] = useState(null)
  const [fsInfo, setFsInfo] = useState(null)
  const [version, setVersion] = useState(null)
  const [clientCounts, setClientCounts] = useState({ admin: 0, tv: 0, vplayer: 0, buzzerWs: 0, anim: 0 })
  // #155/#156 (F4) — dernier NEXT_QUESTION reçu : la question suivante jouable,
  // pour l'enchaînement animateur sans consulter /admin. `null` tant qu'aucun
  // NEXT_QUESTION n'est encore arrivé, ou si le serveur a explicitement
  // annoncé qu'il n'y en a plus (payload vide — contracts/websocket-actions.md
  // §NEXT_QUESTION : absence de champ ID). Exclusif à /ws/anim (ClientTypeAnim),
  // reste toujours null sur les autres endpoints.
  const [nextQuestion, setNextQuestion] = useState(null)
  // #166 (F1) — progression dans le quiz (question COURANTE, pas la
  // suivante) : contracts/websocket-actions.md §NEXT_QUESTION,
  // CURRENT_POSITION/TOTAL_QUESTIONS. Volontairement INDÉPENDANT de
  // `nextQuestion` — le payload n'est plus "tout ou rien" depuis #166 :
  // ces deux champs restent renseignés même en fin de quiz (plus de
  // question suivante), pour que "12/12" reste affiché sur la dernière
  // question plutôt que de disparaître. `position: 0` = pas encore reçu /
  // aucune question courante.
  const [questionPosition, setQuestionPosition] = useState({ position: 0, total: 0 })
  // #170 (F1) — équipes déjà créditées pour la question COURANTE, indexé
  // par nom d'équipe pour accès direct (contracts/websocket-actions.md
  // §AWARDED_TEAMS). Reçu par /ws/anim ET /ws/admin (v11.2, #244/#251 : l'admin
  // s'en sert pour griser les équipes déjà créditées) — reste vide ({}) sur
  // les autres endpoints (TV, VPlayer). Source de vérité du verrouillage
  // du crédit (AnimCreditControl, F2) : JAMAIS d'anticipation locale du
  // clic ici, uniquement ce que le serveur confirme.
  const [awardedTeams, setAwardedTeams] = useState({})
  // #254 — joueurs déjà crédités individuellement pour la question courante, indexé par ID de joueur :
  // { [id]: { POINTS, TIMESTAMP, TEAM } } (AWARDED_TEAMS.PLAYERS, contrat §AWARDED_TEAMS)
  const [awardedPlayers, setAwardedPlayers] = useState({})
  // #155/#156 (MAJEUR-1, revue de code) — montant de base courant que
  // l'animateur créditera, rediffusé par le serveur via CREDIT_POINTS
  // (contrepartie de SET_CREDIT_POINTS émis par /admin). Remplace la lecture
  // directe de `question.POINTS` côté AnimPage — sans ce champ, /anim et
  // /admin pouvaient créditer deux montants différents pour la même question
  // dès que l'admin ajustait pointsInput sans resélectionner. 0 tant qu'aucun
  // CREDIT_POINTS n'est encore arrivé (le serveur envoie une valeur ciblée
  // dès le HELLO, donc la fenêtre réelle est très courte) ou après NEW_GAME
  // (aucune question courante — contrat §CREDIT_POINTS). Exclusif à
  // /ws/anim, reste 0 sur les autres endpoints.
  const [creditPoints, setCreditPoints] = useState(0)
  // RAFALE (v8.0.0, #16/#107, contrat rafale.md §2.3/§5.2) — réponse
  // attendue de la question courante, JAMAIS dans gameState (fuite
  // ardoise_leak_128 : /tv et /anim reçoivent le même payload GameState,
  // aucune liste d'exclusion ne peut les séparer). Diffusée par l'action
  // dédiée RAFALE_ANSWER, à `admin`+`anim` uniquement — reste `null` sur
  // /ws/tv et /ws/player, qui ne la reçoivent jamais. `null` tant qu'aucune
  // question RAFALE n'a encore été tirée.
  const [rafaleAnswer, setRafaleAnswer] = useState(null)
  // ROUE_ERROR (v12.0.0, #144, contrat roue.md §8.3) — refus d'une action ROUE_*, adressé à l'émetteur seul.
  // `SEQ` croît à chaque erreur pour que deux refus identiques consécutifs restent distinguables.
  const [roueError, setRoueError] = useState(null)
  // PICTO (v13.0.0, contrat picto.md §9.2) — mot de la manche (dessinateur, admin, anim seulement : `PICTO_WORD`,
  // jamais dans le GameState) et refus d'une action PICTO_* (`PICTO_ERROR`, émetteur seul). La feuille vit dans un
  // store hors React (les trames arrivent en rafale) : `pictoCanvasStore`.
  const [pictoWord, setPictoWord] = useState(null)
  const [pictoError, setPictoError] = useState(null)
  const pictoCanvasStoreRef = useRef(null)
  if (!pictoCanvasStoreRef.current) pictoCanvasStoreRef.current = createPictoCanvasStore()
  // Résultat du dernier PLAYER_CONNECT en attente de réponse serveur — consommé
  // par EnrollPage (attend PLAYER_CONNECTED/PLAYER_REJECTED au lieu de naviguer
  // en aveugle, fix R1 #109). { status: 'connected', id, name } | { status: 'rejected', reason } | null
  const [playerConnectStatus, setPlayerConnectStatus] = useState(null)
  // #120 — dernier PLAYER_EVICTED reçu (ciblé, ce client uniquement), en
  // attente de consommation par VPlayerPage : { reason } | null. Remplace la
  // détection par balayage de roster, qui ne pouvait pas distinguer "bumper
  // supprimé" de "bumper pas encore reçu" pendant la fenêtre d'enrôlement.
  const [playerEvictedStatus, setPlayerEvictedStatus] = useState(null)
  // #249 — dernier TEAMS_UPDATE_REFUSED (ciblé, émetteur du UPDATE refusé) :
  // { reason, teams: string[] } | null. L'état renvoyé par le serveur fait foi.
  const [teamsUpdateRefused, setTeamsUpdateRefused] = useState(null)
  // #243 — dernier NEW_GAME_REFUSED (ciblé, émetteur) : { reason } | null
  const [newGameRefused, setNewGameRefused] = useState(null)
  // #244/#251 — dernier TEAM_POINTS_BATCH_RESULT (ciblé, émetteur) : { status, reason, questionId,
  // applied: [{team, points}], skipped: [{team, reason}], teams: string[] } | null
  const [teamPointsBatchResult, setTeamPointsBatchResult] = useState(null)
  // #245 — dernier ROUNDS_UPDATE_RESULT (ciblé, émetteur) : { status, reason, rounds: [{id, name}],
  // createdEntractes: [{roundId, startId, endId}], deletedQuestions: string[], questions: string[] } | null
  const [roundsUpdateResult, setRoundsUpdateResult] = useState(null)
  // #254 — dernier BUMPER_POINTS_BATCH_RESULT : { status, reason, questionId, applied: [{id, points}],
  // skipped: [{id, reason}], players: string[] } | null
  const [bumperPointsBatchResult, setBumperPointsBatchResult] = useState(null)
  // #253 — identifiant de CETTE connexion (pour se reconnaître propriétaire de LAUNCH_LOCK.OWNER),
  // dernier LAUNCH_LOCK_REFUSED { reason } et dernier ACTION_REFUSED { action, reason, at }.
  const [connectionId, setConnectionId] = useState(null)
  const [launchLockRefused, setLaunchLockRefused] = useState(null)
  const [actionRefused, setActionRefused] = useState(null)
  // #246 (F-STOP) — accusé ciblé du texte final ARDOISE (tablette) : { questionId,
  // hash } | null, nouvel objet à chaque accusé ; et dernier REVEAL_REFUSED
  // (admin/anim) : { reason, pending: [{team, offline}] } | null.
  const [ardoiseFinalAck, setArdoiseFinalAck] = useState(null)
  // #248 (lot 5b) — dernier FLIP_MEMORY_CARD_ACK reçu : { flipId, cardId, motionCardId, status, reason, duplicate }
  const [flipMemoryCardAck, setFlipMemoryCardAck] = useState(null)
  const [revealRefused, setRevealRefused] = useState(null)
  const [logs, setLogs] = useState([])
  const [firmwareInfo, setFirmwareInfo] = useState(null) // { VERSION, FILENAME, SIZE, EXISTS }
  // #137 — état du job de génération IA en tâche de fond (un seul job global,
  // tout admin confondu, contract ai-multi-provider.md §10/§12). null = aucun
  // job connu. Alimenté par AI_GENERATION_PROGRESS, émis par le serveur après
  // chaque lot ET immédiatement à la connexion d'un client admin si un job
  // est en cours (permet à AIGenerateModal de se ré-attacher après un
  // rechargement de page sans état à reconstruire côté client).
  const [aiJob, setAiJob] = useState(null) // { jobId, state, batchesDone, batchesTotal, createdCount, skippedCount, errorCode, errorMessage, provider, target } | null
  // #167 (F1) — messagerie régie → animateurs, un seul emplacement, jamais
  // optimiste côté client (contrats/websocket-actions.md §"Messagerie
  // régie"). Diffusé aux clients admin ET anim uniquement ; reste à sa
  // valeur par défaut sur tv/vplayer, qui ne reçoivent jamais REGIE_MESSAGE.
  // ACTIVE:false / TEXT:'' / SENT_AT:0 / CLEARED_BY:'' = repos initial, avant
  // tout REGIE_MESSAGE reçu (le serveur rejoue l'état courant au HELLO).
  const [regieMessage, setRegieMessage] = useState({ ACTIVE: false, TEXT: '', SENT_AT: 0, CLEARED_BY: '' })

  const wsRef = useRef(null)
  // #246 (F-LOG) — diagnostic : endpoint courant (lu par handleMessage, mémoïsé
  // une fois), envois abandonnés pendant une coupure, instant de la coupure,
  // dernière longueur de texte ARDOISE vue par équipe (admin/anim).
  const endpointRef = useRef(endpoint)
  endpointRef.current = endpoint
  const droppedSendsRef = useRef(0)
  const downAtRef = useRef(null)
  const ardoiseSeenRef = useRef({ qid: undefined, lens: {} })
  const logCallbackRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)
  // #118 (F1, R6) — instant du dernier message reçu (n'importe lequel,
  // HEARTBEAT compris) et cadence de battement annoncée par le serveur.
  const lastMessageAtRef = useRef(Date.now())
  const heartbeatIntervalMsRef = useRef(null)
  // #130 — dernier DEAD_LINK_TIMEOUT_MS valide reçu (voir case 'HEARTBEAT').
  // `null` tant qu'aucune valeur valide n'est jamais arrivée (repli sur la
  // règle dérivée). N'est jamais réinitialisé sur reconnexion, même logique
  // que heartbeatIntervalMsRef ci-dessus : c'est une constante serveur, pas
  // un état par connexion — la garder au chaud évite d'élargir inutilement
  // la fenêtre de repli juste après une reconnexion.
  const deadLinkTimeoutMsRef = useRef(null)

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}${endpoint}`

    setStatus('connecting')
    const ws = new WebSocket(wsUrl)
    wsRef.current = ws
    // Reset the liveness clock on every fresh socket — avoids a false
    // positive in the window between creation and the first message.
    lastMessageAtRef.current = Date.now()

    ws.onopen = () => {
      lastMessageAtRef.current = Date.now()
      setStatus('connected')
      sendMessage('HELLO', {})
      // #246 : fin d'une coupure → durée + envois abandonnés pendant celle-ci.
      if (downAtRef.current !== null) {
        const downMs = Date.now() - downAtRef.current
        const dropped = droppedSendsRef.current
        downAtRef.current = null
        droppedSendsRef.current = 0
        sendClientTrace('WS_GAP', { DETAIL: { DOWN_MS: downMs, DROPPED_SENDS: dropped } })
      }
    }

    ws.onclose = () => {
      setStatus('disconnected')
      wsRef.current = null
      if (downAtRef.current === null) downAtRef.current = Date.now()
      // #118 (F5) — dispersion : évite que tous les VJoueurs ne se
      // reconnectent en cadence après une coupure collective.
      reconnectTimeoutRef.current = setTimeout(connect, nextReconnectDelay())
    }

    ws.onerror = (error) => {
      console.error('WebSocket error:', error)
    }

    ws.onmessage = (event) => {
      lastMessageAtRef.current = Date.now()
      try {
        const data = JSON.parse(event.data)
        handleMessage(data)
      } catch (error) {
        console.error('Failed to parse message:', error)
      }
    }
  }, [endpoint])

  // #118 (F1, R6) — ferme un socket zombie (readyState toujours OPEN, mais
  // plus aucun message reçu depuis le seuil de liaison morte) et programme une
  // reconnexion. Neutralise D'ABORD les handlers du socket périmé, puis le
  // ferme, puis SEULEMENT ENSUITE remet la référence à null : cet ordre est
  // ce qui empêche la garde de connect() (`readyState === OPEN`) de rester
  // verrouillée indéfiniment sur ce socket. Neutraliser les handlers avant la
  // fermeture évite en plus qu'un `onclose` tardif sur CE socket (le
  // navigateur peut mettre du temps à finaliser une fermeture sur un lien
  // déjà mort) ne s'exécute après qu'une reconnexion ait déjà eu lieu, et
  // n'efface par erreur la référence du NOUVEAU socket.
  const closeZombieSocket = useCallback((reason) => {
    const zombie = wsRef.current
    if (!zombie) return
    console.warn(`[WS] Liaison morte détectée (${reason}) — fermeture forcée et reconnexion`)
    zombie.onopen = null
    zombie.onclose = null
    zombie.onerror = null
    zombie.onmessage = null
    try {
      zombie.close()
    } catch {
      // Déjà fermé ou fermeture en cours — sans effet sur la suite.
    }
    wsRef.current = null
    if (downAtRef.current === null) downAtRef.current = Date.now()
    setStatus('disconnected')
    if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current)
    reconnectTimeoutRef.current = setTimeout(connect, nextReconnectDelay())
  }, [connect])

  // #118 (F1, R6) — surveillance passive de la liaison : aucun émetteur
  // périodique côté client (voir _work/reports/plan-analysis-20260729-201500-
  // heartbeat.md) — seule l'arrivée de messages est surveillée. Seuil dérivé
  // de la cadence HEARTBEAT annoncée par le serveur (repli tant qu'aucun
  // HEARTBEAT n'est encore arrivé), pour rester synchronisé si le ticker
  // serveur change un jour. Un seul minuteur pour toute la durée de vie du
  // hook, nettoyé au démontage.
  useEffect(() => {
    const checkId = setInterval(() => {
      if (!wsRef.current) return // pas de socket à surveiller actuellement
      // #130 — cascade de seuil (contrat liveness-timing.md §3) : valeur
      // absolue transmise par le serveur (chemin nominal) → sinon dérivée de
      // la cadence INTERVAL_MS annoncée (repli intermédiaire, serveur
      // antérieur à #130) → sinon repli total (aucun HEARTBEAT encore reçu).
      const intervalMs = heartbeatIntervalMsRef.current || FALLBACK_HEARTBEAT_INTERVAL_MS
      const thresholdMs = deadLinkTimeoutMsRef.current ?? (intervalMs * HEARTBEAT_MISS_THRESHOLD)
      const elapsed = Date.now() - lastMessageAtRef.current
      if (elapsed > thresholdMs) {
        closeZombieSocket(`silence de ${elapsed}ms > seuil ${thresholdMs}ms`)
      }
    }, LIVENESS_CHECK_INTERVAL_MS)
    return () => clearInterval(checkId)
  }, [closeZombieSocket])

  // #170 (F1) — miroir de gameState.question.ID toujours à jour, lu par le
  // handler AWARDED_TEAMS pour rejeter un payload obsolète. `handleMessage`
  // est mémoïsé une seule fois (useCallback([]) ci-dessous) : il fermerait
  // sinon sur le `gameState` du tout premier rendu (closure périmée), même
  // piège que celui déjà évité par les mises à jour fonctionnelles
  // `setGameState(prev => ...)` utilisées partout ailleurs dans ce fichier.
  const currentQuestionIdRef = useRef(null)
  useEffect(() => {
    currentQuestionIdRef.current = gameState.question?.ID ?? null
  }, [gameState.question?.ID])

  // #246 (F-LOG) — admin/anim : le texte d'une équipe est passé de non vide à
  // vide (ou a disparu) dans l'état reçu, pour la MÊME question. Sert à
  // départager « effacé côté serveur » de « problème d'affichage ». Les remises
  // à zéro légitimes (nouvelle question, PREPARE, NEW_GAME) ne sont pas tracées.
  const trackArdoiseCleared = (game) => {
    if (game.ARDOISE_ANSWERS === undefined) return
    if (!['/ws/admin', '/ws', '/ws/anim'].includes(endpointRef.current)) return
    const answers = game.ARDOISE_ANSWERS || {}
    const qid = game.QUESTION?.ID ?? currentQuestionIdRef.current
    const seen = ardoiseSeenRef.current
    const legitReset = seen.qid !== qid || game.PHASE === 'PREPARE' || game.PHASE === 'NEW_GAME'
    if (!legitReset) {
      for (const [team, prevLen] of Object.entries(seen.lens)) {
        if (prevLen > 0 && (answers[team]?.TEXT ?? '').length === 0) {
          sendClientTrace('ARDOISE_CLEARED_SEEN', { TEAM: team, PREV_LEN: prevLen, CAUSE_ACTION: 'UPDATE' })
        }
      }
    }
    const lens = {}
    for (const [team, a] of Object.entries(answers)) lens[team] = (a?.TEXT ?? '').length
    ardoiseSeenRef.current = { qid, lens }
  }

  const handleMessage = useCallback((data) => {
    const { ACTION, MSG, FSINFO, VERSION } = data
    if (ACTION !== 'PICTO_STROKES') console.log('[WS] Received:', ACTION, redactToken(MSG)) // PICTO_STROKES : rafale (contrat picto.md §8.5)
    // DEBUG: Log GAME state if present
    if (MSG?.GAME) {
      console.log('[WS DEBUG] GAME state:', {
        QUESTION: MSG.GAME.QUESTION,
        MEMORY_CURRENT_TEAM: MSG.GAME.MEMORY_CURRENT_TEAM,
        MEMORY_CURRENT_TEAM_COLOR: MSG.GAME.MEMORY_CURRENT_TEAM_COLOR,
        MEMORY_PAIR_OWNERS: MSG.GAME.MEMORY_PAIR_OWNERS,
        MEMORY_TEAM_PAIRS: MSG.GAME.MEMORY_TEAM_PAIRS,
        MEMORY_PARTICIPATING_TEAMS: MSG.GAME.MEMORY_PARTICIPATING_TEAMS,
      })
    }

    switch (ACTION) {
      case 'HELLO_ACK':
        // #253 (contrat §HELLO_ACK) : identifiant OPAQUE de CETTE connexion (admin/anim), envoyé en
        // premier à chaque HELLO, avant l'état initial ; nouvelle valeur à chaque reconnexion. Sert
        // seulement à se reconnaître propriétaire de LAUNCH_LOCK.OWNER (comparaison de chaînes).
        if (typeof MSG?.CLIENT_ID === 'string' && MSG.CLIENT_ID) setConnectionId(MSG.CLIENT_ID)
        break

      case 'LAUNCH_LOCK_REFUSED':
        setLaunchLockRefused({ reason: MSG?.REASON })
        break

      case 'ACTION_REFUSED':
        setActionRefused({ action: MSG?.ACTION, reason: MSG?.REASON, at: Date.now() })
        break

      case 'UPDATE':
        if (MSG?.GAME) {
          trackArdoiseCleared(MSG.GAME)
          // PICTO — un changement d'époque efface la feuille locale (contrat picto.md §8.4)
          pictoCanvasStoreRef.current.setEpoch(MSG.GAME.PICTO_CANVAS_EPOCH)
          // hors manche, jamais l'ancienne feuille : l'époque ne change qu'au START (relance → PREPARE/READY)
          if (['PREPARE', 'READY', 'COUNTDOWN', 'NEW_GAME'].includes(MSG.GAME.PHASE)) pictoCanvasStoreRef.current.clearSheet()
          setGameState(prev => ({
            ...prev,
            phase: MSG.GAME.PHASE || prev.phase,
            timer: MSG.GAME.CURRENT_TIME ?? MSG.GAME.DELAY ?? prev.timer,
            totalTime: MSG.GAME.DELAY ?? prev.totalTime,
            countdownTime: MSG.GAME.COUNTDOWN_TIME ?? prev.countdownTime,
            gameTime: MSG.GAME.TIME ?? prev.gameTime,
            question: MSG.GAME.PHASE === 'NEW_GAME' ? null : (MSG.GAME.QUESTION || prev.question),
            remote: MSG.GAME.REMOTE || prev.remote,
            backgrounds: MSG.GAME.backgrounds || prev.backgrounds,
            currentBackgroundIndex: MSG.GAME.CURRENT_BACKGROUND_INDEX ?? prev.currentBackgroundIndex,
            memoryFlippedCards: MSG.GAME.MEMORY_FLIPPED_CARDS || [],
            memoryMatchedPairs: MSG.GAME.MEMORY_MATCHED_PAIRS || [],
            memoryErrors: MSG.GAME.MEMORY_ERRORS || 0,
            MEMORY_CURRENT_TEAM: MSG.GAME.MEMORY_CURRENT_TEAM ?? prev.MEMORY_CURRENT_TEAM,
            MEMORY_CURRENT_TEAM_COLOR: MSG.GAME.MEMORY_CURRENT_TEAM_COLOR ?? prev.MEMORY_CURRENT_TEAM_COLOR,
            MEMORY_PAIR_OWNERS: MSG.GAME.MEMORY_PAIR_OWNERS ?? prev.MEMORY_PAIR_OWNERS,
            MEMORY_TEAM_PAIRS: MSG.GAME.MEMORY_TEAM_PAIRS ?? prev.MEMORY_TEAM_PAIRS,
            MEMORY_TEAM_ERRORS: MSG.GAME.MEMORY_TEAM_ERRORS ?? prev.MEMORY_TEAM_ERRORS,
            MEMORY_PARTICIPATING_TEAMS: MSG.GAME.MEMORY_PARTICIPATING_TEAMS ?? prev.MEMORY_PARTICIPATING_TEAMS,
            // MEMOTION fields (v5.0.0)
            MEMOTION_SUBPHASE: MSG.GAME.MEMOTION_SUBPHASE !== undefined ? MSG.GAME.MEMOTION_SUBPHASE : prev.MEMOTION_SUBPHASE,
            MEMOTION_SELECTED: MSG.GAME.MEMOTION_SELECTED !== undefined ? MSG.GAME.MEMOTION_SELECTED : prev.MEMOTION_SELECTED,
            MEMOTION_CARD_STATES: MSG.GAME.MEMOTION_CARD_STATES ?? prev.MEMOTION_CARD_STATES,
            MEMOTION_CARD_TEAMS: MSG.GAME.MEMOTION_CARD_TEAMS ?? prev.MEMOTION_CARD_TEAMS,
            // #184/B-F6 — voir défaut ci-dessus (state initial du hook).
            MEMOTION_ACTIVE: MSG.GAME.MEMOTION_ACTIVE ?? prev.MEMOTION_ACTIVE,
            MEMOTION_CURRENT_TEAM: MSG.GAME.MEMOTION_CURRENT_TEAM !== undefined ? MSG.GAME.MEMOTION_CURRENT_TEAM : prev.MEMOTION_CURRENT_TEAM,
            MEMOTION_CURRENT_TEAM_COLOR: MSG.GAME.MEMOTION_CURRENT_TEAM_COLOR ?? prev.MEMOTION_CURRENT_TEAM_COLOR,
            MEMOTION_PARTICIPATING_TEAMS: MSG.GAME.MEMOTION_PARTICIPATING_TEAMS ?? prev.MEMOTION_PARTICIPATING_TEAMS,
            // INTRUS fields (#332) — without this mapping the React state never saw INTRUS_SUBPHASE (cycle 3 KO B2)
            INTRUS_SUBPHASE: MSG.GAME.INTRUS_SUBPHASE ?? prev.INTRUS_SUBPHASE,
            INTRUS_ORDER: MSG.GAME.INTRUS_ORDER ?? prev.INTRUS_ORDER,
            INTRUS_CARD_STATES: MSG.GAME.INTRUS_CARD_STATES ?? prev.INTRUS_CARD_STATES,
            INTRUS_CARD_TEAMS: MSG.GAME.INTRUS_CARD_TEAMS ?? prev.INTRUS_CARD_TEAMS,
            INTRUS_CURRENT_TEAM: MSG.GAME.INTRUS_CURRENT_TEAM ?? prev.INTRUS_CURRENT_TEAM,
            INTRUS_CURRENT_TEAM_COLOR: MSG.GAME.INTRUS_CURRENT_TEAM_COLOR ?? prev.INTRUS_CURRENT_TEAM_COLOR,
            INTRUS_PARTICIPATING_TEAMS: MSG.GAME.INTRUS_PARTICIPATING_TEAMS ?? prev.INTRUS_PARTICIPATING_TEAMS,
            INTRUS_ELIMINATED_TEAMS: MSG.GAME.INTRUS_ELIMINATED_TEAMS ?? prev.INTRUS_ELIMINATED_TEAMS,
            INTRUS_LAST_RESULT: MSG.GAME.INTRUS_LAST_RESULT ?? prev.INTRUS_LAST_RESULT,
            INTRUS_COUNTS: MSG.GAME.INTRUS_COUNTS ?? prev.INTRUS_COUNTS,
            INTRUS_TEAM_SERIES: MSG.GAME.INTRUS_TEAM_SERIES ?? prev.INTRUS_TEAM_SERIES,
            INTRUS_WINNERS: MSG.GAME.INTRUS_WINNERS ?? prev.INTRUS_WINNERS,
            INTRUS_ROUND_POINTS: MSG.GAME.INTRUS_ROUND_POINTS ?? prev.INTRUS_ROUND_POINTS,
            INTRUS_END_REASON: MSG.GAME.INTRUS_END_REASON ?? prev.INTRUS_END_REASON,
            // ARDOISE fields (v5.6.0)
            ARDOISE_ANSWERS: MSG.GAME.ARDOISE_ANSWERS !== undefined ? MSG.GAME.ARDOISE_ANSWERS : prev.ARDOISE_ANSWERS,
            // RAFALE fields (v8.0.0, #16/#107 — contrat rafale.md §4). `??`
            // préserve les valeurs falsy légitimes (0, '', [], {}) — seul
            // `undefined` (champ absent, ex. serveur pas encore à jour côté
            // dev-backend pendant #107) retombe sur `prev`.
            RAFALE_SUBPHASE: MSG.GAME.RAFALE_SUBPHASE ?? prev.RAFALE_SUBPHASE,
            RAFALE_CURRENT_QUESTION: MSG.GAME.RAFALE_CURRENT_QUESTION ?? prev.RAFALE_CURRENT_QUESTION,
            RAFALE_QUESTION_TIME: MSG.GAME.RAFALE_QUESTION_TIME ?? prev.RAFALE_QUESTION_TIME,
            RAFALE_TEAM_COUNTERS: MSG.GAME.RAFALE_TEAM_COUNTERS ?? prev.RAFALE_TEAM_COUNTERS,
            RAFALE_TEAM_BEST: MSG.GAME.RAFALE_TEAM_BEST ?? prev.RAFALE_TEAM_BEST,
            // Bugfix code-review-20260830-132912.md [MAJEUR] — ces 2 champs
            // existent côté backend (dev-backend, SHA f512a9f3/d6939e51,
            // contrat rafale.md §4 redéfinition 2026-08-30) mais n'étaient
            // jamais capturés ici : restaient `undefined` côté client, le
            // panneau équipes enrichi d'AnimPage.jsx (7d5320ac) affichait
            // toujours 0 pour "mauvaises"/"d'affilée" malgré des données
            // réelles diffusées par le serveur.
            RAFALE_TEAM_STREAK: MSG.GAME.RAFALE_TEAM_STREAK ?? prev.RAFALE_TEAM_STREAK,
            RAFALE_TEAM_ERRORS: MSG.GAME.RAFALE_TEAM_ERRORS ?? prev.RAFALE_TEAM_ERRORS,
            RAFALE_CURRENT_TEAM: MSG.GAME.RAFALE_CURRENT_TEAM ?? prev.RAFALE_CURRENT_TEAM,
            RAFALE_PARTICIPATING_TEAMS: MSG.GAME.RAFALE_PARTICIPATING_TEAMS ?? prev.RAFALE_PARTICIPATING_TEAMS,
            RAFALE_CURRENT_TEAM_COLOR: MSG.GAME.RAFALE_CURRENT_TEAM_COLOR ?? prev.RAFALE_CURRENT_TEAM_COLOR,
            RAFALE_ASKED_COUNT: MSG.GAME.RAFALE_ASKED_COUNT ?? prev.RAFALE_ASKED_COUNT,
            RAFALE_POOL_REMAINING: MSG.GAME.RAFALE_POOL_REMAINING ?? prev.RAFALE_POOL_REMAINING,
            RAFALE_EXHAUSTED: MSG.GAME.RAFALE_EXHAUSTED ?? prev.RAFALE_EXHAUSTED,
            RAFALE_CURRENT_LETTER: MSG.GAME.RAFALE_CURRENT_LETTER ?? prev.RAFALE_CURRENT_LETTER,
            RAFALE_LETTERS: MSG.GAME.RAFALE_LETTERS ?? prev.RAFALE_LETTERS,
            // ROUE fields (v12.0.0, #144 — contrat roue.md §4)
            ROUE_SUBPHASE: MSG.GAME.ROUE_SUBPHASE ?? prev.ROUE_SUBPHASE,
            ROUE_STEP: MSG.GAME.ROUE_STEP ?? prev.ROUE_STEP,
            ROUE_TEAMS: MSG.GAME.ROUE_TEAMS ?? prev.ROUE_TEAMS,
            ROUE_CURRENT_TEAM: MSG.GAME.ROUE_CURRENT_TEAM ?? prev.ROUE_CURRENT_TEAM,
            ROUE_CURRENT_TEAM_COLOR: MSG.GAME.ROUE_CURRENT_TEAM_COLOR ?? prev.ROUE_CURRENT_TEAM_COLOR,
            ROUE_NEXT_TEAM: MSG.GAME.ROUE_NEXT_TEAM ?? prev.ROUE_NEXT_TEAM,
            ROUE_NEXT_DEFAULT: MSG.GAME.ROUE_NEXT_DEFAULT ?? prev.ROUE_NEXT_DEFAULT,
            ROUE_TEAM_BANK: MSG.GAME.ROUE_TEAM_BANK ?? prev.ROUE_TEAM_BANK,
            ROUE_TURN_GAIN: MSG.GAME.ROUE_TURN_GAIN ?? prev.ROUE_TURN_GAIN,
            ROUE_BOARD: MSG.GAME.ROUE_BOARD ?? prev.ROUE_BOARD,
            ROUE_LETTERS: MSG.GAME.ROUE_LETTERS ?? prev.ROUE_LETTERS,
            ROUE_SHOW_LETTERS: MSG.GAME.ROUE_SHOW_LETTERS ?? prev.ROUE_SHOW_LETTERS,
            ROUE_CONSONANTS_LEFT: MSG.GAME.ROUE_CONSONANTS_LEFT ?? prev.ROUE_CONSONANTS_LEFT,
            ROUE_BUY_VOWELS: MSG.GAME.ROUE_BUY_VOWELS ?? prev.ROUE_BUY_VOWELS,
            ROUE_VOWEL_TIMING: MSG.GAME.ROUE_VOWEL_TIMING ?? prev.ROUE_VOWEL_TIMING,
            ROUE_VOWELS_BEFORE: MSG.GAME.ROUE_VOWELS_BEFORE ?? prev.ROUE_VOWELS_BEFORE,
            ROUE_VOWELS_AFTER: MSG.GAME.ROUE_VOWELS_AFTER ?? prev.ROUE_VOWELS_AFTER,
            ROUE_VOWEL_PRICE: MSG.GAME.ROUE_VOWEL_PRICE ?? prev.ROUE_VOWEL_PRICE,
            ROUE_VOWEL_GAIN: MSG.GAME.ROUE_VOWEL_GAIN ?? prev.ROUE_VOWEL_GAIN,
            ROUE_BONUS_MODE: MSG.GAME.ROUE_BONUS_MODE ?? prev.ROUE_BONUS_MODE,
            ROUE_VOWELS_LEFT: MSG.GAME.ROUE_VOWELS_LEFT ?? prev.ROUE_VOWELS_LEFT,
            ROUE_TURN_VOWEL: MSG.GAME.ROUE_TURN_VOWEL ?? prev.ROUE_TURN_VOWEL,
            ROUE_STOP_VOWEL: MSG.GAME.ROUE_STOP_VOWEL ?? prev.ROUE_STOP_VOWEL,
            ROUE_WHEEL: MSG.GAME.ROUE_WHEEL ?? prev.ROUE_WHEEL,
            ROUE_LAST_EVENT: MSG.GAME.ROUE_LAST_EVENT ?? prev.ROUE_LAST_EVENT,
            ROUE_WINNER: MSG.GAME.ROUE_WINNER ?? prev.ROUE_WINNER,
            ROUE_AWARDS: MSG.GAME.ROUE_AWARDS ?? prev.ROUE_AWARDS,
            // PICTO fields (v13.0.0 — contrat picto.md §5)
            PICTO_TEAM: MSG.GAME.PICTO_TEAM ?? prev.PICTO_TEAM,
            PICTO_TEAM_COLOR: MSG.GAME.PICTO_TEAM_COLOR ?? prev.PICTO_TEAM_COLOR,
            PICTO_DRAWER: MSG.GAME.PICTO_DRAWER ?? prev.PICTO_DRAWER,
            PICTO_DRAWER_NAME: MSG.GAME.PICTO_DRAWER_NAME ?? prev.PICTO_DRAWER_NAME,
            PICTO_DRAWER_CONNECTED: MSG.GAME.PICTO_DRAWER_CONNECTED ?? prev.PICTO_DRAWER_CONNECTED,
            PICTO_CANDIDATES: MSG.GAME.PICTO_CANDIDATES ?? prev.PICTO_CANDIDATES,
            PICTO_WORDS_COUNT: MSG.GAME.PICTO_WORDS_COUNT ?? prev.PICTO_WORDS_COUNT,
            PICTO_CANVAS_EPOCH: MSG.GAME.PICTO_CANVAS_EPOCH ?? prev.PICTO_CANVAS_EPOCH,
            PICTO_OUTCOME: MSG.GAME.PICTO_OUTCOME ?? prev.PICTO_OUTCOME,
            PICTO_WORD_CATEGORY: MSG.GAME.PICTO_WORD_CATEGORY ?? prev.PICTO_WORD_CATEGORY,
            PICTO_POOL_AVAILABLE: MSG.GAME.PICTO_POOL_AVAILABLE ?? prev.PICTO_POOL_AVAILABLE,
            PICTO_FOUND_COUNT: MSG.GAME.PICTO_FOUND_COUNT ?? prev.PICTO_FOUND_COUNT,
            PICTO_FOUND_WORDS: MSG.GAME.PICTO_FOUND_WORDS ?? prev.PICTO_FOUND_WORDS,
            PICTO_PASS_COUNT: MSG.GAME.PICTO_PASS_COUNT ?? prev.PICTO_PASS_COUNT,
            PICTO_PASSES_LEFT: MSG.GAME.PICTO_PASSES_LEFT ?? prev.PICTO_PASSES_LEFT,
            PICTO_ROUND_POINTS: MSG.GAME.PICTO_ROUND_POINTS ?? prev.PICTO_ROUND_POINTS,
            PICTO_REVEALED_WORD: MSG.GAME.PICTO_REVEALED_WORD ?? prev.PICTO_REVEALED_WORD,
            PICTO_REVEALED_CATEGORY: MSG.GAME.PICTO_REVEALED_CATEGORY ?? prev.PICTO_REVEALED_CATEGORY,
            qcmInvalidated: MSG.GAME.QCM_INVALIDATED || [],
            virtualPlayerCount: MSG.GAME.VIRTUAL_PLAYER_COUNT ?? prev.virtualPlayerCount,
            virtualPlayerLimit: MSG.GAME.VIRTUAL_PLAYER_LIMIT ?? prev.virtualPlayerLimit,
            enrollmentActive: MSG.GAME.ENROLLMENT_ACTIVE ?? prev.enrollmentActive,
            showQRCode: MSG.GAME.SHOW_QR_CODE ?? prev.showQRCode,
            // ENTRACTE (v6.5.2, #119) — jamais omitempty côté serveur (contrat game-state.md),
            // mais on garde le repli sur prev pour un client plus ancien / un message partiel.
            entracte: MSG.GAME.ENTRACTE ?? prev.entracte,
            TEAMS_LOCKED: MSG.GAME.TEAMS_LOCKED ?? prev.TEAMS_LOCKED,
            SCORE_CHANGE: MSG.GAME.SCORE_CHANGE ?? prev.SCORE_CHANGE,
            LAUNCH_LOCK: MSG.GAME.LAUNCH_LOCK ?? prev.LAUNCH_LOCK,
            NETWORK: mapNetwork(MSG.GAME.NETWORK, MSG.GAME.NETWORK_ONLY_LOCALHOST, prev.NETWORK),
            ROUNDS: MSG.GAME.ROUNDS ?? prev.ROUNDS,
            ROUND_CONTEXT: MSG.GAME.ROUND_CONTEXT ?? prev.ROUND_CONTEXT,
            AMBIANCE_EFFECTIVE: MSG.GAME.AMBIANCE_EFFECTIVE ?? prev.AMBIANCE_EFFECTIVE,
            entracteConfig: MSG.GAME.ENTRACTE_CONFIG ?? prev.entracteConfig,
            // ENTRACTE_CONFIG_SAVED (corrections C4) — diffusion restreinte à
            // l'admin (AdminOnlyGameFields), même repli que QUIZ_OBJECTIVES :
            // absent sur /ws/tv, /ws/player et /ws/anim, jamais écrasé (reste
            // au défaut initial sur ces clients, qui n'en ont de toute façon
            // aucun usage — seul le formulaire QuestionsPage le consomme).
            entracteConfigSaved: MSG.GAME.ENTRACTE_CONFIG_SAVED ?? prev.entracteConfigSaved,
            quizName: MSG.GAME.QUIZ_NAME !== undefined ? MSG.GAME.QUIZ_NAME : prev.quizName,
            quizTheme: MSG.GAME.QUIZ_THEME !== undefined ? MSG.GAME.QUIZ_THEME : prev.quizTheme,
            quizNotes: MSG.GAME.QUIZ_NOTES !== undefined ? MSG.GAME.QUIZ_NOTES : prev.quizNotes,
            // v6.1.0 (#137) — publics/difficultés multiples, objectif global,
            // visibilité TV par champ. QUIZ_OBJECTIVES est diffusion restreinte
            // (game-state.md) : absent sur /ws/tv et /ws/player, d'où le repli
            // sur prev (reste '' par défaut sur ces clients, jamais écrasé).
            quizPopulations: normalizeQuizArray(MSG.GAME.QUIZ_POPULATIONS),
            quizDifficulties: normalizeQuizArray(MSG.GAME.QUIZ_DIFFICULTIES),
            quizLanguage: MSG.GAME.QUIZ_LANGUAGE !== undefined ? MSG.GAME.QUIZ_LANGUAGE : prev.quizLanguage,
            quizObjectives: MSG.GAME.QUIZ_OBJECTIVES !== undefined ? MSG.GAME.QUIZ_OBJECTIVES : prev.quizObjectives,
            quizHiddenFields: normalizeQuizArray(MSG.GAME.QUIZ_HIDDEN_FIELDS),
            // Son de la question (v11.1, #219) — diffusé à chaque changement
            // (rejouer/pause/reprise/arrêt/fin naturelle) via broadcastUpdate(),
            // donc toujours porté par une UPDATE. `??` (pas `||`) : IDLE/false
            // sont des valeurs zéro légitimes, jamais à écraser par erreur.
            QUESTION_SOUND_STATE: MSG.GAME.QUESTION_SOUND_STATE ?? prev.QUESTION_SOUND_STATE,
            ANSWER_TIMER_WAITING: MSG.GAME.ANSWER_TIMER_WAITING ?? prev.ANSWER_TIMER_WAITING,
            // Addendum média indisponible (v11.1, #219/#236/#237) — même
            // discipline `??` : '' / false sont des valeurs zéro légitimes.
            QUESTION_SOUND_UNAVAILABLE: MSG.GAME.QUESTION_SOUND_UNAVAILABLE ?? prev.QUESTION_SOUND_UNAVAILABLE,
            SOUND_GATE_BYPASSED: MSG.GAME.SOUND_GATE_BYPASSED ?? prev.SOUND_GATE_BYPASSED,
          }))
        }
        if (MSG?.teams !== undefined) setTeams(MSG.teams ?? {})
        if (MSG?.bumpers !== undefined) setBumpers(MSG.bumpers ?? {})
        if (VERSION) setVersion(VERSION)
        break

      case 'UPDATE_TIMER':
        if (MSG?.GAME) {
          setGameState(prev => ({
            ...prev,
            phase: MSG.GAME.PHASE || prev.phase,
            timer: MSG.GAME.CURRENT_TIME ?? prev.timer,
            countdownTime: MSG.GAME.COUNTDOWN_TIME ?? prev.countdownTime,
            gameTime: MSG.GAME.TIME ?? prev.gameTime,
          }))
        }
        break

      case 'START':
        if (MSG?.GAME) {
          setGameState(prev => ({
            ...prev,
            phase: MSG.GAME.PHASE || 'STARTED', // Use server phase (could be COUNTDOWN)
            timer: MSG.GAME.CURRENT_TIME ?? MSG.GAME.DELAY ?? prev.timer,
            totalTime: MSG.GAME.DELAY ?? prev.totalTime,
            countdownTime: MSG.GAME.COUNTDOWN_TIME ?? prev.countdownTime,
            gameTime: MSG.GAME.TIME ?? prev.gameTime,
            question: MSG.GAME.QUESTION || prev.question,
          }))
        }
        break

      case 'STOP':
        if (MSG?.GAME) {
          setGameState(prev => ({
            ...prev,
            phase: 'STOPPED',
            question: MSG.GAME.QUESTION || prev.question,
          }))
        } else {
          setGameState(prev => ({ ...prev, phase: 'STOPPED' }))
        }
        break

      case 'PAUSE':
        setGameState(prev => ({ ...prev, phase: 'PAUSED' }))
        break

      case 'CONTINUE':
        setGameState(prev => ({ ...prev, phase: 'STARTED' }))
        break

      case 'BUMPER':
        if (MSG?.teams !== undefined) setTeams(MSG.teams ?? {})
        if (MSG?.bumpers !== undefined) setBumpers(MSG.bumpers ?? {})
        break

      case 'CATEGORIES_CHANGED':
        // #285 (contrat websocket-actions.md §CATEGORIES_CHANGED) : liste complète résolue + nature du changement.
        if (Array.isArray(MSG?.CATEGORIES)) {
          setCategoriesPush({ categories: MSG.CATEGORIES, change: MSG.CHANGE ?? null, ts: MSG.TS ?? Date.now() })
        }
        break

      case 'QUESTIONS':
        console.log('[WS] QUESTIONS handler - MSG:', MSG, 'FSINFO:', FSINFO)
        if (MSG) {
          const questionsMap = {}
          Object.entries(MSG).forEach(([key, value]) => {
            if (key !== 'FSINFO' && value?.ID) {
              questionsMap[value.ID] = value
            }
          })
          console.log('[WS] Parsed questions:', questionsMap)
          setQuestions(questionsMap)
        }
        if (FSINFO) setFsInfo(FSINFO)
        if (VERSION) setVersion(VERSION)
        break

      case 'READY':
        setGameState(prev => ({
          ...prev,
          phase: 'READY',
          question: MSG?.QUESTION || prev.question,
        }))
        break

      case 'REVEAL':
        setGameState(prev => ({ ...prev, phase: 'REVEALED' }))
        break

      case 'REMOTE':
        console.log('[WS] REMOTE handler - MSG.GAME:', MSG?.GAME)
        if (MSG?.GAME?.REMOTE) {
          console.log('[WS] Setting remote to:', MSG.GAME.REMOTE)
          setGameState(prev => ({ ...prev, remote: MSG.GAME.REMOTE }))
        }
        if (MSG?.teams !== undefined) setTeams(MSG.teams ?? {})
        if (MSG?.bumpers !== undefined) setBumpers(MSG.bumpers ?? {})
        break

      case 'CLIENTS':
        if (MSG) {
          setClientCounts({
            admin: MSG.ADMIN_COUNT ?? 0,
            tv: MSG.TV_COUNT ?? 0,
            vplayer: MSG.VPLAYER_COUNT ?? 0,
            // Compteur brut de sockets buzzer WS (informationnel — le X/Y participants
            // affiché en Navbar se calcule côté client depuis `bumpers`, pas ce champ).
            buzzerWs: MSG.BUZZER_WS_COUNT ?? 0,
            // #155 (F3/B2) — interfaces animateur connectées.
            anim: MSG.ANIM_COUNT ?? 0,
          })
        }
        break

      case 'NEXT_QUESTION':
        // #155/#156 (B5/F4) — payload vide (pas d'ID) = plus aucune question
        // jouable, contrat §NEXT_QUESTION. `null` dans les deux cas (jamais
        // reçu / explicitement vide) : AnimPage n'a pas besoin de distinguer.
        setNextQuestion(MSG?.ID ? MSG : null)
        // #166 (F1) — CURRENT_POSITION/TOTAL_QUESTIONS décrivent la question
        // COURANTE et le quiz, pas la suivante : mis à jour indépendamment de
        // la ligne ci-dessus, même quand MSG.ID est absent (fin de quiz).
        setQuestionPosition({
          position: MSG?.CURRENT_POSITION ?? 0,
          total: MSG?.TOTAL_QUESTIONS ?? 0,
        })
        break

      case 'AWARDED_TEAMS': {
        // #170 (F1) — projection serveur des équipes déjà créditées pour la
        // question courante, contrat §AWARDED_TEAMS. Garde anti-obsolescence :
        // un payload qui ne correspond plus à la question affichée localement
        // (changement de question entre l'émission et la réception) est
        // ignoré plutôt qu'appliqué — sinon une réponse de la question
        // PRÉCÉDENTE pourrait verrouiller (ou, pire, réinitialiser) le
        // verrouillage de la question qui vient de démarrer. `""` et
        // `null`/`undefined` sont équivalents ("aucune question").
        const msgQuestionId = MSG?.QUESTION_ID || null
        if (msgQuestionId !== (currentQuestionIdRef.current || null)) break
        const map = {}
        ;(MSG?.TEAMS || []).forEach((entry) => {
          if (!entry?.TEAM) return
          map[entry.TEAM] = { POINTS: entry.POINTS, TIMESTAMP: entry.TIMESTAMP, ...(entry.TEAM_LEVEL !== undefined ? { TEAM_LEVEL: entry.TEAM_LEVEL === true } : {}) }
        })
        // Tableau vide ([]) -> map vide ({}) : c'est la réinitialisation
        // "payload vide" demandée par F1, sans cas particulier à écrire.
        setAwardedTeams(map)
        const players = {}
        ;(MSG?.PLAYERS || []).forEach((entry) => {
          if (!entry?.ID) return
          players[entry.ID] = { POINTS: entry.POINTS, TIMESTAMP: entry.TIMESTAMP, TEAM: entry.TEAM }
        })
        setAwardedPlayers(players)
        break
      }

      case 'CREDIT_POINTS':
        // MAJEUR-1 — contrepartie serveur→client de SET_CREDIT_POINTS,
        // contrat §CREDIT_POINTS. Toujours un entier (0 = rien à créditer).
        setCreditPoints(MSG?.POINTS ?? 0)
        break

      case 'PICTO_WORD':
        setPictoWord({ WORD: MSG?.WORD || '', CATEGORY: MSG?.CATEGORY || '', EPOCH: MSG?.EPOCH ?? 0 })
        break

      case 'PICTO_ERROR':
        setPictoError(prev => ({ CODE: MSG?.CODE || '', MESSAGE: MSG?.MESSAGE || '', SEQ: (prev?.SEQ || 0) + 1 }))
        break

      case 'PICTO_STROKES':
        // Trame relayée (TV, admin, anim) : un trou de SEQ demande la feuille entière (contrat §8.5).
        if (pictoCanvasStoreRef.current.applyFrame(MSG) === 'gap' && wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ ACTION: 'PICTO_CANVAS_SYNC', MSG: {} }))
        }
        break

      case 'PICTO_CANVAS':
        pictoCanvasStoreRef.current.applyCanvas(MSG)
        break

      case 'ROUE_ERROR':
        setRoueError(prev => ({ CODE: MSG?.CODE || '', MESSAGE: MSG?.MESSAGE || '', SEQ: (prev?.SEQ || 0) + 1 }))
        break

      case 'RAFALE_ANSWER':
        // RAFALE (v8.0.0, #16/#107, contrat rafale.md §2.3/§5.2) — réponse
        // attendue de la question courante. Diffusée à admin+anim
        // uniquement (BroadcastToTypes côté serveur) : ce case ne s'exécute
        // donc jamais côté /ws/tv ou /ws/player en pratique, mais reste
        // inoffensif si un serveur mal configuré l'envoyait quand même —
        // rafaleAnswer n'est JAMAIS lu par PlayerDisplay.jsx.
        // NEXT (#202, contrat §13.3) — pré-tirage de la question suivante,
        // même canal admin+anim, mêmes garanties de confidentialité que
        // ANSWER ci-dessus. `MSG.NEXT ?? null` (pas de `|| null` : un objet
        // NEXT valide ne doit jamais être confondu avec une valeur falsy).
        // `null` est une information à part entière (§13.3 : "aucune
        // question suivante"), jamais une absence — donc pas de repli sur
        // un état précédent.
        if (MSG?.ID) {
          setRafaleAnswer({ ID: MSG.ID, ANSWER: MSG.ANSWER || '', NEXT: MSG.NEXT ?? null })
        }
        break

      case 'RAFALE_TICK':
        // RAFALE (v8.0.0, #16/#107, contrat rafale.md §5.2) — décompte
        // léger du timer de QUESTION (~3s), distinct du timer de MANCHE
        // (UPDATE_TIMER/CURRENT_TIME, inchangé). Ne réémet jamais tout
        // GameState — un seul champ mis à jour ici.
        //
        // 🔴 C1 (#217, retour QUALIF v9.0.0.4) — `MOTION_CARD_ID` (CardScope,
        // contrat rafale.md §5.2, déjà livré côté serveur Batch 1) scope ce
        // tick à une carte RAFALE active plutôt qu'à la manche classique.
        // Cause du "chrono figé" : ce handler patchait TOUJOURS le champ
        // global `RAFALE_QUESTION_TIME`, jamais `MEMOTION_ACTIVE.STATE` —
        // `getTypeState` (utils/typeState.js) lit EXCLUSIVEMENT ce dernier en
        // hôte carte, donc un tick de carte n'était simplement jamais vu.
        // ❌ Ne PAS patcher les deux emplacements pour un même tick (anti-motif
        // déjà corrigé en `caae3d49` pendant #217) : `MOTION_CARD_ID` présent
        // ⇒ SEUL `MEMOTION_ACTIVE.STATE` bouge, le champ global reste
        // intact ; absent ⇒ SEUL le champ global bouge, comme avant.
        // Garde-fou CARD_ID : un tick scopé sur une carte qui n'est plus
        // l'active courante (transition en cours) est ignoré plutôt
        // qu'appliqué à l'état d'une autre carte — même discipline que
        // `getTypeState`.
        setGameState(prev => {
          if (MSG?.MOTION_CARD_ID) {
            if (prev.MEMOTION_ACTIVE?.CARD_ID !== MSG.MOTION_CARD_ID) return prev
            return {
              ...prev,
              MEMOTION_ACTIVE: {
                ...prev.MEMOTION_ACTIVE,
                STATE: { ...prev.MEMOTION_ACTIVE.STATE, RAFALE_QUESTION_TIME: MSG.QUESTION_TIME },
              },
            }
          }
          return {
            ...prev,
            RAFALE_QUESTION_TIME: MSG?.QUESTION_TIME ?? prev.RAFALE_QUESTION_TIME,
          }
        })
        break

      case 'REGIE_MESSAGE':
        // #167 (F1) — état dérivé EXCLUSIVEMENT du serveur (F3b) : aucun
        // champ n'a omitempty côté Go (contrat), donc MSG porte toujours les
        // 4 champs — pas de repli sur `prev` ici, contrairement à la plupart
        // des autres handlers de ce switch.
        if (MSG) {
          setRegieMessage({
            ACTIVE: MSG.ACTIVE === true,
            TEXT: MSG.TEXT || '',
            SENT_AT: MSG.SENT_AT || 0,
            CLEARED_BY: MSG.CLEARED_BY || '',
          })
        }
        break

      case 'BACKGROUND_CHANGE':
        if (MSG?.INDEX !== undefined) {
          setGameState(prev => ({
            ...prev,
            currentBackgroundIndex: MSG.INDEX,
          }))
        }
        break

      case 'QCM_HINT':
        // A QCM answer was invalidated - append to the list
        if (MSG?.COLOR) {
          console.log('[WS] QCM_HINT: invalidated color:', MSG.COLOR, 'remaining:', MSG.REMAINING)
          setGameState(prev => ({
            ...prev,
            qcmInvalidated: [...prev.qcmInvalidated, MSG.COLOR],
          }))
        }
        break

      case 'SHOW_QR_CODE':
        console.log('[WS] SHOW_QR_CODE received')
        setGameState(prev => ({
          ...prev,
          showQRCode: true,
          enrollmentActive: true,
        }))
        break

      case 'HIDE_QR_CODE':
        console.log('[WS] HIDE_QR_CODE received')
        setGameState(prev => ({
          ...prev,
          showQRCode: false,
          enrollmentActive: false,
        }))
        break

      case 'PLAYER_CONNECTED':
        console.log('[WS] PLAYER_CONNECTED:', redactToken(MSG)) // #319 : jamais le jeton dans la console
        // Fix R1 (#109) : capturer l'ID renvoyé par le serveur pour le
        // renvoyer à la reconnexion (lookup par ID côté backend, plus par nom).
        // #319 : ID et jeton de session (contrat vplayer-session.md §5) s'écrivent ENSEMBLE, sous la MÊME condition (règle d'onglet,
        // #246 F-ID : le localStorage est partagé, on n'écrit que si l'ID stocké est vide ou celui de cette réponse). Jamais
        // {ID neuf, jeton d'une autre place} (→ INVALID_SESSION à la reconnexion). Sans jeton dans la réponse (serveur
        // antérieur), le jeton déjà stocké pour ce même ID est conservé. Jamais journalisé.
        if (MSG?.ID) {
          const storedId = localStorage.getItem('vplayer_id')
          if (!storedId || storedId === MSG.ID) {
            localStorage.setItem('vplayer_id', MSG.ID)
            if (MSG.TOKEN) localStorage.setItem('vplayer_token', MSG.TOKEN)
          }
        }
        setPlayerConnectStatus({ status: 'connected', id: MSG?.ID, name: MSG?.NAME })
        // Player successfully enrolled - state will be updated via UPDATE message
        break

      case 'TEAM_POINTS_BATCH_RESULT':
        setTeamPointsBatchResult({
          status: MSG?.STATUS,
          reason: MSG?.REASON,
          questionId: MSG?.QUESTION_ID,
          applied: (MSG?.APPLIED || []).map((e) => ({ team: e.TEAM, points: e.POINTS })),
          skipped: (MSG?.SKIPPED || []).map((e) => ({ team: e.TEAM, reason: e.REASON })),
          teams: MSG?.TEAMS || [],
        })
        break

      case 'ROUNDS_UPDATE_RESULT':
        setRoundsUpdateResult({
          status: MSG?.STATUS,
          reason: MSG?.REASON,
          rounds: (MSG?.ROUNDS || []).map((r) => ({ id: r.ID, name: r.NAME })),
          createdEntractes: (MSG?.CREATED_ENTRACTES || []).map((c) => ({ roundId: c.ROUND_ID, startId: c.START_ID, endId: c.END_ID })),
          deletedQuestions: MSG?.DELETED_QUESTIONS || [],
          questions: MSG?.QUESTIONS || [],
        })
        break

      case 'BUMPER_POINTS_BATCH_RESULT':
        setBumperPointsBatchResult({
          status: MSG?.STATUS,
          reason: MSG?.REASON,
          questionId: MSG?.QUESTION_ID,
          applied: (MSG?.APPLIED || []).map((e) => ({ id: e.ID, points: e.POINTS })),
          skipped: (MSG?.SKIPPED || []).map((e) => ({ id: e.ID, reason: e.REASON })),
          players: MSG?.PLAYERS || [],
        })
        break

      case 'NEW_GAME_REFUSED':
        setNewGameRefused({ reason: MSG?.REASON })
        break

      case 'TEAMS_UPDATE_REFUSED':
        setTeamsUpdateRefused({ reason: MSG?.REASON, teams: MSG?.TEAMS || [] })
        break

      case 'PLAYER_REJECTED':
        console.log('[WS] PLAYER_REJECTED:', MSG?.REASON)
        setPlayerConnectStatus({ status: 'rejected', reason: MSG?.REASON })
        break

      case 'PLAYER_EVICTED':
        // #120 — notification ciblée : ce bumper vient d'être supprimé côté
        // serveur (animateur, ou purge NEW_GAME). Contrairement à l'absence
        // d'un bumper dans un roster, cette action fait autorité à elle seule.
        console.log('[WS] PLAYER_EVICTED:', MSG?.REASON)
        setPlayerEvictedStatus({ reason: MSG?.REASON })
        break

      case 'ARDOISE_FINAL_ACK':
        setArdoiseFinalAck({ questionId: MSG?.QUESTION_ID, hash: MSG?.HASH })
        break

      case 'FLIP_MEMORY_CARD_ACK':
        setFlipMemoryCardAck({
          flipId: MSG?.FLIP_ID,
          cardId: MSG?.CARD_ID,
          motionCardId: MSG?.MOTION_CARD_ID ?? '',
          status: MSG?.STATUS,
          reason: MSG?.REASON ?? '',
          duplicate: !!MSG?.DUPLICATE,
        })
        break

      case 'REVEAL_REFUSED':
        setRevealRefused({
          reason: MSG?.REASON,
          pending: (MSG?.PENDING || []).map((p) => ({ team: p.TEAM, offline: !!p.OFFLINE })),
        })
        break

      case 'PLAYER_ASSIGNED':
        console.log('[WS] PLAYER_ASSIGNED:', MSG)
        // Player assigned to team - state will be updated via UPDATE message
        break

      case 'ENROLLMENT_UPDATE':
        console.log('[WS] ENROLLMENT_UPDATE:', MSG)
        if (MSG) {
          setGameState(prev => ({
            ...prev,
            virtualPlayerCount: MSG.VIRTUAL_PLAYER_COUNT ?? prev.virtualPlayerCount,
            virtualPlayerLimit: MSG.VIRTUAL_PLAYER_LIMIT ?? prev.virtualPlayerLimit,
            enrollmentActive: MSG.ENROLLMENT_ACTIVE ?? prev.enrollmentActive,
          }))
        }
        break

      case 'CONFIG_UPDATE':
        console.log('[WS] CONFIG_UPDATE:', MSG)
        setGameState(prev => {
          const updates = {}
          if (MSG?.neon_effect !== undefined) updates.neonEffect = MSG.neon_effect
          if (MSG?.default_question_image_is_custom !== undefined) updates.defaultQuestionImageIsCustom = MSG.default_question_image_is_custom
          if (MSG?.new_game_backgrounds !== undefined) updates.newGameBackgrounds = MSG.new_game_backgrounds ?? []
          return Object.keys(updates).length > 0 ? { ...prev, ...updates } : prev
        })
        break

      case 'LOG_HISTORY':
        // Receive full log history on subscription
        if (MSG?.entries) {
          setLogs(MSG.entries)
          if (logCallbackRef.current) {
            MSG.entries.forEach(entry => logCallbackRef.current(entry))
          }
        }
        break

      case 'LOG_ENTRY':
        // Receive a single new log entry
        if (MSG) {
          setLogs(prev => [...prev, MSG])
          if (logCallbackRef.current) {
            logCallbackRef.current(MSG)
          }
        }
        break

      case 'FIRMWARE_VERSION':
        // Received after firmware upload: update firmware info for all clients
        if (MSG) {
          console.log('[WS] FIRMWARE_VERSION:', MSG)
          setFirmwareInfo({
            VERSION: MSG.VERSION,
            FILENAME: MSG.FILENAME,
            SIZE: MSG.SIZE,
            EXISTS: MSG.EXISTS,
            IS_MERGED: MSG.IS_MERGED === true,
            EMBEDDED_VERSION: MSG.EMBEDDED_VERSION || '',
          })
        }
        break

      case 'HEARTBEAT':
        // #118 (F1, R6) — pas d'état de jeu à mettre à jour : l'arrivée du
        // message elle-même a déjà réarmé lastMessageAtRef (dans onmessage,
        // avant ce switch). La cadence annoncée est retenue ici, pour que le
        // repli intermédiaire reste dérivé de la valeur réelle du ticker
        // serveur plutôt que d'une constante indépendante.
        if (MSG?.INTERVAL_MS) heartbeatIntervalMsRef.current = MSG.INTERVAL_MS
        // #130 — seuil de liaison morte transmis en valeur ABSOLUE (chemin
        // nominal, contrat liveness-timing.md §3). Garde de robustesse
        // obligatoire (R3, plan #130) : une valeur non numérique, nulle,
        // négative, ou strictement inférieure à la cadence INTERVAL_MS de CE
        // MÊME message est ignorée — un seuil sous la cadence de battement
        // provoquerait une boucle de reconnexion permanente (le socket
        // serait fermé avant même que le prochain battement normal ait une
        // chance d'arriver). Sur valeur invalide/absente, on NE RÉINITIALISE
        // PAS deadLinkTimeoutMsRef : on conserve la dernière valeur valide
        // connue (ou `null`, jamais reçue) plutôt que de faire flapper le
        // seuil sur un message isolé aberrant — voir la boucle de
        // surveillance ci-dessus pour la cascade de repli complète.
        {
          const deadLinkTimeoutMs = MSG?.DEAD_LINK_TIMEOUT_MS
          const currentIntervalMs = heartbeatIntervalMsRef.current || FALLBACK_HEARTBEAT_INTERVAL_MS
          if (
            typeof deadLinkTimeoutMs === 'number' &&
            Number.isFinite(deadLinkTimeoutMs) &&
            deadLinkTimeoutMs > 0 &&
            deadLinkTimeoutMs >= currentIntervalMs
          ) {
            deadLinkTimeoutMsRef.current = deadLinkTimeoutMs
          }
        }
        break

      case 'AI_GENERATION_PROGRESS':
        // #137 — progression du job de génération IA en tâche de fond
        // (contract ai-multi-provider.md §10). Un seul job global : ce
        // message écrase l'état précédent sans le fusionner (STATE fait
        // autorité). Émis après chaque lot ET à la connexion si un job est
        // déjà en cours — c'est ce second cas qui permet le ré-attachement
        // après un rechargement de page (AIGenerateModal lit `aiJob` au
        // montage, pas de reconstruction d'état côté client).
        if (MSG) {
          setAiJob({
            jobId: MSG.JOB_ID,
            state: MSG.STATE,
            batchesDone: MSG.BATCHES_DONE ?? 0,
            batchesTotal: MSG.BATCHES_TOTAL ?? 0,
            createdCount: MSG.CREATED_COUNT ?? 0,
            skippedCount: MSG.SKIPPED_COUNT ?? 0,
            errorCode: MSG.ERROR_CODE || '',
            // issue #142 — détail assaini du message d'erreur provider,
            // présent uniquement quand STATE=FAILED (omitempty côté serveur,
            // absent et non '' sur les autres états — || '' couvre les deux).
            errorMessage: MSG.ERROR_MESSAGE || '',
            provider: MSG.PROVIDER || '',
            // #203 (v8.1.0) — TARGET distingue le chemin Quiz (générateur
            // historique) du chemin Rafale (contract rafale-ai-generation.md
            // §6) : additif/rétrocompatible, absent (serveur antérieur à
            // #203) ⇒ "QUIZ". Consommé par AIJobModalShell pour ignorer tout
            // job dont la cible diffère de la modale qui l'observe.
            target: MSG.TARGET || 'QUIZ',
          })
        }
        break

      default:
        console.log('Unknown action:', ACTION)
    }
  }, [])

  // #149 — renvoie désormais un booléen (true = effectivement envoyé sur un
  // socket ouvert) pour permettre aux appelants qui font une mise à jour
  // optimiste locale (ex: QuestionsPage.jsx handleShuffleQuestions) de
  // détecter synchroniquement l'échec réseau et revenir à l'état antérieur.
  // Tous les appelants existants ignoraient déjà la valeur de retour (void) —
  // changement additif, non cassant.
  const sendMessage = useCallback((action, msg = {}) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const message = JSON.stringify({ ACTION: action, MSG: msg })
      if (action !== 'PICTO_STROKES') console.log('[WS] Sending:', action, redactToken(msg)) // exclue : une trame toutes les 60 ms (picto.md §8.5)
      wsRef.current.send(message)
      return true
    } else {
      console.error('WebSocket is not connected')
      // #246 : envoi abandonné pendant une coupure (hors traces elles-mêmes) —
      // rapporté dans `WS_GAP.DETAIL.DROPPED_SENDS` à la reconnexion.
      if (action !== 'CLIENT_TRACE') droppedSendsRef.current += 1
      return false
    }
  }, [])

  // #246 (F-LOG) — trace de diagnostic vers le journal serveur
  // (contracts/websocket-actions.md §CLIENT_TRACE). Sans effet sur le jeu ;
  // jamais comptée comme envoi abandonné.
  const sendClientTrace = useCallback((kind, extra = {}) => {
    return sendMessage('CLIENT_TRACE', { KIND: kind, AT: Date.now(), ...extra })
  }, [sendMessage])

  // Game actions
  const startGame = useCallback((delay, points) => {
    sendMessage('START', { DELAY: delay, POINTS: points })
  }, [sendMessage])

  const stopGame = useCallback(() => {
    sendMessage('STOP', {})
  }, [sendMessage])

  const pauseGame = useCallback(() => {
    sendMessage('PAUSE', {})
  }, [sendMessage])

  const continueGame = useCallback(() => {
    sendMessage('CONTINUE', {})
  }, [sendMessage])

  const revealAnswer = useCallback((force) => {
    // #246 : `force === true` strict (jamais un événement de clic passé tel quel)
    sendMessage('REVEAL', force === true ? { FORCE: true } : {})
  }, [sendMessage])

  const selectQuestion = useCallback((questionId) => {
    sendMessage('READY', { QUESTION: questionId })
  }, [sendMessage])

  const setRemoteDisplay = useCallback((display) => {
    sendMessage('REMOTE', { REMOTE: display })
  }, [sendMessage])

  const updateConfig = useCallback((config) => {
    sendMessage('UPDATE', config)
  }, [sendMessage])

  const deleteQuestion = useCallback((questionId) => {
    sendMessage('DELETE', { ID: questionId })
  }, [sendMessage])

  // #252 : `options.display === false` = correction cachée (champ DISPLAY:false, aucun effet
  // public). Absent / autre = comportement v11.1 (aucun champ DISPLAY envoyé).
  const setBumperPoints = useCallback((bumperMac, points, options) => {
    const msg = { ID: bumperMac, POINTS: points }
    if (options?.display === false) msg.DISPLAY = false
    return sendMessage('BUMPER_POINTS', msg)
  }, [sendMessage])

  const setTeamPoints = useCallback((teamName, points, options) => {
    const msg = { TEAM: teamName, POINTS: points }
    if (options?.display === false) msg.DISPLAY = false
    return sendMessage('TEAM_POINTS', msg)
  }, [sendMessage])

  // #219 (v11.1) — un des trois gestes de conduite sur le média sonore de la
  // question courante (contrat websocket-actions.md §QUESTION_SOUND).
  // `command` : 'PLAY' (Rejouer) | 'PAUSE' | 'RESUME' | 'STOP'. Sans effet
  // côté serveur si la question courante ne porte pas de son — cette
  // fonction n'a donc pas besoin de le vérifier elle-même.
  const questionSound = useCallback((command) => {
    sendMessage('QUESTION_SOUND', { COMMAND: command })
  }, [sendMessage])

  // #167 (F1) — envoi/effacement de la consigne régie. Validation (trim,
  // troncature 140 runes, garde d'idempotence) intégralement côté serveur
  // (contrat §REGIE_MESSAGE_SEND règles 1-4) : ces wrappers transmettent le
  // texte brut tel quel, sans logique dupliquée ici.
  const sendRegieMessage = useCallback((text) => {
    sendMessage('REGIE_MESSAGE_SEND', { TEXT: text })
  }, [sendMessage])

  const clearRegieMessage = useCallback(() => {
    sendMessage('REGIE_MESSAGE_CLEAR', {})
  }, [sendMessage])

  // #123 (F1) — action dédiée pour supprimer un joueur/buzzer. Avant ce fix,
  // TeamsPage.jsx supprimait un bumper via `updateConfig({ bumpers })` — un
  // simple UPDATE de configuration, sans notification. `DELETE_BUMPER` est le
  // seul chemin qui déclenche `PLAYER_EVICTED { PLAYER_REMOVED }` côté
  // serveur pour le VJoueur concerné (handleDeleteBumper, #120).
  const deleteBumper = useCallback((bumperId) => {
    sendMessage('DELETE_BUMPER', { ID: bumperId })
  }, [sendMessage])

  // #122 (F1) — reprise de place assistée : autorise une reprise à usage
  // unique du bumper (score, équipe et historique conservés) au prochain
  // PLAYER_CONNECT sans ID portant ce nom. N'agit que sur une fiche marquée
  // RECLAIM_REQUESTED — voir TeamsPage.jsx.
  const releaseBumperName = useCallback((bumperId) => {
    sendMessage('RELEASE_BUMPER_NAME', { ID: bumperId })
  }, [sendMessage])

  const setClientType = useCallback((type) => {
    sendMessage('SET_CLIENT_TYPE', { TYPE: type })
  }, [sendMessage])

  // Debug: Force transition to READY state (skips PREPARE/PONG wait)
  const forceReady = useCallback(() => {
    sendMessage('FORCE_READY', {})
  }, [sendMessage])

  // Debug: Simulate a button press from a buzzer (for testing)
  const simulateButton = useCallback((bumperMac, button = 'A') => {
    sendMessage('BUTTON', { ID: bumperMac, button })
  }, [sendMessage])

  // Debug: Simulate a PONG response from a buzzer (for testing in PREPARE state)
  const simulatePong = useCallback((bumperMac) => {
    sendMessage('PONG', { ID: bumperMac })
  }, [sendMessage])

  // Memory game: Flip a card. `motionCardId` (#187, v7.1.0) porte la portée
  // de carte (`CardScope`, contrat question-types.md §9) quand le flip
  // s'applique à une carte MEMOTION active — absent (undefined) hors manche
  // MEMOTION, comportement inchangé (contrat websocket-actions.md,
  // FLIP_MEMORY_CARD : "absent hors manche MEMOTION ⇒ comportement actuel").
  //
  // 🔴 FIX bug QUALIF cycle 7 (#187) — `playerId` (payload.ID) était omis
  // depuis la toute première version de cette fonction. Sans conséquence
  // tant que le serveur n'exécutait aucune vérification de tour (avant le
  // cycle 4), mais devenu bloquant depuis : `handleFlipMemoryCard`
  // (cmd/server/main.go) résout l'émetteur vplayer par un motif 3 passes
  // (payload.ID → msg.ID → clientID, même motif qu'ARDOISE_INPUT/
  // VPLAYER_QCM_ANSWER) — le 3e repli (clientID direct) est documenté côté
  // serveur comme NE correspondant PAS à la clé du bumper pour un VJoueur
  // ("clientID fallback (IP:port — may not match bumper key for VPlayers)").
  // Sans `ID` explicite, la résolution échouait TOUJOURS pour un VJoueur —
  // `bumper == nil` → tout flip VJoueur était ignoré silencieusement, quelle
  // que soit l'équipe. `playerId` doit venir de `bumper.id` côté appelant
  // (VPlayerPage.jsx via PlayerDisplay.jsx, prop `playerId`) — absent pour
  // tv/anim, qui n'ont pas de bumper et pour qui le serveur ne vérifie de
  // toute façon aucun tour (clientType != vplayer).
  // #248 (lot 5b) — `flipId` optionnel : identifiant unique par geste (1-64 [A-Za-z0-9_-]), identique à
  // chaque renvoi ; rend le retournement idempotent et déclenche FLIP_MEMORY_CARD_ACK. Absent/vide ⇒
  // aucune clé FLIP_ID (comportement inchangé : tv, anim, geste hors tour, ancien serveur).
  const flipMemoryCard = useCallback((cardId, motionCardId, playerId, flipId) => {
    const msg = { CARD_ID: cardId }
    if (motionCardId) msg.MOTION_CARD_ID = motionCardId
    if (playerId) msg.ID = playerId
    if (flipId) msg.FLIP_ID = flipId
    sendMessage('FLIP_MEMORY_CARD', msg)
  }, [sendMessage])

  // MEMOTION: Select a card from the grid (admin preview mode)
  const selectMotionCard = useCallback((cardId) => {
    sendMessage('MEMOTION_SELECT', { CARD_ID: cardId })
  }, [sendMessage])

  // MEMOTION (#160/F2) — flip la carte sélectionnée (SELECTED -> QUESTION),
  // sur le modèle exact de selectMotionCard ci-dessus.
  const flipMotionCard = useCallback(() => {
    sendMessage('MEMOTION_FLIP', {})
  }, [sendMessage])

  // MEMOTION (#160/F2) — coupe le chrono de la carte en cours (reste en
  // QUESTION).
  const stopMotionTimer = useCallback(() => {
    sendMessage('MEMOTION_STOP_TIMER', {})
  }, [sendMessage])

  // MEMOTION (#160/F2) — révèle la réponse de la carte en cours
  // (QUESTION -> REVEAL).
  const revealMotionCard = useCallback(() => {
    sendMessage('MEMOTION_REVEAL', {})
  }, [sendMessage])

  // MEMOTION (#160/F2) — clôt la carte en cours (retour à GRID), avec ou
  // sans équipe gagnante. CARD_ID doit toujours être renseigné (même pour
  // "annuler"/"sans vainqueur") — le moteur le compare à MEMOTION_SELECTED.
  // RAFALE_PICTO (v13.1.0, #318, picto.md §17.5) — « Trouvé » et « Passer » : admin et anim SEULEMENT (aucune action
  // vplayer : le dessinateur annonce la passe à voix haute). `EPOCH` = époque du mot affiché (PICTO_CANVAS_EPOCH) :
  // une action d'une autre époque est refusée (STALE_WORD), ce qui évite qu'un double geste admin ‖ anim fasse
  // avancer de deux mots.
  const pictoFound = useCallback((epoch) => {
    sendMessage('PICTO_FOUND', epoch === undefined || epoch === null ? {} : { EPOCH: epoch })
  }, [sendMessage])
  const pictoPass = useCallback((epoch) => {
    sendMessage('PICTO_PASS', { EPOCH: epoch })
  }, [sendMessage])

  // INTRUS (v14.0.0, #332, intrus.md §7.1) — équipes participantes (admin), désignation d'une proposition
  // (TV aperçu / VPlayer / anim, avec SEQ = INTRUS_LAST_RESULT.SEQ vu au toucher, rév. 8). Plus de « Continuer ». Le serveur est seule autorité.
  const intrusSetTeams = useCallback((teams) => {
    sendMessage('INTRUS_SET_TEAMS', { TEAMS: teams })
  }, [sendMessage])
  const intrusSelect = useCallback((itemId, seq = 0) => {
    sendMessage('INTRUS_SELECT', { ID: itemId, SEQ: seq })
  }, [sendMessage])

  const doneMotionCard = useCallback((cardId, winnerTeam = '') => {
    sendMessage('MEMOTION_DONE', { CARD_ID: cardId, WINNER_TEAM: winnerTeam })
  }, [sendMessage])

  // RAFALE (v8.0.0, #16/#107, contrat rafale.md §5.1) — juge la réponse de
  // la question courante. Sans payload pour la manche classique (§5.1) : le
  // serveur connaît déjà la question active (RAFALE_CURRENT_QUESTION) et
  // l'équipe qui répond (RAFALE_CURRENT_TEAM), même discipline que
  // MEMOTION_FLIP/REVEAL ci-dessus. `admin`+`anim` uniquement (contrat
  // §5.1) — sans effet ailleurs si appelé (le serveur rejetterait via
  // l'allow-list entrante).
  //
  // `motionCardId` (#217, milestone v9.0.0) — porte la portée de carte
  // (`CardScope`, contrat rafale.md §14.5, même motif EXACT que
  // `flipMemoryCard`/`MOTION_CARD_ID` ci-dessus, #187) quand la question jugée
  // appartient à une carte RAFALE active — absent (undefined) hors carte,
  // comportement inchangé pour la manche classique.
  const rafaleValidate = useCallback((motionCardId) => {
    const msg = {}
    // Garde stricte : un handler branché tel quel sur onClick recevrait l'événement React (circulaire ⇒ JSON.stringify jette)
    if (typeof motionCardId === 'string' && motionCardId) msg.MOTION_CARD_ID = motionCardId
    sendMessage('RAFALE_VALIDATE', msg)
  }, [sendMessage])

  const rafaleInvalidate = useCallback((motionCardId) => {
    const msg = {}
    // Garde stricte : un handler branché tel quel sur onClick recevrait l'événement React (circulaire ⇒ JSON.stringify jette)
    if (typeof motionCardId === 'string' && motionCardId) msg.MOTION_CARD_ID = motionCardId
    sendMessage('RAFALE_INVALIDATE', msg)
  }, [sendMessage])

  // RAFALE (v8.0.0, #16/#199, contrat rafale.md §5.1) — équipes
  // participantes et ordre de passage (modes multi-équipes, Phase 3).
  // Câblé ici par anticipation du contrat (même patron que les autres
  // actions RAFALE) ; aucun appelant en Phase 2 (#107, mode SOLO).
  const rafaleSetTeams = useCallback((teamNames) => {
    sendMessage('RAFALE_SET_TEAMS', { TEAMS: teamNames })
  }, [sendMessage])

  // ENTRACTE (v6.5.2, #119) — commande explicite portant l'état voulu (pas un
  // toggle, D3 du plan) : admin uniquement, le libellé du bouton se dérive
  // côté client de gameState.entracte, aucun état de bouton côté serveur.
  const setEntracte = useCallback((active) => {
    sendMessage('ENTRACTE_SET', { ACTIVE: active })
  }, [sendMessage])

  // ENTRACTE (#119, corrections C1/C4) — enregistre la configuration du
  // panneau (propriété de la partie, éditée depuis QuestionsPage.jsx).
  // Action dédiée UPDATE_ENTRACTE_CONFIG, distincte d'UPDATE_QUIZ_META — deux
  // formulaires séparés, chacun propriétaire de ses champs (contrat
  // websocket-actions.md). Toujours le formulaire complet (pas de champs
  // optionnels à omettre comme updateQuizMeta) : cfg porte les 6 champs.
  // Accepté par le serveur même pendant un entracte actif (C4) — l'action
  // écrit ENTRACTE_CONFIG_SAVED, sans rafraîchir le panneau déjà diffusé.
  const updateEntracteConfig = useCallback((cfg) => {
    sendMessage('UPDATE_ENTRACTE_CONFIG', {
      TITLE: cfg.TITLE,
      SUBTITLE: cfg.SUBTITLE,
      PANEL_SIZE: cfg.PANEL_SIZE,
      ANIM_PERIOD: cfg.ANIM_PERIOD,
      ANIM_INTENSITY: cfg.ANIM_INTENSITY,
      TRANSITION_MS: cfg.TRANSITION_MS,
    })
  }, [sendMessage])

  // VPlayer enrollment: Show QR code
  const showQRCode = useCallback(() => {
    sendMessage('SHOW_QR_CODE', {})
  }, [sendMessage])

  // VPlayer enrollment: Hide QR code
  const hideQRCode = useCallback(() => {
    sendMessage('HIDE_QR_CODE', {})
  }, [sendMessage])

  // VPlayer enrollment: Connect as virtual player
  const connectVirtualPlayer = useCallback((name) => {
    sendMessage('PLAYER_CONNECT', { NAME: name })
  }, [sendMessage])

  // VPlayer enrollment: Set virtual player limit
  const setVirtualPlayerLimit = useCallback((limit) => {
    sendMessage('SET_VIRTUAL_PLAYER_LIMIT', { LIMIT: limit })
  }, [sendMessage])

  // VPlayer enrollment: consume the last PLAYER_CONNECTED/PLAYER_REJECTED
  // result once handled by the caller (EnrollPage) — avoids re-triggering
  // the same navigation/error on every re-render (fix R1 #109).
  const clearPlayerConnectStatus = useCallback(() => {
    setPlayerConnectStatus(null)
  }, [])

  // #120 — consommer le dernier PLAYER_EVICTED une fois traité par
  // VPlayerPage, même logique que clearPlayerConnectStatus ci-dessus.
  const clearPlayerEvictedStatus = useCallback(() => {
    setPlayerEvictedStatus(null)
  }, [])

  // #244/#251 — attribution groupée après le REVEAL. `entries` = [{ team, points }] ; retourne le
  // booléen de sendMessage (false : WebSocket fermée, rien n'est parti).
  const teamPointsBatch = useCallback((questionId, entries) => {
    return sendMessage('TEAM_POINTS_BATCH', {
      QUESTION_ID: String(questionId ?? ''),
      ENTRIES: entries.map((e) => ({ TEAM: e.team, POINTS: e.points })),
    })
  }, [sendMessage])

  // #254 — attribution groupée au niveau JOUEUR. `entries` = [{ id, points }].
  const bumperPointsBatch = useCallback((questionId, entries) => {
    return sendMessage('BUMPER_POINTS_BATCH', {
      QUESTION_ID: String(questionId ?? ''),
      ENTRIES: entries.map((e) => ({ ID: e.id, POINTS: e.points })),
    })
  }, [sendMessage])

  const clearBumperPointsBatchResult = useCallback(() => {
    setBumperPointsBatchResult(null)
  }, [])

  // #245 — structure complète des manches (contrat §ROUNDS_UPDATE) ; admin seulement. `payload` =
  // { rounds: [{id?, name, questions, entractes?}], unassigned: string[], deletedRounds?: [{id, questions}] }.
  // Retourne le booléen de sendMessage (false : WebSocket fermée, rien n'est parti).
  const roundsUpdate = useCallback((payload) => {
    const msg = {
      ROUNDS: (payload.rounds || []).map((r) => ({
        ...(r.id ? { ID: r.id } : {}),
        NAME: r.name,
        QUESTIONS: (r.questions || []).map(String),
        ...(r.entractes !== undefined ? { ENTRACTES: !!r.entractes } : {}),
        // #290 — absent ⇒ le serveur conserve la surcharge ; {} explicite ⇒ l'efface
        ...(r.ambiance !== undefined ? { AMBIANCE: r.ambiance } : {}),
      })),
      UNASSIGNED: (payload.unassigned || []).map(String),
    }
    if (payload.deletedRounds?.length) {
      msg.DELETED_ROUNDS = payload.deletedRounds.map((d) => ({ ID: d.id, QUESTIONS: d.questions }))
    }
    return sendMessage('ROUNDS_UPDATE', msg)
  }, [sendMessage])
  const clearRoundsUpdateResult = useCallback(() => setRoundsUpdateResult(null), [])

  const clearTeamPointsBatchResult = useCallback(() => {
    setTeamPointsBatchResult(null)
  }, [])

  // #253 — verrou de la popup « Lancer la partie » : state = 'OPEN' (ouverture puis renouvellement
  // toutes les 15 s) | 'CLOSE'. Retourne le booléen de sendMessage.
  const launchLock = useCallback((state) => sendMessage('LAUNCH_LOCK', { STATE: state }), [sendMessage])
  const clearLaunchLockRefused = useCallback(() => setLaunchLockRefused(null), [])
  const clearActionRefused = useCallback(() => setActionRefused(null), [])

  const clearNewGameRefused = useCallback(() => {
    setNewGameRefused(null)
  }, [])

  const clearTeamsUpdateRefused = useCallback(() => {
    setTeamsUpdateRefused(null)
  }, [])

  // New game: trigger full reset and transition to NEW_GAME phase
  // #243 (v11.2) : `options` = { purgeScores, purgePlayers, purgeTeams, resetQuestions } (popup
  // « Lancer la partie ») → les QUATRE champs sont toujours envoyés. Sans options (ou avec un
  // événement de clic), payload vide = comportement v11.1 inchangé côté serveur.
  const newGame = useCallback((options) => {
    if (options && typeof options.purgeScores === 'boolean') {
      return sendMessage('NEW_GAME', {
        PURGE_SCORES: options.purgeScores,
        PURGE_PLAYERS: !!options.purgePlayers,
        PURGE_TEAMS: !!options.purgeTeams,
        RESET_QUESTIONS: !!options.resetQuestions,
      })
    }
    // Retourne true si le message est effectivement parti (false : WebSocket fermée)
    return sendMessage('NEW_GAME', {})
  }, [sendMessage])

  // Quiz metadata: update name, theme, notes, populations, difficulties,
  // language, objectives, hiddenFields (v6.1.0, #137 — payload étendu à 8
  // champs, contract §7). Les 5 derniers paramètres sont optionnels pour
  // compat arrière des appelants existants ; QuestionsPage envoie désormais
  // toujours les 8.
  // Fix M-1 (code-review 20260805-163118) : des défauts `= ''`/`= []`
  // enverraient explicitement ces champs vides sur un appel partiel — le
  // backend distingue "absent" (conservé) de "présent vide" (effacé,
  // contract §7). N'inclure ces clés dans le message que si explicitement
  // fournies, pour que la compat arrière promise par le commentaire
  // ci-dessus soit réelle et pas seulement documentée.
  const updateQuizMeta = useCallback((name, theme, notes, populations, difficulties, language, objectives, hiddenFields) => {
    const msg = { NAME: name, THEME: theme, NOTES: notes }
    if (populations !== undefined) msg.POPULATIONS = populations
    if (difficulties !== undefined) msg.DIFFICULTIES = difficulties
    if (language !== undefined) msg.LANGUAGE = language
    if (objectives !== undefined) msg.OBJECTIVES = objectives
    if (hiddenFields !== undefined) msg.HIDDEN_FIELDS = hiddenFields
    sendMessage('UPDATE_QUIZ_META', msg)
  }, [sendMessage])

  // #137 — arrête le job de génération IA en cours. Prend effet entre deux
  // lots (contract §11) ; les questions déjà écrites sont conservées. Le
  // passage à l'état CANCELLED arrive de façon asynchrone via
  // AI_GENERATION_PROGRESS, pas en retour de cet appel.
  const cancelAiGeneration = useCallback((jobId) => {
    sendMessage('CANCEL_AI_GENERATION', { JOB_ID: jobId })
  }, [sendMessage])

  // Logs: Subscribe to log updates
  const subscribeLogs = useCallback((callback = null) => {
    logCallbackRef.current = callback
    sendMessage('SUBSCRIBE_LOGS', {})
  }, [sendMessage])

  // Logs: Unsubscribe from log updates
  const unsubscribeLogs = useCallback(() => {
    logCallbackRef.current = null
    sendMessage('UNSUBSCRIBE_LOGS', {})
  }, [sendMessage])

  const clearRevealRefused = useCallback(() => setRevealRefused(null), [])

  // Logs: Clear local logs state
  const clearLogs = useCallback(() => {
    setLogs([])
  }, [])

  // #246 (F-LOG) — traces de cycle de vie de la page : visibilité, bfcache,
  // gel/reprise. Elles prouvent (ou excluent) un onglet endormi par le
  // navigateur au moment d'une perte de saisie.
  useEffect(() => {
    let hiddenAt = document.visibilityState === 'hidden' ? Date.now() : null
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
        sendClientTrace('VISIBILITY', { DETAIL: { STATE: 'hidden' } })
      } else {
        sendClientTrace('VISIBILITY', {
          DETAIL: { STATE: 'visible', HIDDEN_MS: hiddenAt ? Date.now() - hiddenAt : 0 },
        })
        hiddenAt = null
      }
    }
    const onPageShow = (e) => sendClientTrace('PAGESHOW', { DETAIL: { PERSISTED: !!e.persisted } })
    const onFreeze = () => sendClientTrace('FREEZE')
    const onResume = () => sendClientTrace('RESUME')
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', onPageShow)
    document.addEventListener('freeze', onFreeze)
    document.addEventListener('resume', onResume)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', onPageShow)
      document.removeEventListener('freeze', onFreeze)
      document.removeEventListener('resume', onResume)
    }
  }, [sendClientTrace])

  useEffect(() => {
    connect()

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
      if (wsRef.current) {
        // #118: neutralize handlers before closing on unmount too — a
        // delayed close event firing after unmount must not call setState
        // on a component that's gone.
        wsRef.current.onopen = null
        wsRef.current.onclose = null
        wsRef.current.onerror = null
        wsRef.current.onmessage = null
        wsRef.current.close()
      }
    }
  }, [connect])

  return {
    status,
    gameState,
    teams,
    bumpers,
    questions,
    categoriesPush,
    fsInfo,
    version,
    clientCounts,
    firmwareInfo,
    aiJob,
    nextQuestion,
    questionPosition,
    awardedTeams,
    awardedPlayers,
    bumperPointsBatch,
    bumperPointsBatchResult,
    clearBumperPointsBatchResult,
    creditPoints,
    regieMessage,
    // RAFALE (v8.0.0, #16/#107)
    rafaleAnswer,
    roueError,
    clearRoueError: () => setRoueError(null),
    // PICTO (v13.0.0)
    pictoWord,
    pictoError,
    clearPictoError: () => setPictoError(null),
    pictoCanvasStore: pictoCanvasStoreRef.current,
    rafaleValidate,
    rafaleInvalidate,
    rafaleSetTeams,
    // Actions
    sendMessage,
    sendClientTrace,
    startGame,
    stopGame,
    pauseGame,
    continueGame,
    revealAnswer,
    selectQuestion,
    setRemoteDisplay,
    updateConfig,
    deleteQuestion,
    setBumperPoints,
    setTeamPoints,
    deleteBumper,
    releaseBumperName,
    // Son de la question (#219)
    questionSound,
    sendRegieMessage,
    clearRegieMessage,
    setClientType,
    forceReady,
    simulateButton,
    simulatePong,
    flipMemoryCard,
    selectMotionCard,
    flipMotionCard,
    stopMotionTimer,
    revealMotionCard,
    doneMotionCard,
    pictoFound,
    pictoPass,
    intrusSetTeams,
    intrusSelect,
    // New game / Quiz meta
    newGame,
    updateQuizMeta,
    // AI generation (#137)
    cancelAiGeneration,
    // ENTRACTE (#119)
    setEntracte,
    updateEntracteConfig,
    // VPlayer enrollment
    showQRCode,
    hideQRCode,
    connectVirtualPlayer,
    setVirtualPlayerLimit,
    playerConnectStatus,
    clearPlayerConnectStatus,
    playerEvictedStatus,
    clearPlayerEvictedStatus,
    teamsUpdateRefused,
    clearTeamsUpdateRefused,
    newGameRefused,
    clearNewGameRefused,
    launchLock,
    launchLockRefused,
    clearLaunchLockRefused,
    actionRefused,
    clearActionRefused,
    connectionId,
    teamPointsBatch,
    teamPointsBatchResult,
    roundsUpdate,
    roundsUpdateResult,
    clearRoundsUpdateResult,
    clearTeamPointsBatchResult,
    // ARDOISE garde-fous au STOP (#246)
    ardoiseFinalAck,
    flipMemoryCardAck,
    revealRefused,
    clearRevealRefused,
    // Logs
    logs,
    subscribeLogs,
    unsubscribeLogs,
    clearLogs,
  }
}
