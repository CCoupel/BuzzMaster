import { useState, useRef, useMemo, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useGame } from '../hooks/GameContext'
import MotionCardSoundEditor from '../components/MotionCardSoundEditor'
import { convertedNote } from '../utils/soundState'
import { useCategoryFilter } from '../hooks/useCategoryFilter'
import { useCategories } from '../hooks/useCategories'
import { CATEGORIES } from '../utils/categoryUtils'
import { sortQuestionsByOrder, shuffleArray, sortQuestionsByRounds, countEntries } from '../utils/questionOrder'
import {
  structureFrom, moveQuestion, moveRound, renameRound, addRound, deleteRound, toRoundsUpdatePayload, typesSummary, setRoundAmbiance,
  cleanRoundName, UNASSIGNED_KEY, roundKey,
} from '../utils/roundsEdit'
import { QUESTION_TYPES } from '../utils/questionTypeMeta'
import { isMotionCardTypeLocked, motionCardLockReason } from '../utils/motionCardLock'
import { effectiveRafaleCategories, effectiveRafaleDifficulties } from '../utils/rafaleEffective'
import Button from '../components/Button'
import Card, { CardHeader, CardBody } from '../components/Card'
import CategoryBalance from '../components/CategoryBalance'
import CategoryPicker from '../components/CategoryPicker'
import DifficultyPicker from '../components/DifficultyPicker'
import PointsRuleControl from '../components/PointsRuleControl'
import { loadMotionCardPointsRule, adaptPointsRuleToType, pointsRuleValueError, serializePointsRule, editorMotionConfig } from '../utils/pointsRuleEditor'
import CategoryBadge from '../components/CategoryBadge'
import QuestionCard from '../components/QuestionCard'
import AIGenerateModal from '../components/AIGenerateModal'
import QcmAnswersEditor from '../components/QcmAnswersEditor'
import MotionCardMemoryEditor from '../components/MotionCardMemoryEditor'
import RafalePoolAlert from '../components/RafalePoolAlert'
import QuizSoundWarningPill from '../components/QuizSoundWarningPill'
import EntracteFields from '../components/EntracteFields'
import PictoEditor, { isPictoReady, PICTO_TIME_DEFAULT, PICTO_FIELDS, RAFALE_PICTO_FIELDS } from '../components/picto/PictoEditor'
import { isPictoFamily, isRafalePicto } from '../utils/pictoFamily'
import IntrusEditor from '../components/intrus/IntrusEditor'
import { defaultIntrusFields, loadIntrusFields, appendIntrusFormData, intrusProblem } from '../components/intrus/intrusForm'
import RoueEditor, { roueRefusalText, validVowelPrice } from '../components/roue/RoueEditor'
import RoundGroup from '../components/RoundGroup'
import RoundDeleteDialog from '../components/RoundDeleteDialog'
import RoundAmbianceDialog from '../components/RoundAmbianceDialog'
import { overriddenFields, describeOverride, fileOverrides } from '../utils/ambianceSettings'
import { cueMeta } from '../utils/soundCues'
import PoolPage from './PoolPage'
import './QuestionsPage.css'
import './ConfigPage.css'
import '../styles/sliders.css'
import '../styles/tabs.css'

// Re-export CATEGORIES for backward compatibility
export { CATEGORIES }

// #219 (ajustement ergonomie QUALIF v11.1.0.1) — durée d'un son de question,
// lue via l'évènement `loadedmetadata` d'un <audio> (jamais calculée
// autrement : c'est la seule source fiable côté navigateur). Le plafond
// serveur est 30 s (contrat sound.md §10.4), donc la branche minutes ne
// sert en pratique jamais — conservée pour rester correcte si ce plafond
// change un jour, plutôt que de coder en dur "toujours des secondes".
function formatSoundDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return null
  const total = Math.round(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

export default function QuestionsPage() {
  const { questions, fsInfo, deleteQuestion, sendMessage, gameState, aiJob, cancelAiGeneration, roundsUpdate, roundsUpdateResult, clearRoundsUpdateResult } = useGame()
  const navigate = useNavigate()
  // #215 — 2 onglets (Questions/Rafale). `/admin/rafale` redirige désormais
  // vers `/admin/quiz?tab=rafale` (App.jsx) pour préserver les favoris —
  // lu ici en état initial uniquement (pas de synchronisation continue avec
  // l'URL au clic sur un onglet : même patron que BackstagePage.jsx).
  const [searchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState(['rafale', 'picto'].includes(searchParams.get('tab')) ? searchParams.get('tab') : 'questions')
  const [isUploading, setIsUploading] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const fileInputRef = useRef(null)
  const fileAnswerInputRef = useRef(null)
  // #219 — son de la question (SPEEDY/QCM/ARDOISE), même patron de ref que
  // fileInputRef ci-dessus.
  const soundInputRef = useRef(null)
  const [draggedId, setDraggedId] = useState(null)
  const [dragOverId, setDragOverId] = useState(null)

  // Form state
  const [formData, setFormData] = useState({
    question: '',
    answer: '',
    type: 'SPEEDY',
    category: '', // Question category
    pointsTarget: 'PLAYER', // PLAYER or TEAM
    qcmAnswers: { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
    qcmCorrect: '',
    qcmHintsEnabled: false, // Enable automatic hint invalidation for QCM
    qcmHintThreshold1: 0.25, // First hint at 25% of time remaining
    qcmHintThreshold2: 0.125, // Second hint at 12.5% of time remaining
    qcmPenalty1: 0.67, // Points multiplier after 1 hint (67%)
    qcmPenalty2: 0.33, // Points multiplier after 2 hints (33%)
    qcmWrongPenalty: '0', // #254 : pénalité de mauvaise réponse (saisie 0 à 100, enregistrée en négatif)
    qcmWrongPenaltyDefault: true, // 0 « par défaut » : nouvelle question ou question sans le champ
    // Memory game fields
    memoryMode: 'SOLO', // SOLO, CHACUN_SON_TOUR, TANT_QUE_JE_GAGNE
    memoryPairs: [
      { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
      { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
    ],
    // ARDOISE fields (v5.6.0)
    ardoiseKeyboardType: 'AZERTY',
    // RAFALE fields (v8.0.0, #16/#107, contrat rafale.md §3.3) — pas un
    // énoncé/réponse, une CONFIGURATION de manche : mode (RAFALE_MODE), temps
    // par question (RAFALE_QUESTION_TIME, défaut 3s), plafond dur
    // (RAFALE_MAX_QUESTIONS, défaut 100, max 100). TIME/POINTS réutilisent
    // les champs génériques déjà présents (durée de manche / barème général
    // en repli, contrat §3.3).
    // #216 (milestone v9.0.0, réouverture assumée de #107) — le filtre de
    // manche redevient multi : rafaleCategories/rafaleDifficulties (listes,
    // au moins un élément chacune) + rafalePointsByDifficulty (barème par
    // étoile, saisie libre, clé = difficulté 1..3, repli sur POINTS générique
    // si absent/0 pour une difficulté donnée).
    // 🔴 Retour QUALIF v9.0.0.4 (point A+7) — l'ancien `rafaleDifficulty`
    // (mono, camelCase) a été retiré : `effectiveRafaleDifficulties(question)`
    // (utils/rafaleEffective.js) porte DÉJÀ le repli mono → liste pour une
    // manche enregistrée avant #216 (chargé directement dans
    // `rafaleDifficulties` par handleQuestionClick) — `rafaleDifficulty`
    // n'était plus lu nulle part (ni rendu, ni handleSubmit), résidu mort.
    rafaleCategories: [],
    rafaleDifficulties: [],
    rafalePointsByDifficulty: {},
    rafaleMode: 'SOLO',
    rafaleQuestionTime: 3,
    rafaleMaxQuestions: 100,
    // #282 (v11.4.0) — option Alphabétique + présentation TV de la roue (contrat rafale.md §15.2/§15.7)
    rafaleAlphabetical: false,
    rafaleWheelLayout: 'strip',
    // ROUE fields (v12.0.0, #145, contrat roue.md §3)
    pictoWords: [], // PICTO (v13.0.0, #191) : mots de la question (contrat picto.md §4)
    ...defaultIntrusFields(), // INTRUS (v14.0.0, #332) : propositions, mode, affichage, mémorisation, mort subite, RAZ, pénalité
    // RAFALE_PICTO (v13.1.0, #318, picto.md §17.2) : défauts de l'éditeur = Pool Picto, [1,2,3], passes illimitées gratuites, rebouclage
    rafalePictoSource: 'RESERVOIR',
    rafalePictoWords: [],
    rafalePictoCategories: [],
    rafalePictoDifficulties: [1, 2, 3],
    rafalePictoPassCost: 0,
    rafalePictoPassLimit: 0,
    rafalePictoPoolEnd: 'LOOP',
    pictoSource: 'RESERVOIR', // v13.1.0 : source des mots, défaut d'une NOUVELLE question = Pool Picto (picto.md §17.2)
    pictoCategories: [],
    pictoDifficulties: [1, 2, 3],
    rouePhrase: '',
    rouePresentation: '',
    roueMode: 'TANT_QUE_JE_GAGNE',
    roueGainsRule: 'WINNER_ONLY',
    roueWheelLayout: 'strip',
    roueShowLetters: true,
    // Composition de la roue par question (v12.1.0, #309) : null = suit le réglage global ; entier = personnalisé (0 valable)
    roueWheelMaxPoints: null,
    roueWheelStep: null,
    roueWheelBankruptCount: null,
    roueWheelLoseTurnCount: null,
    roueBonusCount: null,
    roueBonusMode: null, // v12.2.0 (#317) : null = suit le global ; 'EPHEMERAL' | 'PERMANENT' = personnalisé
    // Voyelles (v12.1.0, #147) — défauts d'une question v12.0 : achat avant de tourner, plusieurs / plusieurs, 250, sans gain
    roueBuyVowels: true,
    roueVowelTiming: 'BEFORE',
    roueVowelsBefore: 'MANY',
    roueVowelsAfter: 'MANY',
    roueVowelPrice: 250,
    roueVowelGain: 'NONE',
    // ENTRACTE fields (#214, milestone v9.0.0) — second déclencheur du
    // mécanisme ENTRACTE existant (#119, EntracteConfigForm.jsx/#215) :
    // chaque occurrence du déroulé porte sa propre config, MÊME STRUCTURE
    // que la config globale (composant partagé components/EntracteFields.jsx,
    // contrat backend TypedContent.EntracteConfig — réutilise le type Go
    // EntracteConfig existant). L'image de fond réutilise le champ MEDIA
    // générique de la question (formData.media/existingMedia ci-dessous,
    // déjà envoyé par tous les autres types) — pas un endpoint dédié comme
    // l'image d'entracte globale (spécifique à un panneau unique, sans
    // équivalent per-occurrence).
    entracteConfig: { title: 'ENTRACTE', subtitle: 'Retour dans 20mn', panelSize: 65, animPeriod: 10, animIntensity: 20, transitionMs: 2000 },
    // MEMOTION fields (v5.0.0)
    motionMode: 'SOLO',
    // #184/B-F4 — chaque carte porte désormais `type` + les valeurs de
    // création de ses OwnedFields QCM (7 occurrences de ce littéral dans le
    // fichier : useState initial, resetForm, chargement d'une question
    // existante, handleAddMotionCard — voir grep `rectoTheme: ''` pour les
    // retrouver toutes). Ces valeurs DOIVENT rester synchronisées avec
    // `utils/motionCardLock.js` (`QCM_CREATION_VALUES`) — un écart ferait
    // apparaître une carte neuve comme déjà verrouillée, exactement le piège
    // documenté par `contracts/question-types.md` §3.2 (QCM_HINT_THRESHOLD_1
    // etc. naissent non vides, PAS `undefined`/`0`).
    motionCards: [
      { id: 'mc-1', rectoTheme: '', rectoImage: null, difficulty: 1, pointsRule: { mode: '', value: '' }, pointsRuleNotice: null, pointsRuleError: null, questionText: '', questionImage: null, answerText: '', answerImage: null,
        type: 'SPEEDY',
        qcmAnswers: { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
        qcmCorrect: '',
        qcmWrongPenalty: '0', // #254 : pénalité de mauvaise réponse (saisie 0 à 100, enregistrée en négatif)
        qcmWrongPenaltyDefault: true, // 0 « par défaut » : nouvelle question ou question sans le champ
        // #187 — OwnedFields MEMORY, valeurs de création (contrat §3.2,
        // DOIVENT rester synchronisées avec utils/motionCardLock.js
        // MEMORY_MODE_CREATION_VALUE/MEMORY_CONFIG_CREATION_VALUES).
        memoryMode: 'SOLO',
        memoryPairs: [
          { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
          { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
        ],
        memoryConfig: {
          flipDelay: 3, pointsPerPair: 10, errorPenalty: 0, completionBonus: 0,
          useTimer: true, memorizeTime: 5, showDuringMemorize: true, revealDelay: 0.5,
        },
        // #217 — OwnedFields RAFALE d'une carte MEMOTION, valeurs de création
        // (mode SOLO forcé, jamais exposé/écrit par cet éditeur — contrairement
        // à la manche RAFALE classique — contrat question-types.md §7.4).
        rafaleCategories: [],
        rafaleDifficulties: [],
        // 217-Q2 — bornée par LES DEUX (durée propre à la carte ET nombre de
        // questions), comme la manche RAFALE classique (TIME + RAFALE_MAX_QUESTIONS)
        // mais avec une durée SÉPARÉE de la manche hôte MEMOTION (rafaleRoundTime,
        // pas le TIME générique de formData qui reste celui de la manche entière).
        rafaleRoundTime: 120,
        rafaleQuestionTime: 3,
        rafaleMaxQuestions: 100,
      },
      { id: 'mc-2', rectoTheme: '', rectoImage: null, difficulty: 1, pointsRule: { mode: '', value: '' }, pointsRuleNotice: null, pointsRuleError: null, questionText: '', questionImage: null, answerText: '', answerImage: null,
        type: 'SPEEDY',
        qcmAnswers: { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
        qcmCorrect: '',
        qcmWrongPenalty: '0', // #254 : pénalité de mauvaise réponse (saisie 0 à 100, enregistrée en négatif)
        qcmWrongPenaltyDefault: true, // 0 « par défaut » : nouvelle question ou question sans le champ
        // #187 — voir commentaire OwnedFields MEMORY sur la carte mc-1 ci-dessus.
        memoryMode: 'SOLO',
        memoryPairs: [
          { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
          { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
        ],
        memoryConfig: {
          flipDelay: 3, pointsPerPair: 10, errorPenalty: 0, completionBonus: 0,
          useTimer: true, memorizeTime: 5, showDuringMemorize: true, revealDelay: 0.5,
        },
        // #217 — OwnedFields RAFALE d'une carte MEMOTION, valeurs de création
        // (mode SOLO forcé, jamais exposé/écrit par cet éditeur — contrairement
        // à la manche RAFALE classique — contrat question-types.md §7.4).
        rafaleCategories: [],
        rafaleDifficulties: [],
        // 217-Q2 — bornée par LES DEUX (durée propre à la carte ET nombre de
        // questions), comme la manche RAFALE classique (TIME + RAFALE_MAX_QUESTIONS)
        // mais avec une durée SÉPARÉE de la manche hôte MEMOTION (rafaleRoundTime,
        // pas le TIME générique de formData qui reste celui de la manche entière).
        rafaleRoundTime: 120,
        rafaleQuestionTime: 3,
        rafaleMaxQuestions: 100,
      },
    ],
    motionConfig: { points1: 1, points2: 3, points3: 5 },
    motionMemorizeDuration: 0,
    memoryConfig: {
      flipDelay: 3,
      pointsPerPair: 10,
      errorPenalty: 0,
      completionBonus: 0,
      useTimer: true,
      memorizeTime: 5,
      showDuringMemorize: true,
      revealDelay: 0.5,
    },
    points: '1',
    time: '30',
    media: null,
    existingMedia: null,
    mediaAnswer: null,
    existingMediaAnswer: null,
    // #219 — son de la question (SPEEDY/QCM/ARDOISE uniquement dans
    // l'éditeur — Question.SOUND reste structurellement commun à tous les
    // types côté modèle, contrat sound.md §10/plan §0.3, mais seul l'éditeur
    // restreint l'affichage). Même patron que media/existingMedia :
    // `sound` = nouveau fichier choisi, `existingSound` = URL déjà sur le
    // serveur. `soundCleared` trace un clic explicite sur "Supprimer" (pour
    // envoyer sound_cleared=true à l'upload — suppression réelle, contrairement
    // au bug connu de MEDIA qui ne fait qu'effacer l'état React, cf. plan §12.4).
    sound: null,
    existingSound: null,
    soundTimerDelayed: false,
    soundLoop: false, // #288 : lecture en boucle du son de question (SOUND_LOOP)
    soundCleared: false,
    // Note d'explication — animateur seul (v6.4.x, #168)
    explanation: '',
  })

  // #219 — retour serveur sur l'upload du son (refus nommé CA2, avertissement
  // contextuel durée/TIME). `soundError` reste affiché tant que le formulaire
  // n'est pas soumis à nouveau ; `soundToast` s'auto-masque (même patron que
  // aiToast/shuffleToast ci-dessous), car il accompagne un enregistrement
  // réussi (le formulaire est déjà revenu à l'état "nouvelle question").
  const [soundError, setSoundError] = useState(null)
  // ROUE (#145) — la phrase a été validée par l'aperçu serveur (POST /api/roue/preview)
  const [roueValid, setRoueValid] = useState(false)
  const [roueWheelValid, setRoueWheelValid] = useState(true) // composition de la roue acceptée par le serveur (#309)
  const [soundToast, setSoundToast] = useState(null)
  // #219 (ajustement ergonomie QUALIF v11.1.0.1) — durée du fichier son,
  // lue côté navigateur via l'évènement `loadedmetadata` du même `<audio>`
  // que la pré-écoute (jamais un second élément caché : un seul chemin de
  // lecture des métadonnées). `null` = pas encore connue (fichier en cours
  // de décodage, ou aucun son attaché) — jamais affichée dans ce cas.
  const [soundDuration, setSoundDuration] = useState(null)

  // AI generation modal (v6.0.0 #8, multi-provider + tâche de fond v6.1.0 #137)
  const [showAIModal, setShowAIModal] = useState(false)
  const [aiConfig, setAiConfig] = useState({
    provider: 'anthropic',
    apiKeyConfigured: false,
    groqApiKeyConfigured: false,
    interBatchDelayMs: 60000,
    maxConsecutiveFailures: 2,
  })
  const [aiToast, setAiToast] = useState(null)
  // #149 — toast de confirmation après "Mélanger les questions" (même motif
  // que aiToast/wifiToast : auto-masqué, cf. effet plus bas).
  const [shuffleToast, setShuffleToast] = useState(null)
  // #137 — jobId déjà signalé par toast, pour ne pas re-toaster à chaque
  // re-render tant que le job reste dans le même état terminal, et pour ne
  // pas toaster un job dont la fin a été vue en direct dans la modale.
  const toastedAiJobIdRef = useRef(null)

  // #137 — le bouton "✨ Générer via IA" s'active selon la clé du provider
  // ACTUELLEMENT sélectionné (maquette 137 §7), pas "si n'importe lequel en
  // a une". Reste cliquable si un job tourne déjà, pour permettre le
  // ré-attachement/l'annulation même si la clé a depuis été retirée.
  const providerConfigured = aiConfig.provider === 'groq' ? aiConfig.groqApiKeyConfigured : aiConfig.apiKeyConfigured
  const canOpenAiModal = providerConfigured || aiJob?.state === 'RUNNING'

  // AI: état de la clé API + provider sélectionné — source de vérité pour
  // activer/désactiver le bouton "✨ Générer via IA" (contract
  // ai-generation.md §2, ai-multi-provider.md §8, maquette 137 §7). La clé
  // elle-même n'est jamais transmise au frontend. async/await + try/catch
  // (motif ConfigPage.jsx) plutôt qu'une chaîne .then() : protège aussi
  // contre un environnement où fetch() ne retournerait pas une Promise
  // valide (ex. mock de test partiel), pas seulement contre un rejet réseau.
  useEffect(() => {
    let cancelled = false
    const fetchAiStatus = async () => {
      try {
        const res = await fetch('/config.json')
        if (!res.ok) return
        const data = await res.json()
        if (!cancelled && data?.ai) {
          setAiConfig({
            provider: data.ai.provider || 'anthropic',
            apiKeyConfigured: !!data.ai.api_key_configured,
            groqApiKeyConfigured: !!data.ai.groq_api_key_configured,
            interBatchDelayMs: data.ai.inter_batch_delay_ms || 60000,
            maxConsecutiveFailures: data.ai.max_consecutive_failures || 2,
          })
        }
      } catch {
        // Génération indisponible — le bouton reste désactivé, le modal
        // (si ouvert malgré tout) retombera sur l'état "Indisponible".
      }
    }
    fetchAiStatus()
    return () => { cancelled = true }
  }, [])

  // #137 — toast de fin de job (motif wifiToast) quand la modale a été
  // fermée pendant que la génération continuait en fond (maquette §4).
  // `toastedAiJobIdRef` marque le job comme "vu" dès qu'il atteint un état
  // terminal, que ce soit via ce toast ou parce que la modale l'affichait
  // déjà à l'écran — évite un doublon si l'admin ferme juste après.
  useEffect(() => {
    if (aiToast) {
      const timer = setTimeout(() => setAiToast(null), 4000)
      return () => clearTimeout(timer)
    }
  }, [aiToast])

  // #149 — shuffleToast auto-hide
  useEffect(() => {
    if (shuffleToast) {
      const timer = setTimeout(() => setShuffleToast(null), 3000)
      return () => clearTimeout(timer)
    }
  }, [shuffleToast])

  // #219 — soundToast auto-hide (même patron, délai plus long : l'avertissement
  // contextuel — durée du son vs Question.TIME — mérite d'être lu en entier).
  useEffect(() => {
    if (soundToast) {
      const timer = setTimeout(() => setSoundToast(null), 6000)
      return () => clearTimeout(timer)
    }
  }, [soundToast])

  useEffect(() => {
    if (!aiJob) return
    const terminal = aiJob.state === 'DONE' || aiJob.state === 'CANCELLED' || aiJob.state === 'FAILED'
    if (!terminal || toastedAiJobIdRef.current === aiJob.jobId) return
    toastedAiJobIdRef.current = aiJob.jobId
    if (showAIModal) return // déjà visible dans la modale elle-même
    const n = aiJob.createdCount || 0
    const plural = n > 1 ? 's' : ''
    if (aiJob.state === 'DONE') {
      setAiToast({ message: `✅ Génération terminée — ${n} question${plural} créée${plural}`, type: 'success' })
    } else if (aiJob.state === 'CANCELLED') {
      setAiToast({ message: `⏹ Génération arrêtée — ${n} question${plural} conservée${plural}`, type: 'success' })
    } else {
      setAiToast({ message: `⚠️ Génération interrompue — ${n} question${plural} conservée${plural}`, type: 'error' })
    }
  }, [aiJob, showAIModal])

  // AI: après une génération (terminée/arrêtée/en échec partiel) et la
  // fermeture de la modale, défiler jusqu'à la première question créée
  // (maquette §4). AIGenerateModal calcule déjà cet ID (delta sur
  // `questions`, cf. son commentaire sur startingQuestionIdsRef) et le passe
  // directement — un court délai supplémentaire laisse le DOM se stabiliser.
  const handleAIGenerated = (firstId) => {
    if (!firstId) return
    setTimeout(() => {
      document.getElementById(`qcard-${firstId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 300)
  }

  // #215 — le lien "configurer le quiz" de la modale IA naviguait auparavant
  // par scrollIntoView vers la section Quiz (autrefois sur cette même page).
  // Cette section vit désormais sur /admin/backstage (BackstagePage.jsx) :
  // une vraie navigation inter-page est donc nécessaire, pas un défilement.
  const handleNavigateToQuizSettings = () => {
    setShowAIModal(false)
    navigate('/admin/backstage')
  }

  // #149 — mise à jour optimiste de l'ordre après "Mélanger les questions" :
  // REORDER_QUESTIONS (comme handleDrop plus bas) est fire-and-forget côté
  // WebSocket, sans accusé de réception. `shuffleOverrideOrder` affiche donc
  // le nouvel ordre immédiatement, avant même la diffusion serveur, et se
  // referme tout seul dès que `questions` reflète réellement ce même ordre
  // (ou après un délai de sécurité si la diffusion tarde/normalise l'ORDER
  // différemment — cf. handleShuffleQuestions et l'effet de reconciliation
  // plus bas).
  const [shuffleOverrideOrder, setShuffleOverrideOrder] = useState(null) // string[] | null

  // #245 — manches du quiz (GameState.ROUNDS) : avec au moins une manche, l'ordre est à deux niveaux
  // (« Sans manche » en premier, puis les manches, puis ORDER) ; sans manche, ordre v11.1 inchangé.
  const rounds = useMemo(() => (Array.isArray(gameState?.ROUNDS) ? gameState.ROUNDS : []), [gameState?.ROUNDS])
  const sortedQuestions = useMemo(() => {
    if (rounds.length > 0) return sortQuestionsByRounds(questions, rounds)
    const naturalOrder = sortQuestionsByOrder(questions)
    if (!shuffleOverrideOrder) return naturalOrder
    const byId = new Map(naturalOrder.map(q => [q.ID, q]))
    const ordered = shuffleOverrideOrder.map(id => byId.get(id)).filter(Boolean)
    // Sécurité : toute question absente du snapshot mélangé (créée entre
    // temps par exemple) reste visible, ajoutée à la suite.
    const missing = naturalOrder.filter(q => !shuffleOverrideOrder.includes(q.ID))
    return [...ordered, ...missing]
  }, [questions, shuffleOverrideOrder, rounds])

  // Referme l'override optimiste dès que l'ordre réel (issu de la diffusion
  // REORDER_QUESTIONS) coïncide avec celui qu'on affichait déjà — ou après un
  // délai de sécurité, pour ne jamais rester bloqué sur un ordre obsolète si
  // la diffusion n'arrive jamais exactement à l'identique (le backend
  // renormalise ORDER en 0-based, mais la SÉQUENCE d'ID reste la même
  // permutation, donc la comparaison ci-dessous reste fiable).
  useEffect(() => {
    if (!shuffleOverrideOrder) return
    const naturalIds = sortQuestionsByOrder(questions).map(q => q.ID)
    if (JSON.stringify(naturalIds) === JSON.stringify(shuffleOverrideOrder)) {
      setShuffleOverrideOrder(null)
      return
    }
    const timer = setTimeout(() => setShuffleOverrideOrder(null), 5000)
    return () => clearTimeout(timer)
  }, [questions, shuffleOverrideOrder])

  // Custom categories from API (#95)
  const { categories: apiCategories, refetch: refetchCategories } = useCategories()
  // #285 : liste API brute (surcharges nom/couleur des intégrées incluses) ; les composants filtrent eux-mêmes.
  const customCategories = apiCategories

  // #219 (ajustement ergonomie QUALIF v11.1.0.1) — URL objet STABLE pour le
  // fichier son fraîchement choisi, mémoïsée sur `formData.sound` plutôt que
  // recréée à chaque rendu (ce que faisait l'inline `URL.createObjectURL(...)`
  // d'origine — un nouveau blob à chaque frappe ailleurs dans le formulaire,
  // fuite mémoire ET rechargement audible du lecteur de pré-écoute à chaque
  // rendu non lié). Révoquée au changement de fichier ou au démontage.
  const soundObjectUrl = useMemo(() => (
    formData.sound ? URL.createObjectURL(formData.sound) : null
  ), [formData.sound])
  useEffect(() => {
    return () => {
      if (soundObjectUrl) URL.revokeObjectURL(soundObjectUrl)
    }
  }, [soundObjectUrl])

  // ── #245 — éditeur de manches (maquette (f″)) ────────────────────────────────────────────────
  // Structure serveur (IDs) et structure OPTIMISTE affichée dès le geste, jusqu'à ce que le serveur la reflète
  // (ou 5 s, ou refus). Chaque geste envoie un ROUNDS_UPDATE COMPLET (sinon `INCOMPLETE`).
  const serverStruct = useMemo(() => structureFrom(questions, rounds), [questions, rounds])
  const [pendingStruct, setPendingStruct] = useState(null)
  const struct = pendingStruct || serverStruct
  const [roundsToast, setRoundsToast] = useState(null)
  const [roundEdit, setRoundEdit] = useState(null) // { key, isNew }
  const [nameDraft, setNameDraft] = useState('')
  const [withEntractes, setWithEntractes] = useState(true)
  const [draftRound, setDraftRound] = useState(false) // nouvelle manche en cours de saisie (pas encore envoyée)
  const [deletingRound, setDeletingRound] = useState(null) // id de la manche dont la suppression est demandée
  const [moveMenu, setMoveMenu] = useState(null) // id de la question dont le menu « Déplacer vers… » est ouvert
  const [dragRound, setDragRound] = useState(null) // indice de la manche glissée
  const [dragOverKey, setDragOverKey] = useState(null)
  const [formRoundId, setFormRoundId] = useState('') // champ « Manche » du formulaire
  const [originalRoundId, setOriginalRoundId] = useState('')
  const deleteOpenerRef = useRef(null)
  // Repli des manches : préférence d'affichage LOCALE au navigateur (jamais envoyée au serveur).
  const COLLAPSE_KEY = 'buzz.rounds.collapsed'
  const [collapsed, setCollapsed] = useState(() => {
    try { return JSON.parse(localStorage.getItem(COLLAPSE_KEY) || '{}') || {} } catch { return {} }
  })
  const saveCollapsed = (next) => {
    setCollapsed(next)
    try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify(next)) } catch { /* stockage indisponible */ }
  }
  const showGroups = rounds.length > 0 || !!pendingStruct || draftRound

  useEffect(() => {
    if (roundsToast) {
      const id = setTimeout(() => setRoundsToast(null), 4000)
      return () => clearTimeout(id)
    }
  }, [roundsToast])

  // Referme l'affichage optimiste quand le serveur reflète la structure envoyée (noms + contenu, IDs de
  // nouvelles manches ignorés), ou après 5 s.
  const shape = (st) => JSON.stringify([st.unassigned, st.rounds.map(r => [r.name, r.questions])])
  useEffect(() => {
    if (!pendingStruct) return undefined
    if (shape(serverStruct) === shape(pendingStruct)) { setPendingStruct(null); return undefined }
    const id = setTimeout(() => setPendingStruct(null), 5000)
    return () => clearTimeout(id)
  }, [serverStruct, pendingStruct])

  useEffect(() => {
    if (!roundsUpdateResult) return
    if (roundsUpdateResult.status === 'REFUSED') {
      setPendingStruct(null)
      const msg = {
        INVALID_NAME: 'Nom de manche invalide (1 à 60 caractères).',
        TOO_MANY_ROUNDS: 'Trop de manches (50 au maximum).',
        QUESTION_ID_EXHAUSTED: 'Plus d’identifiant de question disponible : les entractes n’ont pas pu être créées.',
      }[roundsUpdateResult.reason] || 'Les manches ont changé sur un autre poste : la liste est rechargée, réessayez.'
      setRoundsToast({ message: `Erreur : ${msg}`, type: 'error' })
    }
    clearRoundsUpdateResult?.()
  }, [roundsUpdateResult, clearRoundsUpdateResult])

  // Envoie la structure complète et l'affiche tout de suite ; retourne false si la connexion est perdue.
  const applyStruct = (next, successMessage) => {
    const sent = roundsUpdate?.(toRoundsUpdatePayload(next))
    if (!sent) {
      setRoundsToast({ message: 'Erreur : connexion perdue, la modification n’a pas été envoyée.', type: 'error' })
      return false
    }
    setPendingStruct(next)
    if (successMessage) setRoundsToast({ message: successMessage, type: 'success' })
    return true
  }

  const groupLabel = (r, i) => `Manche ${i + 1} · ${r.name}`
  const groupKeyAt = (i) => roundKey(struct.rounds[i], i)
  const questionGroupKey = (qid) => {
    if (struct.unassigned.includes(String(qid))) return UNASSIGNED_KEY
    const i = struct.rounds.findIndex(r => r.questions.includes(String(qid)))
    return i >= 0 ? groupKeyAt(i) : UNASSIGNED_KEY
  }
  const allGroupKeys = () => [UNASSIGNED_KEY, ...struct.rounds.map((r, i) => roundKey(r, i))]
  const toggleGroup = (key) => saveCollapsed({ ...collapsed, [key]: !collapsed[key] })
  const toggleAll = () => {
    const all = allGroupKeys().every(k => collapsed[k])
    const next = {}
    allGroupKeys().forEach(k => { next[k] = !all })
    saveCollapsed(next)
  }

  const startNewRound = () => {
    setDraftRound(true)
    setRoundEdit({ key: 'draft', isNew: true })
    setNameDraft('')
    setWithEntractes(true)
  }
  const startRename = (r) => {
    setDraftRound(false)
    setRoundEdit({ key: r.id, isNew: false })
    setNameDraft(r.name)
  }
  const cancelEdit = () => { setRoundEdit(null); setDraftRound(false); setNameDraft('') }
  const validateName = () => {
    const name = cleanRoundName(nameDraft)
    if (!name || !roundEdit) return
    if (roundEdit.isNew) {
      if (applyStruct(addRound(struct, name, withEntractes), `✓ Manche « ${name} » créée${withEntractes ? ', avec ses entractes de début et de fin' : ''}.`)) cancelEdit()
    } else if (applyStruct(renameRound(struct, roundEdit.key, name))) {
      cancelEdit()
    }
  }
  const moveRoundBy = (i, delta) => {
    const next = moveRound(struct, i, i + delta)
    if (next !== struct) applyStruct(next)
  }
  const moveQuestionTo = (qid, toKey, beforeId = null, toast = true) => {
    const next = moveQuestion(struct, qid, toKey, beforeId)
    if (next === struct) return
    applyStruct(next, toast ? `✓ Question #${qid} déplacée.` : null)
  }
  const roundOf = (id) => struct.rounds.find(r => r.id === id)
  // #290 — fenêtre « Ambiance de la manche » (surcharge partielle, transportée par ROUNDS_UPDATE).
  const [ambianceRound, setAmbianceRound] = useState(null)
  const ambianceOpenerRef = useRef(null)
  const saveRoundAmbiance = (partial) => {
    const id = ambianceRound
    setAmbianceRound(null)
    const next = setRoundAmbiance(struct, id, partial)
    if (next !== struct) applyStruct(next, '✓ Ambiance de la manche enregistrée.')
    ambianceOpenerRef.current?.focus?.()
  }
  const deletingInfo = (() => {
    const r = deletingRound && roundOf(deletingRound)
    if (!r) return null
    const c = countEntries(r.questions.map(id => questions[id]).filter(Boolean))
    return { round: r, ...c }
  })()
  const confirmDeleteRound = (choice) => {
    const info = deletingInfo
    if (!info) return
    const n = info.questions + info.entractes
    const next = deleteRound(struct, info.round.id, choice)
    setDeletingRound(null)
    applyStruct(next, choice === 'DELETE'
      ? `✓ Manche et ${n} entrée${n > 1 ? 's' : ''} supprimées.`
      : `✓ Manche supprimée, ${n} entrée${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''} à la fin de « Sans manche ».`)
    deleteOpenerRef.current?.focus?.()
  }

  // Category filter (shared hook) — passes custom categories for filter support
  const { selectedCategories, availableCategories, filteredQuestions, toggleCategoryFilter, clearCategoryFilters } = useCategoryFilter(sortedQuestions, customCategories)

  // Drag and drop handlers
  const handleDragStart = (e, questionId) => {
    setDraggedId(questionId)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', questionId)
  }

  const handleDragOver = (e, questionId) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (questionId !== draggedId) {
      setDragOverId(questionId)
    }
  }

  const handleDragLeave = () => {
    setDragOverId(null)
  }

  const handleDragEnd = () => {
    setDraggedId(null)
    setDragOverId(null)
  }

  const handleDrop = async (e, targetId) => {
    e.preventDefault()
    const sourceId = draggedId
    // #245 — avec des manches : déplacement vers le groupe de la carte visée, avant elle (ROUNDS_UPDATE complet).
    if (showGroups && sourceId && sourceId !== targetId) {
      e.stopPropagation()
      moveQuestionTo(sourceId, questionGroupKey(targetId), targetId, false)
      setDraggedId(null)
      setDragOverId(null)
      setDragOverKey(null)
      return
    }

    if (!sourceId || sourceId === targetId) {
      setDraggedId(null)
      setDragOverId(null)
      return
    }

    // Calculate new order
    const currentOrder = sortedQuestions.map(q => q.ID)
    const sourceIndex = currentOrder.indexOf(sourceId)
    const targetIndex = currentOrder.indexOf(targetId)

    if (sourceIndex === -1 || targetIndex === -1) return

    // Remove source and insert at target position
    currentOrder.splice(sourceIndex, 1)
    currentOrder.splice(targetIndex, 0, sourceId)

    // Send new order to server
    sendMessage('REORDER_QUESTIONS', { ORDER: currentOrder })

    setDraggedId(null)
    setDragOverId(null)
  }

  // #149 — "Mélanger les questions" : réordonne aléatoirement TOUTES les
  // questions (sortedQuestions, jamais filteredQuestions — le mélange porte
  // sur l'ensemble même quand un filtre de catégorie est actif, cf. maquette
  // validée §5), via le même message REORDER_QUESTIONS que le glisser-déposer
  // (handleDrop ci-dessus). Action irréversible -> confirmation, renforcée si
  // une partie est en cours (décision utilisateur, plan Batch 5 point 3).
  const handleShuffleQuestions = () => {
    if (sortedQuestions.length < 2) return

    const count = sortedQuestions.length
    const gameInProgress = !!gameState?.phase && gameState.phase !== 'STOPPED'
    const filterActive = selectedCategories.size > 0

    const messageParts = [
      gameInProgress
        ? `⚠️ Une partie est en cours : mélanger les ${count} questions va changer l'ordre de jeu immédiatement, pour tout le monde.`
        : `Mélanger les ${count} questions ?`,
      `L'ordre actuel sera remplacé par un ordre aléatoire, pour tout le monde. ` +
        `Vous pourrez le réajuster ensuite au glisser-déposer, mais l'ordre actuel ne pourra pas être restauré.`,
    ]
    if (filterActive) {
      messageParts.push('Le mélange porte sur toutes les questions, pas seulement celles affichées par le filtre actif.')
    }
    if (!window.confirm(messageParts.join('\n\n'))) return

    // #245 — avec des manches, le mélange se fait À L'INTÉRIEUR de chaque groupe (la structure est conservée).
    if (showGroups) {
      const next = {
        ...struct,
        unassigned: shuffleArray(struct.unassigned),
        rounds: struct.rounds.map(r => ({ ...r, questions: shuffleArray(r.questions) })),
      }
      if (applyStruct(next)) {
        setShuffleToast({ message: `✓ Ordre mélangé — ${count} question${count > 1 ? 's' : ''}`, type: 'success' })
      }
      return
    }
    const previousOrder = sortedQuestions.map(q => q.ID)
    const newOrder = shuffleArray(previousOrder)

    // Mise à jour optimiste — cf. commentaire sur shuffleOverrideOrder plus
    // haut. sendMessage (hooks/useWebSocket.js) renvoie désormais un booléen
    // (true si effectivement envoyé sur le socket ouvert) pour permettre ce
    // retour à l'état antérieur en cas d'échec réseau, ce qu'aucun appel
    // WebSocket fire-and-forget de cette page ne faisait jusqu'ici.
    setShuffleOverrideOrder(newOrder)
    const sent = sendMessage('REORDER_QUESTIONS', { ORDER: newOrder })
    if (!sent) {
      setShuffleOverrideOrder(null)
      setShuffleToast({ message: "Erreur : connexion perdue, le mélange n'a pas été envoyé.", type: 'error' })
      return
    }
    setShuffleToast({ message: `✓ Ordre mélangé — ${count} question${count > 1 ? 's' : ''}`, type: 'success' })
  }

  // #254 — pénalité de mauvaise réponse QCM : entier de 0 à 100 (la saisie est positive, le signe « − » est fixe)
  const isWrongPenaltyValid = (v) => /^\d+$/.test(String(v ?? '')) && Number(v) >= 0 && Number(v) <= 100
  const handleWrongPenaltyChange = (value) => {
    setFormData(prev => ({ ...prev, qcmWrongPenalty: value, qcmWrongPenaltyDefault: false }))
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => {
      const updates = { [field]: value }
      // Auto-set pointsTarget when type changes
      if (field === 'type') {
        // QCM, MEMORY, MEMOTION, ARDOISE and RAFALE default to TEAM, SPEEDY defaults to PLAYER
        updates.pointsTarget = (value === 'QCM' || value === 'MEMORY' || value === 'MEMOTION' || value === 'ARDOISE' || value === 'RAFALE' || isPictoFamily(value)) ? 'TEAM' : 'PLAYER'
        // RAFALE (v8.0.0, #16, contrat rafale.md §3.3) — défauts distincts
        // du reste des types : durée de MANCHE (120s, pas 30s) et barème
        // de 2pts/bonne réponse (maquette rafale-v8.html §2). Uniquement
        // appliqué en ENTRANT dans RAFALE, jamais en sortant (une valeur
        // déjà saisie par l'admin pour un autre type n'est pas écrasée par
        // erreur si l'admin revient sur RAFALE après l'avoir quitté —
        // repris à l'identique à chaque sélection, cohérent avec le fait
        // que ces deux champs sont remis à zéro par handleNewQuestion/
        // chargés depuis la question par handleQuestionClick de toute façon).
        if (value === 'RAFALE') {
          updates.time = '120'
          updates.points = '2'
        }
        // PICTO (v13.0.0, #191, contrat picto.md §4) — durée de dessin pré-remplie à 90 s (30 à 300), en entrant seulement.
        if (isPictoFamily(value)) {
          updates.time = PICTO_TIME_DEFAULT
        }
        // INTRUS (v14.0.0, #332, intrus.md §3) — points 1 par bonne réponse, chronomètre 120 s, en entrant seulement
        if (value === 'INTRUS') {
          updates.points = '1'
          updates.time = '120'
          updates.pointsTarget = 'TEAM'
        }
        // RAFALE_PICTO (v13.1.0, #318) — points par mot trouvé : 10 par défaut, en entrant seulement
        if (value === 'RAFALE_PICTO') {
          updates.points = '10'
        }
      }
      return { ...prev, ...updates }
    })
  }

  // #216 — chips multi-sélection Catégories/Difficultés de l'éditeur RAFALE
  // (motif éprouvé : RafaleAIGenerateModal.jsx toggleCategory/toggleDifficulty).
  const toggleRafaleCategory = (key) => {
    setFormData(prev => ({
      ...prev,
      rafaleCategories: prev.rafaleCategories.includes(key)
        ? prev.rafaleCategories.filter(k => k !== key)
        : [...prev.rafaleCategories, key],
    }))
  }
  const toggleRafaleDifficulty = (d) => {
    setFormData(prev => ({
      ...prev,
      rafaleDifficulties: prev.rafaleDifficulties.includes(d)
        ? prev.rafaleDifficulties.filter(x => x !== d)
        : [...prev.rafaleDifficulties, d],
    }))
  }
  // Barème par étoile (216-Q7c, saisie libre) — clé = difficulté (string,
  // cohérent avec la carte JSON `map[int]int` reçue/envoyée en clés
  // decimales). 0/vide = pas de barème pour cette difficulté, repli sur le
  // champ générique POINTS de la manche (contrat §3.3).
  const handleRafalePointsByDifficultyChange = (d, value) => {
    setFormData(prev => ({
      ...prev,
      rafalePointsByDifficulty: { ...prev.rafalePointsByDifficulty, [String(d)]: parseInt(value) || 0 },
    }))
  }

  // #214 — un seul champ (field, value) générique, consommé par
  // <EntracteFields onChange> (même signature que dans EntracteConfigForm.jsx).
  const handleEntracteConfigChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      entracteConfig: { ...prev.entracteConfig, [field]: value },
    }))
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      setFormData(prev => ({ ...prev, media: file, existingMedia: null }))
    }
  }

  const handleFileAnswerChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      setFormData(prev => ({ ...prev, mediaAnswer: file, existingMediaAnswer: null }))
    }
  }

  // #219 — choix d'un nouveau fichier son : annule toute suppression en
  // attente (soundCleared) et efface le refus/avertissement précédent, le
  // fichier n'a pas encore été soumis au serveur.
  const handleSoundChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      setFormData(prev => ({ ...prev, sound: file, existingSound: null, soundCleared: false }))
      setSoundError(null)
      setSoundToast(null)
      // Durée recalculée par `onLoadedMetadata` du <audio> de pré-écoute dès
      // que le nouveau fichier est décodé — `null` entre-temps pour ne
      // jamais afficher la durée du fichier PRÉCÉDENT par erreur.
      setSoundDuration(null)
    }
  }

  // #235 — bloc « Son de la question » (extrait de son emplacement #219/#288 pour être
  // rendu aussi par MEMORY / MEMOTION (hôte) / ENTRACTE). « Chrono démarre » n'existe que
  // pour les types à chronomètre global : jamais pour ENTRACTE ni l'hôte MEMOTION.
  const renderQuestionSoundBlock = () => {
    const hasTimer = formData.type !== 'ENTRACTE' && formData.type !== 'MEMOTION' && formData.type !== 'ROUE'
    // Libellés de la maquette #235 : entracte / manche MEMOTION (hôte) / question.
    const soundBlockTitle = formData.type === 'ENTRACTE' ? 'Son de l\'entracte'
      : formData.type === 'MEMOTION' ? 'Son de la manche'
        : 'Son de la question'
    return (
      <>
                    {/* #219 — Son de la question, maquette question-sound-219.html
                        rév. 3 §01. Périmètre : exactement la garde ci-dessus
                        (SPEEDY/QCM/ARDOISE) — aucune garde propre à créer, plan
                        §0.2/§7 tâche 12. Question.SOUND reste structurellement
                        commun à tous les types côté modèle (plan §0.3) : cette
                        restriction est une décision d'éditeur, pas une garde
                        serveur. */}
                    <div className="form-group">
                      <label htmlFor="sound-input">
                        {soundBlockTitle}{' '}
                        <span className="section-hint">
                          (optionnel — WAV, 30 s maximum)
                        </span>
                      </label>
                      <input
                        id="sound-input"
                        type="file"
                        ref={soundInputRef}
                        onChange={handleSoundChange}
                        accept=".wav,audio/wav"
                      />
                      {(formData.sound || formData.existingSound) && (
                        <div className="sound-preview">
                          <div className="sound-preview-info">
                            <span className="sound-preview-name">
                              {formData.sound
                                ? formData.sound.name
                                : decodeURIComponent(formData.existingSound.split('/').pop())}
                            </span>
                            {/* Ajustement ergonomie QUALIF v11.1.0.1 — durée
                                lue par `onLoadedMetadata` ci-dessous, jamais
                                calculée autrement ; taille uniquement pour un
                                fichier fraîchement choisi (inconnue pour un
                                son déjà enregistré sans le retélécharger). */}
                            {(soundDuration != null || formData.sound) && (
                              <span className="sound-preview-meta">
                                {soundDuration != null && formatSoundDuration(soundDuration)}
                                {soundDuration != null && formData.sound && ' · '}
                                {formData.sound && `${(formData.sound.size / (1024 * 1024)).toFixed(1)} Mo`}
                              </span>
                            )}
                          </div>
                          <audio
                            key={soundObjectUrl || formData.existingSound}
                            controls
                            preload="metadata"
                            src={formData.sound ? soundObjectUrl : formData.existingSound}
                            onLoadedMetadata={(e) => {
                              const d = e.target.duration
                              if (Number.isFinite(d)) setSoundDuration(d)
                            }}
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setFormData(prev => ({ ...prev, sound: null, existingSound: null, soundCleared: true }))
                              setSoundError(null)
                              setSoundToast(null)
                              setSoundDuration(null)
                              if (soundInputRef.current) soundInputRef.current.value = ''
                            }}
                          >
                            Supprimer
                          </Button>
                        </div>
                      )}

                      {/* CA2 — le refus nomme sa cause (message serveur brut,
                          ValidateQuestionSound), jamais une étiquette générique. */}
                      {soundError && !(isPictoFamily(formData.type) && /PICTO_/.test(soundError)) && !(formData.type === 'INTRUS') && (
                        <p className="sound-error-message">✕ {soundError}</p>
                      )}

                      {/* Ajustement ergonomie QUALIF v11.1.0.2 — remplace les
                          2 options radio empilées (trop volumineuses, retour
                          QUALIF v11.1.0.1/.2) par un interrupteur compact sur
                          une seule ligne, patron `.quiz-switch` déjà utilisé
                          par QuizMetaForm.jsx (BackstagePage.css) — jamais un
                          nouveau composant de switch inventé. Comportement
                          inchangé : toujours monté dans cette même garde de
                          type, désactivé tant qu'aucun son n'est attaché,
                          lié au même `formData.soundTimerDelayed`. */}
                      {hasTimer && (() => {
                        const hasSound = !!(formData.sound || formData.existingSound)
                        const delayed = formData.soundTimerDelayed
                        return (
                          <div className={`sound-timer-toggle ${!hasSound ? 'disabled' : ''}`}>
                            <span className="sound-timer-toggle-label">Chrono démarre</span>
                            <span className="sound-timer-switch-group">
                              <span className={`sound-timer-switch-side ${!delayed ? 'active' : ''}`}>Début</span>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={delayed}
                                aria-label="Démarrer le chronomètre à la fin du son plutôt qu'en même temps"
                                className={`quiz-switch ${delayed ? 'on' : ''}`}
                                disabled={!hasSound}
                                onClick={() => handleInputChange('soundTimerDelayed', !delayed)}
                              />
                              <span className={`sound-timer-switch-side ${delayed ? 'active' : ''}`}>À la fin</span>
                            </span>
                          </div>
                        )
                      })()}

                      {/* #288 (contrat sound.md §13.2) — « Lecture : Une fois / En boucle », même patron que
                          « Chrono démarre » (.quiz-switch), désactivée seulement sans son. Combinable avec
                          « À la fin » (décision 2026-11-05) : aucune exclusivité. */}
                      {(() => {
                        const hasSound = !!(formData.sound || formData.existingSound)
                        const loop = formData.soundLoop
                        const delayed = formData.soundTimerDelayed
                        const hint = loop && delayed
                          ? 'Le chronomètre démarre à la fin du premier passage ; le son continue en boucle.'
                          : loop
                            ? 'Le son est rejoué jusqu\'à la fin du chronomètre.'
                            : 'Le son est joué une fois, puis s\'arrête.'
                        return (
                          <>
                            <div className={`sound-timer-toggle ${!hasSound ? 'disabled' : ''}`}>
                              <span className="sound-timer-toggle-label">Lecture</span>
                              <span className="sound-timer-switch-group">
                                <span className={`sound-timer-switch-side ${!loop ? 'active' : ''}`}>Une fois</span>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={loop}
                                  aria-label="Jouer le son en boucle jusqu'à la fin du chronomètre"
                                  className={`quiz-switch ${loop ? 'on' : ''}`}
                                  disabled={!hasSound}
                                  onClick={() => handleInputChange('soundLoop', !loop)}
                                />
                                <span className={`sound-timer-switch-side ${loop ? 'active' : ''}`}>En boucle</span>
                              </span>
                            </div>
                            <p className="sound-loop-hint">{hint}</p>
                          </>
                        )
                      })()}
                    </div>
      </>
    )
  }

  const handleQuestionClick = (question) => {
    setEditingId(question.ID)
    // #245 — champ « Manche » : manche actuelle de la question (inconnue / absente = « Sans manche »).
    const currentRound = rounds.some(r => r.ID === question.ROUND_ID) ? question.ROUND_ID : ''
    setFormRoundId(currentRound)
    setOriginalRoundId(currentRound)
    const qType = question.TYPE || 'SPEEDY'
    // Default pointsTarget based on type if not set
    const defaultTarget = (qType === 'QCM' || qType === 'MEMORY' || qType === 'ARDOISE' || qType === 'RAFALE') ? 'TEAM' : 'PLAYER'

    // Load memory pairs from question data
    let memoryPairs = [
      { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
      { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
    ]
    if (question.MEMORY_PAIRS && Array.isArray(question.MEMORY_PAIRS)) {
      memoryPairs = question.MEMORY_PAIRS.map(pair => ({
        id: pair.ID,
        card1: {
          text: pair.CARD1?.TEXT || '',
          image: pair.CARD1?.IMAGE || null,
          isImage: pair.CARD1?.IS_IMAGE || false,
        },
        card2: {
          text: pair.CARD2?.TEXT || '',
          image: pair.CARD2?.IMAGE || null,
          isImage: pair.CARD2?.IS_IMAGE || false,
        },
      }))
    }

    // Load memory config from question data
    let memoryConfig = {
      flipDelay: 3,
      pointsPerPair: 10,
      errorPenalty: 0,
      completionBonus: 0,
      useTimer: true,
      memorizeTime: 5,
      showDuringMemorize: true,
      revealDelay: 0.5,
    }
    if (question.MEMORY_CONFIG) {
      memoryConfig = {
        flipDelay: question.MEMORY_CONFIG.FLIP_DELAY || 3,
        pointsPerPair: question.MEMORY_CONFIG.POINTS_PER_PAIR || 10,
        errorPenalty: question.MEMORY_CONFIG.ERROR_PENALTY || 0,
        completionBonus: question.MEMORY_CONFIG.COMPLETION_BONUS || 0,
        useTimer: question.MEMORY_CONFIG.USE_TIMER !== false,
        memorizeTime: question.MEMORY_CONFIG.MEMORIZE_TIME || 5,
        showDuringMemorize: question.MEMORY_CONFIG.SHOW_DURING_MEMORIZE !== false,
        revealDelay: question.MEMORY_CONFIG.REVEAL_DELAY || 0.5,
      }
    }

    // Load MEMOTION cards from question data
    let motionCards = [
      { id: 'mc-1', rectoTheme: '', rectoImage: null, difficulty: 1, pointsRule: { mode: '', value: '' }, pointsRuleNotice: null, pointsRuleError: null, questionText: '', questionImage: null, answerText: '', answerImage: null,
        type: 'SPEEDY',
        qcmAnswers: { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
        qcmCorrect: '',
        qcmWrongPenalty: '0', // #254 : pénalité de mauvaise réponse (saisie 0 à 100, enregistrée en négatif)
        qcmWrongPenaltyDefault: true, // 0 « par défaut » : nouvelle question ou question sans le champ
        // #187 — OwnedFields MEMORY, valeurs de création (contrat §3.2,
        // DOIVENT rester synchronisées avec utils/motionCardLock.js
        // MEMORY_MODE_CREATION_VALUE/MEMORY_CONFIG_CREATION_VALUES).
        memoryMode: 'SOLO',
        memoryPairs: [
          { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
          { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
        ],
        memoryConfig: {
          flipDelay: 3, pointsPerPair: 10, errorPenalty: 0, completionBonus: 0,
          useTimer: true, memorizeTime: 5, showDuringMemorize: true, revealDelay: 0.5,
        },
        // #217 — OwnedFields RAFALE d'une carte MEMOTION, valeurs de création
        // (mode SOLO forcé, jamais exposé/écrit par cet éditeur — contrairement
        // à la manche RAFALE classique — contrat question-types.md §7.4).
        rafaleCategories: [],
        rafaleDifficulties: [],
        // 217-Q2 — bornée par LES DEUX (durée propre à la carte ET nombre de
        // questions), comme la manche RAFALE classique (TIME + RAFALE_MAX_QUESTIONS)
        // mais avec une durée SÉPARÉE de la manche hôte MEMOTION (rafaleRoundTime,
        // pas le TIME générique de formData qui reste celui de la manche entière).
        rafaleRoundTime: 120,
        rafaleQuestionTime: 3,
        rafaleMaxQuestions: 100,
      },
      { id: 'mc-2', rectoTheme: '', rectoImage: null, difficulty: 1, pointsRule: { mode: '', value: '' }, pointsRuleNotice: null, pointsRuleError: null, questionText: '', questionImage: null, answerText: '', answerImage: null,
        type: 'SPEEDY',
        qcmAnswers: { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
        qcmCorrect: '',
        qcmWrongPenalty: '0', // #254 : pénalité de mauvaise réponse (saisie 0 à 100, enregistrée en négatif)
        qcmWrongPenaltyDefault: true, // 0 « par défaut » : nouvelle question ou question sans le champ
        // #187 — voir commentaire OwnedFields MEMORY sur la carte mc-1 ci-dessus.
        memoryMode: 'SOLO',
        memoryPairs: [
          { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
          { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
        ],
        memoryConfig: {
          flipDelay: 3, pointsPerPair: 10, errorPenalty: 0, completionBonus: 0,
          useTimer: true, memorizeTime: 5, showDuringMemorize: true, revealDelay: 0.5,
        },
        // #217 — OwnedFields RAFALE d'une carte MEMOTION, valeurs de création
        // (mode SOLO forcé, jamais exposé/écrit par cet éditeur — contrairement
        // à la manche RAFALE classique — contrat question-types.md §7.4).
        rafaleCategories: [],
        rafaleDifficulties: [],
        // 217-Q2 — bornée par LES DEUX (durée propre à la carte ET nombre de
        // questions), comme la manche RAFALE classique (TIME + RAFALE_MAX_QUESTIONS)
        // mais avec une durée SÉPARÉE de la manche hôte MEMOTION (rafaleRoundTime,
        // pas le TIME générique de formData qui reste celui de la manche entière).
        rafaleRoundTime: 120,
        rafaleQuestionTime: 3,
        rafaleMaxQuestions: 100,
      },
    ]
    if (question.MOTION_CARDS && Array.isArray(question.MOTION_CARDS)) {
      motionCards = question.MOTION_CARDS.map(card => ({
        id: card.ID,
        rectoTheme: card.RECTO_THEME || '',
        rectoImage: card.RECTO_IMAGE || null,
        difficulty: card.DIFFICULTY || 1,
        // #190 — POINTS_RULE : défaut du type ou règle inapplicable → '' (champ
        // absent à l'envoi) ; seule une règle explicite ET applicable est conservée.
        ...loadMotionCardPointsRule(card),
        questionText: card.QUESTION_TEXT || '',
        questionImage: card.QUESTION_IMAGE || null,
        answerText: card.ANSWER_TEXT || '',
        answerImage: card.ANSWER_IMAGE || null,
        // #235 — son de la carte (sound.md §14.4). `soundOrig` : valeurs chargées, pour
        // n'envoyer les réglages que s'ils changent (la préservation est serveur).
        sound: null,
        existingSound: card.SOUND || null,
        soundTimerDelayed: card.SOUND_TIMER_DELAYED === true,
        soundLoop: card.SOUND_LOOP === true,
        soundCleared: false,
        soundOrig: { delayed: card.SOUND_TIMER_DELAYED === true, loop: card.SOUND_LOOP === true },
        // #184/B-F4 — TYPE absent/vide ⇒ SPEEDY (contrat §3, rétrocompatibilité
        // stricte : les 9 questions MEMOTION existantes n'ont pas ce champ).
        // Défauts QCM synchronisés avec motionCardLock.js (QCM_CREATION_VALUES).
        type: card.TYPE || 'SPEEDY',
        qcmAnswers: card.QCM_ANSWERS || { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
        qcmCorrect: card.QCM_CORRECT || '',
        // #279 (LOT-6) — une carte n'a plus d'indices : les champs d'une carte héritée
        // sont ignorés au chargement (jamais renvoyés), seul l'indicateur reste pour
        // afficher la ligne d'information.
        legacyHintsRemoved: !!card.QCM_HINTS_ENABLED,
        // #187 — MEMORY : mêmes défauts de création que les autres sites
        // (synchronisés avec motionCardLock.js, MEMORY_MODE_CREATION_VALUE/
        // MEMORY_CONFIG_CREATION_VALUES). MEMORY_PAIRS d'une carte suit le
        // même format que MEMORY_PAIRS d'une question (contrat §2, TypedContent
        // partagé) — même mapping que `memoryPairs` ci-dessus (question-scopé).
        memoryMode: card.MEMORY_MODE || 'SOLO',
        memoryPairs: (card.MEMORY_PAIRS && Array.isArray(card.MEMORY_PAIRS))
          ? card.MEMORY_PAIRS.map(pair => ({
              id: pair.ID,
              card1: { text: pair.CARD1?.TEXT || '', image: pair.CARD1?.IMAGE || null, isImage: pair.CARD1?.IS_IMAGE || false },
              card2: { text: pair.CARD2?.TEXT || '', image: pair.CARD2?.IMAGE || null, isImage: pair.CARD2?.IS_IMAGE || false },
            }))
          : [
              { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
              { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
            ],
        memoryConfig: card.MEMORY_CONFIG
          ? {
              flipDelay: card.MEMORY_CONFIG.FLIP_DELAY ?? 3,
              pointsPerPair: card.MEMORY_CONFIG.POINTS_PER_PAIR ?? 10,
              errorPenalty: card.MEMORY_CONFIG.ERROR_PENALTY ?? 0,
              completionBonus: card.MEMORY_CONFIG.COMPLETION_BONUS ?? 0,
              useTimer: card.MEMORY_CONFIG.USE_TIMER !== false,
              memorizeTime: card.MEMORY_CONFIG.MEMORIZE_TIME ?? 5,
              showDuringMemorize: card.MEMORY_CONFIG.SHOW_DURING_MEMORIZE !== false,
              revealDelay: card.MEMORY_CONFIG.REVEAL_DELAY ?? 0.5,
            }
          : { flipDelay: 3, pointsPerPair: 10, errorPenalty: 0, completionBonus: 0, useTimer: true, memorizeTime: 5, showDuringMemorize: true, revealDelay: 0.5 },
        // #217 — RAFALE d'une carte MEMOTION : toujours des listes complètes
        // dès la création par cet éditeur (mode SOLO forcé, jamais de forme
        // mono historique à convertir — contrairement à la manche RAFALE
        // classique, contrat §7.4).
        rafaleCategories: card.RAFALE_CATEGORIES || [],
        rafaleDifficulties: card.RAFALE_DIFFICULTIES || [],
        rafaleRoundTime: card.RAFALE_ROUND_TIME || 120,
        rafaleQuestionTime: card.RAFALE_QUESTION_TIME || 3,
        rafaleMaxQuestions: card.RAFALE_MAX_QUESTIONS || 100,
      }))
    }

    // Load MEMOTION points config from question data
    const mc = question.MOTION_CONFIG
    const motionConfig = {
      points1: mc?.POINTS_1_STAR ?? 1,
      points2: mc?.POINTS_2_STAR ?? 3,
      points3: mc?.POINTS_3_STAR ?? 5,
    }

    setFormData({
      question: question.QUESTION || '',
      answer: question.ANSWER || '',
      type: qType,
      category: question.CATEGORY || '',
      pointsTarget: question.POINTS_TARGET || defaultTarget,
      qcmAnswers: question.QCM_ANSWERS || { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
      qcmCorrect: question.QCM_CORRECT || '',
      qcmHintsEnabled: question.QCM_HINTS_ENABLED || false,
      qcmHintThreshold1: question.QCM_HINT_THRESHOLD_1 || 0.25,
      qcmHintThreshold2: question.QCM_HINT_THRESHOLD_2 || 0.125,
      qcmPenalty1: question.QCM_PENALTY_1 || 0.67,
      qcmPenalty2: question.QCM_PENALTY_2 || 0.33,
      // #254 : QCM_WRONG_PENALTY entier de −100 à 0 → saisie positive ; absent / hors bornes → 0 « par défaut »
      qcmWrongPenalty: Number.isInteger(question.QCM_WRONG_PENALTY) && question.QCM_WRONG_PENALTY >= -100 && question.QCM_WRONG_PENALTY <= 0
        ? String(-question.QCM_WRONG_PENALTY) : '0',
      qcmWrongPenaltyDefault: !(Number.isInteger(question.QCM_WRONG_PENALTY) && question.QCM_WRONG_PENALTY >= -100 && question.QCM_WRONG_PENALTY <= 0),
      memoryMode: question.MEMORY_MODE || 'SOLO',
      memoryPairs,
      memoryConfig,
      motionMode: question.MOTION_MODE || 'SOLO',
      motionCards,
      motionConfig,
      motionMemorizeDuration: question.MOTION_MEMORIZE_DURATION || 0,
      // ARDOISE fields
      ardoiseKeyboardType: question.ARDOISE_KEYBOARD_TYPE || 'AZERTY',
      // RAFALE fields (contrat rafale.md §3.3). #216 — rétro-compatibilité
      // mono → liste (précédent Go : EffectiveRafaleCategories/
      // EffectiveRafaleDifficulties, §3.3) : une manche enregistrée avant
      // #216 (CATEGORY/RAFALE_DIFFICULTY mono, listes absentes) charge
      // quand même ses valeurs dans l'éditeur multi, sans reconfiguration.
      rafaleCategories: effectiveRafaleCategories(question),
      rafaleDifficulties: effectiveRafaleDifficulties(question),
      rafalePointsByDifficulty: question.RAFALE_POINTS_BY_DIFFICULTY || {},
      rafaleMode: question.RAFALE_MODE || 'SOLO',
      rafaleQuestionTime: question.RAFALE_QUESTION_TIME || 3,
      rafaleMaxQuestions: question.RAFALE_MAX_QUESTIONS || 100,
      rafaleAlphabetical: question.RAFALE_ALPHABETICAL === true,
      rafaleWheelLayout: question.RAFALE_WHEEL_LAYOUT === 'arc' ? 'arc' : 'strip',
      // ROUE (#145) — ROUE_SHOW_LETTERS absent = true (le champ n'est écrit que pour false)
      pictoWords: Array.isArray(question.PICTO_WORDS) ? question.PICTO_WORDS : [],
      ...loadIntrusFields(question), // INTRUS (v14.0.0, #332)
      // Absent = WORDS : une question v13.0.0 reste « mots saisis » (picto.md §17.2)
      rafalePictoSource: question.RAFALE_PICTO_SOURCE === 'WORDS' ? 'WORDS' : 'RESERVOIR',
      rafalePictoWords: Array.isArray(question.RAFALE_PICTO_WORDS) ? question.RAFALE_PICTO_WORDS : [],
      rafalePictoCategories: Array.isArray(question.RAFALE_PICTO_CATEGORIES) ? question.RAFALE_PICTO_CATEGORIES : [],
      rafalePictoDifficulties: Array.isArray(question.RAFALE_PICTO_DIFFICULTIES) && question.RAFALE_PICTO_DIFFICULTIES.length ? question.RAFALE_PICTO_DIFFICULTIES : [1, 2, 3],
      rafalePictoPassCost: question.RAFALE_PICTO_PASS_COST || 0,
      rafalePictoPassLimit: question.RAFALE_PICTO_PASS_LIMIT === 1 ? 1 : 0,
      // absent = END (picto.md §17.2) : une question sans le champ est rechargée en « Finir la manche »
      rafalePictoPoolEnd: question.RAFALE_PICTO_POOL_END === 'LOOP' ? 'LOOP' : 'END',
      pictoSource: question.PICTO_SOURCE === 'RESERVOIR' ? 'RESERVOIR' : 'WORDS',
      pictoCategories: Array.isArray(question.PICTO_CATEGORIES) ? question.PICTO_CATEGORIES : [],
      pictoDifficulties: Array.isArray(question.PICTO_DIFFICULTIES) && question.PICTO_DIFFICULTIES.length ? question.PICTO_DIFFICULTIES : [1, 2, 3],
      rouePhrase: question.ROUE_PHRASE || '',
      rouePresentation: question.ROUE_PRESENTATION || '',
      roueMode: question.ROUE_MODE || 'TANT_QUE_JE_GAGNE',
      roueGainsRule: question.ROUE_GAINS_RULE || 'WINNER_ONLY',
      roueWheelLayout: question.ROUE_WHEEL_LAYOUT === 'arc' ? 'arc' : 'strip',
      roueShowLetters: question.ROUE_SHOW_LETTERS !== false,
      // #309 — champ présent = personnalisé, absent = suit le global (un fichier LOT-1 porte ROUE_BONUS_COUNT seul)
      roueWheelMaxPoints: Number.isInteger(question.ROUE_WHEEL_MAX_POINTS) ? question.ROUE_WHEEL_MAX_POINTS : null,
      roueWheelStep: Number.isInteger(question.ROUE_WHEEL_STEP) ? question.ROUE_WHEEL_STEP : null,
      roueWheelBankruptCount: Number.isInteger(question.ROUE_WHEEL_BANKRUPT_COUNT) ? question.ROUE_WHEEL_BANKRUPT_COUNT : null,
      roueWheelLoseTurnCount: Number.isInteger(question.ROUE_WHEEL_LOSE_TURN_COUNT) ? question.ROUE_WHEEL_LOSE_TURN_COUNT : null,
      roueBonusCount: Number.isInteger(question.ROUE_BONUS_COUNT) ? question.ROUE_BONUS_COUNT : null,
      roueBonusMode: question.ROUE_BONUS_MODE === 'PERMANENT' || question.ROUE_BONUS_MODE === 'EPHEMERAL' ? question.ROUE_BONUS_MODE : null,
      // Voyelles (#147) — absent = valeur par défaut (ROUE_BUY_VOWELS n'est écrit que pour false)
      roueBuyVowels: question.ROUE_BUY_VOWELS !== false,
      roueVowelTiming: question.ROUE_VOWEL_TIMING || 'BEFORE',
      roueVowelsBefore: question.ROUE_VOWELS_BEFORE || 'MANY',
      roueVowelsAfter: question.ROUE_VOWELS_AFTER || 'MANY',
      roueVowelPrice: Number.isInteger(question.ROUE_VOWEL_PRICE) ? question.ROUE_VOWEL_PRICE : 250,
      roueVowelGain: question.ROUE_VOWEL_GAIN || 'NONE',
      // ENTRACTE (#214) — ENTRACTE_CONFIG (nested, contrat backend
      // TypedContent.EntracteConfig) : mêmes défauts que la config globale
      // (EntracteConfigForm.jsx) si l'occurrence n'en porte pas encore.
      entracteConfig: {
        title: question.ENTRACTE_CONFIG?.TITLE ?? 'ENTRACTE',
        subtitle: question.ENTRACTE_CONFIG?.SUBTITLE ?? 'Retour dans 20mn',
        panelSize: question.ENTRACTE_CONFIG?.PANEL_SIZE ?? 65,
        animPeriod: question.ENTRACTE_CONFIG?.ANIM_PERIOD ?? 10,
        animIntensity: question.ENTRACTE_CONFIG?.ANIM_INTENSITY ?? 20,
        transitionMs: question.ENTRACTE_CONFIG?.TRANSITION_MS ?? 2000,
      },
      points: question.POINTS || '1',
      time: question.TIME || '30',
      media: null,
      existingMedia: question.MEDIA || null,
      mediaAnswer: null,
      existingMediaAnswer: question.MEDIA_ANSWER || null,
      // #219 — SOUND/SOUND_TIMER_DELAYED chargés quel que soit le type (le
      // champ est structurellement commun, plan §0.3) : rien n'empêche une
      // question MEMORY par ex. de porter déjà un SOUND si le périmètre de
      // l'éditeur s'élargit un jour — seul l'affichage ci-dessous le masque.
      sound: null,
      existingSound: question.SOUND || null,
      soundTimerDelayed: question.SOUND_TIMER_DELAYED || false,
      soundLoop: question.SOUND_LOOP === true,
      soundCleared: false,
      // Note d'explication — animateur seul (v6.4.x, #168)
      explanation: question.EXPLANATION || '',
    })
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    if (fileAnswerInputRef.current) {
      fileAnswerInputRef.current.value = ''
    }
    if (soundInputRef.current) {
      soundInputRef.current.value = ''
    }
    setSoundError(null)
    // Recalculée par `onLoadedMetadata` si la question chargée porte un son
    // (existingSound) — `null` entre-temps pour ne jamais montrer la durée
    // de la question PRÉCÉDEMMENT éditée.
    setSoundDuration(null)
  }

  const handleNewQuestion = () => {
    setEditingId(null)
    setFormRoundId('')
    setOriginalRoundId('')
    setFormData({
      question: '',
      answer: '',
      type: 'SPEEDY',
      category: '',
      pointsTarget: 'PLAYER',
      qcmAnswers: { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
      qcmCorrect: '',
      qcmHintsEnabled: false,
      qcmHintThreshold1: 0.25,
      qcmHintThreshold2: 0.125,
      qcmPenalty1: 0.67,
      qcmPenalty2: 0.33,
      qcmWrongPenalty: '0', // #254 : pénalité de mauvaise réponse (saisie 0 à 100, enregistrée en négatif)
      qcmWrongPenaltyDefault: true, // 0 « par défaut » : nouvelle question ou question sans le champ
      memoryMode: 'SOLO',
      memoryPairs: [
        { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
        { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
      ],
      memoryConfig: {
        flipDelay: 3,
        pointsPerPair: 10,
        errorPenalty: 0,
        completionBonus: 0,
        useTimer: true,
        memorizeTime: 5,
        showDuringMemorize: true,
        revealDelay: 0.5,
      },
      motionMode: 'SOLO',
      motionCards: [
        { id: 'mc-1', rectoTheme: '', rectoImage: null, difficulty: 1, pointsRule: { mode: '', value: '' }, pointsRuleNotice: null, pointsRuleError: null, questionText: '', questionImage: null, answerText: '', answerImage: null,
        type: 'SPEEDY',
        qcmAnswers: { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
        qcmCorrect: '',
        qcmWrongPenalty: '0', // #254 : pénalité de mauvaise réponse (saisie 0 à 100, enregistrée en négatif)
        qcmWrongPenaltyDefault: true, // 0 « par défaut » : nouvelle question ou question sans le champ
        // #187 — OwnedFields MEMORY, valeurs de création (contrat §3.2,
        // DOIVENT rester synchronisées avec utils/motionCardLock.js
        // MEMORY_MODE_CREATION_VALUE/MEMORY_CONFIG_CREATION_VALUES).
        memoryMode: 'SOLO',
        memoryPairs: [
          { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
          { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
        ],
        memoryConfig: {
          flipDelay: 3, pointsPerPair: 10, errorPenalty: 0, completionBonus: 0,
          useTimer: true, memorizeTime: 5, showDuringMemorize: true, revealDelay: 0.5,
        },
        // #217 — OwnedFields RAFALE d'une carte MEMOTION, valeurs de création
        // (mode SOLO forcé, jamais exposé/écrit par cet éditeur — contrairement
        // à la manche RAFALE classique — contrat question-types.md §7.4).
        rafaleCategories: [],
        rafaleDifficulties: [],
        // 217-Q2 — bornée par LES DEUX (durée propre à la carte ET nombre de
        // questions), comme la manche RAFALE classique (TIME + RAFALE_MAX_QUESTIONS)
        // mais avec une durée SÉPARÉE de la manche hôte MEMOTION (rafaleRoundTime,
        // pas le TIME générique de formData qui reste celui de la manche entière).
        rafaleRoundTime: 120,
        rafaleQuestionTime: 3,
        rafaleMaxQuestions: 100,
      },
        { id: 'mc-2', rectoTheme: '', rectoImage: null, difficulty: 1, pointsRule: { mode: '', value: '' }, pointsRuleNotice: null, pointsRuleError: null, questionText: '', questionImage: null, answerText: '', answerImage: null,
        type: 'SPEEDY',
        qcmAnswers: { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
        qcmCorrect: '',
        qcmWrongPenalty: '0', // #254 : pénalité de mauvaise réponse (saisie 0 à 100, enregistrée en négatif)
        qcmWrongPenaltyDefault: true, // 0 « par défaut » : nouvelle question ou question sans le champ
        // #187 — voir commentaire OwnedFields MEMORY sur la carte mc-1 ci-dessus.
        memoryMode: 'SOLO',
        memoryPairs: [
          { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
          { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
        ],
        memoryConfig: {
          flipDelay: 3, pointsPerPair: 10, errorPenalty: 0, completionBonus: 0,
          useTimer: true, memorizeTime: 5, showDuringMemorize: true, revealDelay: 0.5,
        },
        // #217 — OwnedFields RAFALE d'une carte MEMOTION, valeurs de création
        // (mode SOLO forcé, jamais exposé/écrit par cet éditeur — contrairement
        // à la manche RAFALE classique — contrat question-types.md §7.4).
        rafaleCategories: [],
        rafaleDifficulties: [],
        // 217-Q2 — bornée par LES DEUX (durée propre à la carte ET nombre de
        // questions), comme la manche RAFALE classique (TIME + RAFALE_MAX_QUESTIONS)
        // mais avec une durée SÉPARÉE de la manche hôte MEMOTION (rafaleRoundTime,
        // pas le TIME générique de formData qui reste celui de la manche entière).
        rafaleRoundTime: 120,
        rafaleQuestionTime: 3,
        rafaleMaxQuestions: 100,
      },
      ],
      motionConfig: { points1: 1, points2: 3, points3: 5 },
      motionMemorizeDuration: 0,
      // ARDOISE fields
      ardoiseKeyboardType: 'AZERTY',
      // RAFALE fields — voir commentaire de l'état initial (useState
      // ci-dessus) pour le détail des champs.
      rafaleCategories: [],
      rafaleDifficulties: [],
      rafalePointsByDifficulty: {},
      rafaleMode: 'SOLO',
      rafaleQuestionTime: 3,
      rafaleMaxQuestions: 100,
      rafaleAlphabetical: false,
      rafaleWheelLayout: 'strip',
      pictoWords: [],
      ...defaultIntrusFields(),
      pictoSource: 'RESERVOIR',
      pictoCategories: [],
      pictoDifficulties: [1, 2, 3],
      rafalePictoSource: 'RESERVOIR',
      rafalePictoWords: [],
      rafalePictoCategories: [],
      rafalePictoDifficulties: [1, 2, 3],
      rafalePictoPassCost: 0,
      rafalePictoPassLimit: 0,
      rafalePictoPoolEnd: 'LOOP',
      // ROUE fields (#145) — voir état initial
      rouePhrase: '',
      rouePresentation: '',
      roueMode: 'TANT_QUE_JE_GAGNE',
      roueGainsRule: 'WINNER_ONLY',
      roueWheelLayout: 'strip',
      roueShowLetters: true,
      roueWheelMaxPoints: null,
      roueWheelStep: null,
      roueWheelBankruptCount: null,
      roueWheelLoseTurnCount: null,
      roueBonusCount: null,
      roueBonusMode: null,
      roueBuyVowels: true,
      roueVowelTiming: 'BEFORE',
      roueVowelsBefore: 'MANY',
      roueVowelsAfter: 'MANY',
      roueVowelPrice: 250,
      roueVowelGain: 'NONE',
      // ENTRACTE fields — voir commentaire de l'état initial (useState
      // ci-dessus) pour le détail des champs.
      entracteConfig: { title: 'ENTRACTE', subtitle: 'Retour dans 20mn', panelSize: 65, animPeriod: 10, animIntensity: 20, transitionMs: 2000 },
      points: '1',
      time: '30',
      media: null,
      existingMedia: null,
      mediaAnswer: null,
      existingMediaAnswer: null,
      // #219 — voir commentaire de l'état initial (useState ci-dessus).
      sound: null,
      existingSound: null,
      soundTimerDelayed: false,
      soundLoop: false,
      soundCleared: false,
      // Note d'explication — animateur seul (v6.4.x, #168)
      explanation: '',
    })
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    if (fileAnswerInputRef.current) {
      fileAnswerInputRef.current.value = ''
    }
    if (soundInputRef.current) {
      soundInputRef.current.value = ''
    }
    setSoundError(null)
    setSoundDuration(null)
  }

  const handleQcmAnswerChange = (color, value) => {
    setFormData(prev => ({
      ...prev,
      qcmAnswers: { ...prev.qcmAnswers, [color]: value }
    }))
  }

  // Memory handlers
  const handleAddMemoryPair = () => {
    setFormData(prev => {
      if (prev.memoryPairs.length >= 12) return prev // Max 12 pairs
      const maxId = Math.max(...prev.memoryPairs.map(p => p.id), 0)
      return {
        ...prev,
        memoryPairs: [
          ...prev.memoryPairs,
          { id: maxId + 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } }
        ]
      }
    })
  }

  const handleRemoveMemoryPair = (pairId) => {
    setFormData(prev => {
      if (prev.memoryPairs.length <= 2) return prev // Min 2 pairs
      return {
        ...prev,
        memoryPairs: prev.memoryPairs.filter(p => p.id !== pairId)
      }
    })
  }

  const handleMemoryCardChange = (pairId, cardKey, field, value) => {
    setFormData(prev => ({
      ...prev,
      memoryPairs: prev.memoryPairs.map(pair => {
        if (pair.id !== pairId) return pair
        const card = { ...pair[cardKey] }
        if (field === 'type') {
          // Toggle between text and image
          card.isImage = value === 'image'
          if (card.isImage) {
            card.text = ''
          } else {
            card.image = null
          }
        } else if (field === 'text') {
          card.text = value
        } else if (field === 'image') {
          card.image = value
        }
        return { ...pair, [cardKey]: card }
      })
    }))
  }

  const handleMemoryConfigChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      memoryConfig: { ...prev.memoryConfig, [field]: value }
    }))
  }

  const getMemoryGridColumns = (pairCount) => {
    const cardCount = pairCount * 2
    if (cardCount <= 4) return 2
    if (cardCount <= 8) return 4
    if (cardCount <= 12) return 4
    if (cardCount <= 16) return 4
    if (cardCount <= 20) return 5
    return 6
  }

  // MEMOTION handlers
  const handleAddMotionCard = () => {
    setFormData(prev => {
      if (prev.motionCards.length >= 12) return prev // Max 12 cards
      const idx = prev.motionCards.length + 1
      const newId = `mc-${Date.now()}`
      return {
        ...prev,
        motionCards: [
          ...prev.motionCards,
          { id: newId, rectoTheme: '', rectoImage: null, difficulty: 1, pointsRule: { mode: '', value: '' }, pointsRuleNotice: null, pointsRuleError: null, questionText: '', questionImage: null, answerText: '', answerImage: null,
        type: 'SPEEDY',
        qcmAnswers: { RED: '', GREEN: '', YELLOW: '', BLUE: '' },
        qcmCorrect: '',
        qcmWrongPenalty: '0', // #254 : pénalité de mauvaise réponse (saisie 0 à 100, enregistrée en négatif)
        qcmWrongPenaltyDefault: true, // 0 « par défaut » : nouvelle question ou question sans le champ
        // #187 — voir commentaire OwnedFields MEMORY, useState initial (mc-1).
        memoryMode: 'SOLO',
        memoryPairs: [
          { id: 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
          { id: 2, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
        ],
        memoryConfig: {
          flipDelay: 3, pointsPerPair: 10, errorPenalty: 0, completionBonus: 0,
          useTimer: true, memorizeTime: 5, showDuringMemorize: true, revealDelay: 0.5,
        },
        // #217 — OwnedFields RAFALE d'une carte MEMOTION, valeurs de création
        // (mode SOLO forcé, jamais exposé/écrit par cet éditeur — contrairement
        // à la manche RAFALE classique — contrat question-types.md §7.4).
        rafaleCategories: [],
        rafaleDifficulties: [],
        // 217-Q2 — bornée par LES DEUX (durée propre à la carte ET nombre de
        // questions), comme la manche RAFALE classique (TIME + RAFALE_MAX_QUESTIONS)
        // mais avec une durée SÉPARÉE de la manche hôte MEMOTION (rafaleRoundTime,
        // pas le TIME générique de formData qui reste celui de la manche entière).
        rafaleRoundTime: 120,
        rafaleQuestionTime: 3,
        rafaleMaxQuestions: 100,
      },
        ]
      }
    })
  }

  const handleRemoveMotionCard = (cardId) => {
    setFormData(prev => {
      if (prev.motionCards.length <= 2) return prev // Min 2 cards
      return { ...prev, motionCards: prev.motionCards.filter(c => c.id !== cardId) }
    })
  }

  const handleMotionCardChange = (cardId, field, value) => {
    setFormData(prev => ({
      ...prev,
      motionCards: prev.motionCards.map(c => {
        if (c.id !== cardId) return c
        const next = { ...c, [field]: value }
        // #190 — le barème est un champ de carte (ne verrouille jamais le type) ;
        // sa modification efface l'avertissement et l'erreur précédents.
        if (field === 'pointsRule') {
          next.pointsRuleNotice = null
          next.pointsRuleError = null
        }
        // #190 — changement de type : une règle inapplicable au nouveau type est
        // remise au défaut (avertissement bref), une règle encore applicable est conservée.
        if (field === 'type') Object.assign(next, adaptPointsRuleToType(c.pointsRule, value))
        return next
      })
    }))
  }

  // #187 — sous-éditeur MEMORY d'une carte MEMOTION. Même mécanique que les
  // handlers `handleAddMemoryPair`/`handleRemoveMemoryPair`/
  // `handleMemoryCardChange` (hôte question, ci-dessus), mais scopée à la
  // carte `cardId` — pas de handler générique partagé (le state de la carte
  // vit sous `motionCards[i].memoryPairs`, pas au niveau racine de `formData`).
  const handleAddMotionCardMemoryPair = (cardId) => {
    setFormData(prev => ({
      ...prev,
      motionCards: prev.motionCards.map(c => {
        if (c.id !== cardId) return c
        const pairs = c.memoryPairs || []
        if (pairs.length >= 12) return c // Max 12 paires, même borne que l'hôte question
        const maxId = Math.max(...pairs.map(p => p.id), 0)
        return {
          ...c,
          memoryPairs: [
            ...pairs,
            { id: maxId + 1, card1: { text: '', image: null, isImage: false }, card2: { text: '', image: null, isImage: false } },
          ],
        }
      }),
    }))
  }

  const handleRemoveMotionCardMemoryPair = (cardId, pairId) => {
    setFormData(prev => ({
      ...prev,
      motionCards: prev.motionCards.map(c => {
        if (c.id !== cardId) return c
        const pairs = c.memoryPairs || []
        if (pairs.length <= 2) return c // Min 2 paires, même borne que l'hôte question
        return { ...c, memoryPairs: pairs.filter(p => p.id !== pairId) }
      }),
    }))
  }

  const handleMotionCardMemoryCardChange = (cardId, pairId, cardKey, field, value) => {
    setFormData(prev => ({
      ...prev,
      motionCards: prev.motionCards.map(c => {
        if (c.id !== cardId) return c
        return {
          ...c,
          memoryPairs: (c.memoryPairs || []).map(pair => {
            if (pair.id !== pairId) return pair
            const cardSide = { ...pair[cardKey] }
            if (field === 'type') {
              cardSide.isImage = value === 'image'
              if (cardSide.isImage) cardSide.text = ''
              else cardSide.image = null
            } else if (field === 'text') {
              cardSide.text = value
            } else if (field === 'image') {
              cardSide.image = value
            }
            return { ...pair, [cardKey]: cardSide }
          }),
        }
      }),
    }))
  }

  const handleMotionCardMemoryConfigChange = (cardId, field, value) => {
    setFormData(prev => ({
      ...prev,
      motionCards: prev.motionCards.map(c => c.id !== cardId ? c : {
        ...c,
        memoryConfig: { ...c.memoryConfig, [field]: value },
      }),
    }))
  }

  // #217 — sous-éditeur RAFALE d'une carte MEMOTION. Même mécanique que les
  // handlers de manche classique (toggleRafaleCategory/toggleRafaleDifficulty),
  // scopée à `cardId` — patron handleMotionCardMemoryConfigChange ci-dessus.
  // Pas d'équivalent carte pour handleRafalePointsByDifficultyChange : le
  // barème par difficulté n'a pas de sens en carte (contrat rafale.md §14.2,
  // STARS_PRORATA sur le DIFFICULTY commun de la carte, comme MEMORY, #217-Q4).
  const toggleMotionCardRafaleCategory = (cardId, key) => {
    setFormData(prev => ({
      ...prev,
      motionCards: prev.motionCards.map(c => c.id !== cardId ? c : {
        ...c,
        rafaleCategories: c.rafaleCategories.includes(key)
          ? c.rafaleCategories.filter(k => k !== key)
          : [...c.rafaleCategories, key],
      }),
    }))
  }

  const toggleMotionCardRafaleDifficulty = (cardId, d) => {
    setFormData(prev => ({
      ...prev,
      motionCards: prev.motionCards.map(c => c.id !== cardId ? c : {
        ...c,
        rafaleDifficulties: c.rafaleDifficulties.includes(d)
          ? c.rafaleDifficulties.filter(x => x !== d)
          : [...c.rafaleDifficulties, d],
      }),
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    // For normal questions, need question and answer
    // For QCM, need question and at least the correct answer filled
    // For Memory, need question and at least 2 valid pairs
    // ROUE (#145) — pas d'énoncé : la phrase est validée par le serveur (aperçu) ; bouton désactivé tant qu'elle est refusée
    if (formData.type === 'ROUE') {
      if (!formData.rouePhrase.trim() || !roueValid || !roueWheelValid || !validVowelPrice(formData.roueVowelPrice ?? 250)) return
    } else if (isPictoFamily(formData.type)) {
      // PICTO / RAFALE_PICTO (#191, #318) — pas de réponse ; mots et durée vérifiés ici pour les bornes seulement, le reste est refusé par le serveur
      if (!formData.question || !isPictoReady(formData, isRafalePicto(formData.type) ? RAFALE_PICTO_FIELDS : PICTO_FIELDS)) return
    } else if (!formData.question) return
    // INTRUS (#332) — bornes contrôlées en amont ; le serveur fait foi (refus affiché sur la ligne fautive)
    if (formData.type === 'INTRUS') {
      const problem = intrusProblem(formData)
      if (problem) { setSoundError(problem); return } // message visible dans l'éditeur (plus de refus muet)
    }
    if (formData.type === 'SPEEDY' && !formData.answer) return
    if (formData.type === 'ARDOISE' && !formData.answer) return
    if (formData.type === 'QCM' && (!formData.qcmCorrect || !formData.qcmAnswers[formData.qcmCorrect])) return
    if (formData.type === 'QCM' && !isWrongPenaltyValid(formData.qcmWrongPenalty)) return // #254
    if (formData.type === 'MEMORY') {
      // Validate at least 2 pairs with all cards filled
      const validPairs = formData.memoryPairs.filter(pair => {
        const card1Valid = pair.card1.isImage ? pair.card1.image : pair.card1.text
        const card2Valid = pair.card2.isImage ? pair.card2.image : pair.card2.text
        return card1Valid && card2Valid
      })
      if (validPairs.length < 2) return
    }
    if (formData.type === 'MEMOTION') {
      // Validate at least 2 cards with theme
      const validCards = formData.motionCards.filter(c => c.rectoTheme.trim())
      if (validCards.length < 2) return
      // #190 — Montant fixe / Par unité sans montant entier 1–999 : enregistrement
      // bloqué côté client (le serveur renverrait POINTS_RULE_VALUE_REQUIRED), erreur
      // affichée sur la ligne « Points » de la carte concernée.
      const pointsRuleErrors = {}
      validCards.forEach(c => {
        const err = pointsRuleValueError(c.pointsRule)
        if (err) pointsRuleErrors[c.id] = err
      })
      if (Object.keys(pointsRuleErrors).length > 0) {
        setFormData(prev => ({
          ...prev,
          motionCards: prev.motionCards.map(c => ({ ...c, pointsRuleError: pointsRuleErrors[c.id] || null })),
        }))
        return
      }
    }
    if (formData.type === 'RAFALE' && (formData.rafaleCategories.length === 0 || formData.rafaleDifficulties.length === 0)) {
      // code-review-20260829-163049.md [MAJEUR], réouvert #216 — au moins
      // une catégorie ET une difficulté sont FONCTIONNELLEMENT REQUISES
      // pour RAFALE : c'est le filtre de pioche du réservoir (contrat §7).
      // Un filtre vide garantirait un pool vide (ErrRafalePoolEmpty) dès le
      // lancement — défense en profondeur, en plus du blocage côté
      // GamePage.jsx (rafaleBlocked). Même style que la validation
      // MEMORY/MEMOTION ci-dessus (retour silencieux, aucun POST envoyé).
      return
    }
    setIsUploading(true)

    const data = new FormData()
    // #245 — manche d'une NOUVELLE question (« + Question » d'une manche ou liste « Manche ») ; à la modification,
    // ROUND_ID est conservé par le serveur : un changement de manche passe par ROUNDS_UPDATE (après l'enregistrement).
    if (!editingId && formRoundId) data.append('round_id', formRoundId)
    if (editingId) {
      data.append('number', editingId)
    }
    // ROUE : la phrase ne transite jamais par le champ générique « question » (visible TV, contrat roue.md §9)
    data.append('question', formData.type === 'ROUE' ? (formData.rouePresentation.trim() || 'Roue de la Fortune') : formData.question)
    data.append('type', formData.type)
    // Rafale Picto sur le pool : pas de sélecteur unique, la catégorie du crédit = première catégorie du filtre
    // (toujours le filtre : le sélecteur unique est masqué, une catégorie préexistante du formulaire ne doit pas l'emporter)
    const creditCategory = formData.type === 'RAFALE_PICTO' && formData.rafalePictoSource === 'RESERVOIR'
      ? (formData.rafalePictoCategories || [])[0]
      : formData.category
    if (creditCategory) {
      data.append('category', creditCategory)
    }
    data.append('points_target', formData.pointsTarget)
    data.append('points', formData.points)
    data.append('time', formData.time)
    // Note d'explication — animateur seul (v6.4.x, #168). Piège
    // handleUploadQuestion (backend) : sans cette lecture explicite, la note
    // serait détruite à chaque édition. Vidé si le champ est vide — c'est le
    // mécanisme d'effacement, sans code dédié côté serveur.
    data.append('explanation', formData.explanation || '')

    if (formData.type === 'SPEEDY') {
      data.append('answer', formData.answer)
    } else if (formData.type === 'ARDOISE') {
      // ARDOISE mode — store answer (correct response, shown to admin only) and keyboard type
      data.append('answer', formData.answer)
      data.append('ardoise_keyboard_type', formData.ardoiseKeyboardType || 'AZERTY')
    } else if (formData.type === 'QCM') {
      // QCM mode - send QCM answers and correct answer
      data.append('qcm_answers', JSON.stringify(formData.qcmAnswers))
      data.append('qcm_correct', formData.qcmCorrect)
      // The answer field contains the correct answer text for display
      data.append('answer', formData.qcmAnswers[formData.qcmCorrect])
      // QCM hints enabled flag and thresholds
      // #254 : pénalité de mauvaise réponse, saisie 0 à 100 → enregistrée en négatif (0 = aucune pénalité).
      // Distincte des coefficients d'indices (qcm_penalty_1/2) ci-dessous.
      data.append('qcm_wrong_penalty', String(-Number(formData.qcmWrongPenalty)).replace('-0', '0'))
      data.append('qcm_hints_enabled', formData.qcmHintsEnabled ? 'true' : 'false')
      if (formData.qcmHintsEnabled) {
        data.append('qcm_hint_threshold_1', formData.qcmHintThreshold1.toString())
        data.append('qcm_hint_threshold_2', formData.qcmHintThreshold2.toString())
        data.append('qcm_penalty_1', formData.qcmPenalty1.toString())
        data.append('qcm_penalty_2', formData.qcmPenalty2.toString())
      }
    } else if (formData.type === 'MEMORY') {
      // Memory mode - send pairs, config, and mode
      data.append('MEMORY_MODE', formData.memoryMode)

      // Serialize pairs (convert File objects to flags, actual files uploaded separately)
      const serializedPairs = formData.memoryPairs.map(pair => ({
        ID: pair.id,
        CARD1: {
          TEXT: pair.card1.isImage ? '' : pair.card1.text,
          IMAGE: typeof pair.card1.image === 'string' ? pair.card1.image : '',
          IS_IMAGE: pair.card1.isImage,
        },
        CARD2: {
          TEXT: pair.card2.isImage ? '' : pair.card2.text,
          IMAGE: typeof pair.card2.image === 'string' ? pair.card2.image : '',
          IS_IMAGE: pair.card2.isImage,
        },
      }))
      data.append('memory_pairs', JSON.stringify(serializedPairs))

      // Send config
      const config = {
        FLIP_DELAY: formData.memoryConfig.flipDelay,
        POINTS_PER_PAIR: formData.memoryConfig.pointsPerPair,
        ERROR_PENALTY: formData.memoryConfig.errorPenalty,
        COMPLETION_BONUS: formData.memoryConfig.completionBonus,
        USE_TIMER: formData.memoryConfig.useTimer,
        MEMORIZE_TIME: formData.memoryConfig.memorizeTime,
        SHOW_DURING_MEMORIZE: formData.memoryConfig.showDuringMemorize,
        REVEAL_DELAY: formData.memoryConfig.revealDelay,
      }
      data.append('memory_config', JSON.stringify(config))

      // Append image files
      formData.memoryPairs.forEach(pair => {
        if (pair.card1.image instanceof File) {
          data.append(`memory_card_${pair.id}_1`, pair.card1.image)
        }
        if (pair.card2.image instanceof File) {
          data.append(`memory_card_${pair.id}_2`, pair.card2.image)
        }
      })

      // Set answer to number of pairs for display
      data.append('answer', `${formData.memoryPairs.length} paires`)
    } else if (formData.type === 'MEMOTION') {
      // MEMOTION mode — serialize cards and mode
      data.append('MOTION_MODE', formData.motionMode)

      // #184/B-F4 — TYPE explicite + contenu propre au type de la carte
      // (contrat §3.1/§7) : SPEEDY porte ANSWER_TEXT/ANSWER_IMAGE (historique,
      // inchangé), QCM porte les champs TypedContent partagés avec Question
      // (mêmes noms JSON, §2). Jamais les deux à la fois — c'est exactement
      // ce que vérifie le serveur (CARD_TYPE_CONTENT_MISMATCH, B-B2).
      const serializedCards = formData.motionCards.map(card => {
        const cardType = card.type || 'SPEEDY'
        const base = {
          ID: card.id,
          TYPE: cardType,
          RECTO_THEME: card.rectoTheme,
          RECTO_IMAGE: typeof card.rectoImage === 'string' ? card.rectoImage : '',
          DIFFICULTY: card.difficulty,
          // #190 — mode '' = défaut du type = clé ABSENTE (jamais écrite, contrat §6.2) ;
          // VALUE seulement pour FIXED / PER_UNIT.
          ...serializePointsRule(card.pointsRule),
          QUESTION_TEXT: card.questionText,
          QUESTION_IMAGE: typeof card.questionImage === 'string' ? card.questionImage : '',
        }
        if (cardType === 'QCM') {
          return {
            ...base,
            QCM_ANSWERS: card.qcmAnswers,
            QCM_CORRECT: card.qcmCorrect,
            // #279 — jamais d'indices sur une carte : les 5 clés ne sont pas envoyées.
          }
        }
        if (cardType === 'MEMORY') {
          // #187 — MEMORY_MODE toujours "SOLO" : jamais exposé dans
          // l'éditeur de carte (ignoré par le moteur en contexte carte,
          // contrat §6.3 — une seule équipe, celle de la manche MEMOTION en
          // cours), donc jamais écarté de sa valeur de création côté client.
          // POINTS_RULE : sérialisée dans `base` (#190) — absente = STARS_PRORATA
          // par défaut côté serveur (contrat §6.3).
          return {
            ...base,
            MEMORY_MODE: 'SOLO',
            MEMORY_PAIRS: (card.memoryPairs || []).map(pair => ({
              ID: pair.id,
              CARD1: {
                TEXT: pair.card1.isImage ? '' : pair.card1.text,
                IMAGE: typeof pair.card1.image === 'string' ? pair.card1.image : '',
                IS_IMAGE: pair.card1.isImage,
              },
              CARD2: {
                TEXT: pair.card2.isImage ? '' : pair.card2.text,
                IMAGE: typeof pair.card2.image === 'string' ? pair.card2.image : '',
                IS_IMAGE: pair.card2.isImage,
              },
            })),
            // Les trois réglages de points (POINTS_PER_PAIR/ERROR_PENALTY/
            // COMPLETION_BONUS) sont envoyés pour la cohérence du format
            // (même structure MEMORY_CONFIG qu'en hôte question) mais SANS
            // AUCUNE AUTORITÉ en contexte carte (contrat §6.1/§6.3) — le
            // moteur ne les lit jamais au moment de créditer une carte.
            MEMORY_CONFIG: {
              FLIP_DELAY: card.memoryConfig?.flipDelay ?? 3,
              POINTS_PER_PAIR: card.memoryConfig?.pointsPerPair ?? 10,
              ERROR_PENALTY: card.memoryConfig?.errorPenalty ?? 0,
              COMPLETION_BONUS: card.memoryConfig?.completionBonus ?? 0,
              USE_TIMER: card.memoryConfig?.useTimer ?? true,
              MEMORIZE_TIME: card.memoryConfig?.memorizeTime ?? 5,
              SHOW_DURING_MEMORIZE: card.memoryConfig?.showDuringMemorize ?? true,
              REVEAL_DELAY: card.memoryConfig?.revealDelay ?? 0.5,
            },
          }
        }
        if (cardType === 'RAFALE') {
          // #217 — mini-manche RAFALE d'une carte MEMOTION, mode SOLO forcé
          // (jamais envoyé/exposé — contrairement à RAFALE_MODE de la manche
          // classique, aucun sens en contexte carte, une seule équipe joue
          // la carte). QUESTION_TEXT/QUESTION_IMAGE de `base` ci-dessus
          // n'ont pas de sens pour ce type (pas de question propre à la
          // carte) — laissés tels quels (vides, l'éditeur ne les remplit
          // jamais pour RAFALE) plutôt que de complexifier `base` avec une
          // exception par type.
          return {
            ...base,
            RAFALE_CATEGORIES: card.rafaleCategories,
            RAFALE_DIFFICULTIES: card.rafaleDifficulties,
            RAFALE_ROUND_TIME: card.rafaleRoundTime,
            RAFALE_QUESTION_TIME: card.rafaleQuestionTime,
            RAFALE_MAX_QUESTIONS: card.rafaleMaxQuestions,
          }
        }
        return {
          ...base,
          ANSWER_TEXT: card.answerText,
          ANSWER_IMAGE: typeof card.answerImage === 'string' ? card.answerImage : '',
        }
      })
      data.append('motion_cards', JSON.stringify(serializedCards))
      data.append('motion_config', JSON.stringify({
        POINTS_1_STAR: parseInt(formData.motionConfig?.points1) || 1,
        POINTS_2_STAR: parseInt(formData.motionConfig?.points2) || 3,
        POINTS_3_STAR: parseInt(formData.motionConfig?.points3) || 5,
      }))
      data.append('MOTION_MEMORIZE_DURATION', String(formData.motionMemorizeDuration || 0))

      // Append image files (per face, per card)
      formData.motionCards.forEach(card => {
        if (card.rectoImage instanceof File) data.append(`motion_card_${card.id}_recto`, card.rectoImage)
        if (card.questionImage instanceof File) data.append(`motion_card_${card.id}_question`, card.questionImage)
        if (card.answerImage instanceof File) data.append(`motion_card_${card.id}_answer`, card.answerImage)
        // #235 — son de carte : jamais reconstruit ni effacé côté front ; on n'envoie que ce qui
        // change (nouveau fichier, suppression explicite, réglages modifiés).
        if (card.sound instanceof File) {
          data.append(`motion_card_${card.id}_sound`, card.sound)
          data.append(`motion_card_${card.id}_sound_timer_delayed`, card.soundTimerDelayed ? 'true' : 'false')
          data.append(`motion_card_${card.id}_sound_loop`, card.soundLoop ? 'true' : 'false')
        } else if (card.soundCleared) {
          data.append(`motion_card_${card.id}_sound_cleared`, 'true')
        } else if (card.existingSound && card.soundOrig) {
          if (!!card.soundTimerDelayed !== card.soundOrig.delayed) {
            data.append(`motion_card_${card.id}_sound_timer_delayed`, card.soundTimerDelayed ? 'true' : 'false')
          }
          if (!!card.soundLoop !== card.soundOrig.loop) {
            data.append(`motion_card_${card.id}_sound_loop`, card.soundLoop ? 'true' : 'false')
          }
        }
        // #187 — images de paires MEMORY. MediaSlots d'une carte MEMORY =
        // "recto + N paires" (contrat §7, aucun slot `question`/`answer`) :
        // convention retenue pour le nom de champ, coordonnée avec
        // dev-backend (`handleUploadQuestion` doit lire les mêmes clés) —
        // motion_card_<cardID>_pair_<pairID>_1 / _2, extension du patron
        // `motion_card_<cardID>_<slot>` du contrat avec un slot dynamique
        // par paire (même esprit que `memory_card_<pairID>_1/2` question-scopé).
        if ((card.type || 'SPEEDY') === 'MEMORY') {
          ;(card.memoryPairs || []).forEach(pair => {
            if (pair.card1.image instanceof File) data.append(`motion_card_${card.id}_pair_${pair.id}_1`, pair.card1.image)
            if (pair.card2.image instanceof File) data.append(`motion_card_${card.id}_pair_${pair.id}_2`, pair.card2.image)
          })
        }
      })

      // Set answer to number of cards for display
      data.append('answer', `${formData.motionCards.length} cartes`)
    } else if (formData.type === 'RAFALE') {
      // RAFALE mode — configuration de manche (contrat rafale.md §3.3),
      // aucun énoncé/réponse propre (les questions viennent du réservoir,
      // /admin/rafale).
      // #216 — RAFALE_CATEGORIES/RAFALE_DIFFICULTIES/RAFALE_POINTS_BY_DIFFICULTY
      // (listes/carte) deviennent la source de vérité, envoyées en JSON-encodé
      // dans le formulaire multipart (même convention que motion_config,
      // contrat §3.3 "Format multipart"). Les champs mono CATEGORY générique/
      // RAFALE_DIFFICULTY ne sont plus émis par cet éditeur (rétro-
      // compatibilité en LECTURE seulement, côté serveur — EffectiveRafale*).
      data.append('RAFALE_CATEGORIES', JSON.stringify(formData.rafaleCategories))
      data.append('RAFALE_DIFFICULTIES', JSON.stringify(formData.rafaleDifficulties))
      data.append('RAFALE_POINTS_BY_DIFFICULTY', JSON.stringify(formData.rafalePointsByDifficulty))
      data.append('RAFALE_MODE', formData.rafaleMode)
      data.append('RAFALE_QUESTION_TIME', String(formData.rafaleQuestionTime))
      data.append('RAFALE_MAX_QUESTIONS', String(formData.rafaleMaxQuestions))
      // #282 — champs multipart en minuscules (contrat rafale.md §15.2)
      data.append('rafale_alphabetical', formData.rafaleAlphabetical ? 'true' : 'false')
      data.append('rafale_wheel_layout', formData.rafaleWheelLayout === 'arc' ? 'arc' : 'strip')
      // Réponse d'affichage dans la liste des questions (patron MEMORY/
      // MEMOTION ci-dessus — `answer` reste un champ purement informatif,
      // repli textuel pour tout consommateur qui n'afficherait pas les chips
      // dédiées de QuestionCard.jsx).
      data.append('answer', `${formData.rafaleCategories.join('/') || '?'} - ${formData.rafaleDifficulties.map(d => '★'.repeat(d)).join(', ')}`)
    } else if (formData.type === 'INTRUS') {
      // INTRUS (#332, contrat intrus.md §3.2/§3.3) — `time` et `points` passent par les champs génériques ; `answer` sans objet
      appendIntrusFormData(data, formData)
    } else if (formData.type === 'PICTO') {
      // PICTO (#191, contrat picto.md §11) — un mot par ligne, relus à chaque enregistrement (sinon détruits côté serveur)
      // v13.1.0 : source des mots. `picto_source` n'est écrit que pour le Pool Picto (absent = WORDS : round-trip des
      // questions v13.0.0) ; les mots ne sont écrits que pour la source « mots saisis » (picto.md §17.2).
      const pictoFromPool = formData.pictoSource === 'RESERVOIR'
      data.append('picto_source', pictoFromPool ? 'RESERVOIR' : '')
      data.append('picto_words', pictoFromPool ? '' : (formData.pictoWords || []).join('\n'))
      if (pictoFromPool) {
        data.append('picto_categories', JSON.stringify(formData.pictoCategories || []))
        data.append('picto_difficulties', JSON.stringify(formData.pictoDifficulties || []))
      }
      data.append('answer', '—')
    } else if (formData.type === 'RAFALE_PICTO') {
      // RAFALE_PICTO (#318, contrat picto.md §17.2) — champs rafale_picto_*, relus à chaque enregistrement par
      // handleUploadQuestion. Mots écrits seulement pour la source « mots saisis », filtre seulement pour le pool.
      const rpFromPool = formData.rafalePictoSource === 'RESERVOIR'
      data.append('rafale_picto_source', rpFromPool ? 'RESERVOIR' : 'WORDS')
      data.append('rafale_picto_words', rpFromPool ? '' : (formData.rafalePictoWords || []).join('\n'))
      if (rpFromPool) {
        data.append('rafale_picto_categories', JSON.stringify(formData.rafalePictoCategories || []))
        data.append('rafale_picto_difficulties', JSON.stringify(formData.rafalePictoDifficulties || []))
      }
      data.append('rafale_picto_pass_cost', String(Number(formData.rafalePictoPassCost) || 0))
      data.append('rafale_picto_pass_limit', String(Number(formData.rafalePictoPassLimit) === 1 ? 1 : 0))
      data.append('rafale_picto_pool_end', formData.rafalePictoPoolEnd === 'LOOP' ? 'LOOP' : 'END')
      data.append('answer', '—')
    } else if (formData.type === 'ROUE') {
      // ROUE (#145, contrat roue.md §11.1) — tous les champs sont envoyés à chaque enregistrement (un champ non lu serait perdu)
      data.append('roue_phrase', formData.rouePhrase)
      data.append('roue_presentation', formData.rouePresentation)
      data.append('ROUE_MODE', formData.roueMode)
      data.append('roue_gains_rule', formData.roueGainsRule)
      data.append('roue_wheel_layout', formData.roueWheelLayout === 'arc' ? 'arc' : 'strip')
      data.append('roue_show_letters', formData.roueShowLetters ? 'true' : 'false')
      data.append('roue_buy_vowels', formData.roueBuyVowels === false ? 'false' : 'true')
      data.append('roue_vowel_timing', formData.roueVowelTiming || 'BEFORE')
      data.append('roue_vowels_before', formData.roueVowelsBefore || 'MANY')
      data.append('roue_vowels_after', formData.roueVowelsAfter || 'MANY')
      data.append('roue_vowel_price', String(formData.roueVowelPrice ?? 250).trim())
      data.append('roue_vowel_gain', formData.roueVowelGain || 'NONE')
      // #309 — vide = le paramètre suit le global (champ retiré par le serveur) ; 0 est une valeur personnalisée valable
      const wheelField = (v) => (Number.isInteger(v) ? String(v) : '')
      data.append('roue_wheel_max_points', wheelField(formData.roueWheelMaxPoints))
      data.append('roue_wheel_step', wheelField(formData.roueWheelStep))
      data.append('roue_wheel_bankrupt_count', wheelField(formData.roueWheelBankruptCount))
      data.append('roue_wheel_lose_turn_count', wheelField(formData.roueWheelLoseTurnCount))
      data.append('roue_bonus_count', wheelField(formData.roueBonusCount))
      data.append('roue_bonus_mode', formData.roueBonusMode === 'PERMANENT' || formData.roueBonusMode === 'EPHEMERAL' ? formData.roueBonusMode : '') // vide = global (#317)
      data.append('answer', '—')
    } else if (formData.type === 'ENTRACTE') {
      // ENTRACTE (#214) — configuration du panneau PAR OCCURRENCE, envoyée
      // en JSON-encodé (même convention que motion_config/RAFALE_*_BY_*
      // ci-dessus, contrat backend TypedContent.EntracteConfig *EntracteConfig,
      // réutilise le type Go EntracteConfig existant — mêmes clés UPPER_SNAKE
      // que la config globale, contracts/game-state.md §ENTRACTE_CONFIG).
      // L'image de fond utilise le champ MEDIA générique (data.append('file', ...)
      // ci-dessous, commun à tous les types), pas un endpoint dédié.
      data.append('ENTRACTE_CONFIG', JSON.stringify({
        TITLE: formData.entracteConfig.title,
        SUBTITLE: formData.entracteConfig.subtitle,
        PANEL_SIZE: formData.entracteConfig.panelSize,
        ANIM_PERIOD: formData.entracteConfig.animPeriod,
        ANIM_INTENSITY: formData.entracteConfig.animIntensity,
        TRANSITION_MS: formData.entracteConfig.transitionMs,
      }))
      // Réponse d'affichage — patron RAFALE ci-dessus (`answer` purement
      // informatif pour QuestionCard.jsx/le déroulé).
      data.append('answer', '—')
    }

    if (formData.media) {
      data.append('file', formData.media)
    }

    if (formData.mediaAnswer) {
      data.append('file_answer', formData.mediaAnswer)
    }

    // #219 — champs multipart son (contrat sound.md §10 / plan §10, format
    // figé en tout début de Batch 1 par dev-backend) : `sound` uniquement si
    // un nouveau fichier a été choisi, `sound_cleared` uniquement si
    // l'utilisateur a explicitement cliqué "Supprimer" (jamais les deux à la
    // fois — handleSoundChange remet soundCleared à false dès qu'un nouveau
    // fichier est choisi). `sound_timer_delayed` est envoyé sans condition de
    // type : valeur zéro (false) = comportement actuel, sans effet tant
    // qu'aucun son n'est attaché (contrat §10.7).
    if (formData.sound) {
      data.append('sound', formData.sound)
    } else if (formData.soundCleared) {
      data.append('sound_cleared', 'true')
    }
    data.append('sound_timer_delayed', (formData.soundTimerDelayed && formData.type !== 'ENTRACTE' && formData.type !== 'MEMOTION' && formData.type !== 'ROUE') ? 'true' : 'false')
    // #288 — lecture en boucle (contrat sound.md §13.2) : toujours envoyé, combinable avec le différé
    data.append('sound_loop', formData.soundLoop ? 'true' : 'false')

    setSoundError(null)

    try {
      const response = await fetch('/questions', {
        method: 'POST',
        body: data,
      })

      if (response.ok) {
        // #219 — avertissement contextuel (CA2/plan §10, durée du son vs
        // Question.TIME) : présent en JSON même en cas de succès ("warning
        // contextuel, null sinon — jamais une clé absente"), affiché en toast
        // puisque le formulaire revient à l'état "nouvelle question" juste
        // après (handleNewQuestion() ci-dessous). Body legacy
        // `{"status":"ok"}` (pas encore de warning, ou aucune question de
        // type concerné) → pas de toast, comportement inchangé.
        let warning = null
        let convertedMsg = null
        try {
          const body = await response.json()
          warning = body?.warning || null
          convertedMsg = convertedNote(body)
        } catch {
          // Réponse non-JSON ou vide — ignorée.
        }
        if (warning || convertedMsg) {
          // #232 — « Son converti depuis … » (toast existant, + avertissement éventuel)
          setSoundToast({
            message: warning
              ? (convertedMsg ? `Son ${convertedMsg} — ${warning}` : warning)
              : `Son ${convertedMsg}`,
            type: warning ? 'warning' : 'success',
          })
        }
        // #245 — changement de manche d'une question existante : à la fin de la manche choisie.
        if (editingId && formRoundId !== originalRoundId) {
          const wanted = formRoundId || UNASSIGNED_KEY
          const key = wanted === UNASSIGNED_KEY ? UNASSIGNED_KEY : (struct.rounds.find(r => r.id === wanted) ? wanted : UNASSIGNED_KEY)
          moveQuestionTo(String(editingId), key, null, false)
        }
        handleNewQuestion()
      } else {
        // #219 — refus nommé (CA2) : le corps HTTP 400/413 est le message
        // exact renvoyé par ValidateQuestionSound (`http.Error`, texte brut)
        // — jamais une étiquette générique "fichier invalide". Le formulaire
        // n'est PAS réinitialisé pour que l'utilisateur puisse corriger.
        const message = await response.text().catch(() => '')
        setSoundError(message || `Échec de l'enregistrement (HTTP ${response.status}).`)
      }
    } catch (error) {
      console.error('Upload failed:', error)
      setSoundError("Erreur réseau — l'enregistrement n'a pas pu être envoyé.")
    } finally {
      setIsUploading(false)
    }
  }

  const handleDelete = (e, questionId) => {
    e.stopPropagation()
    if (window.confirm(`Supprimer la question #${questionId} ?`)) {
      deleteQuestion(questionId)
      if (editingId === questionId) {
        handleNewQuestion()
      }
    }
  }

  // Handler for QuestionCard onDelete prop (receives ID directly)
  const handleDeleteQuestion = (questionId) => {
    if (window.confirm(`Supprimer la question #${questionId} ?`)) {
      deleteQuestion(questionId)
      if (editingId === questionId) {
        handleNewQuestion()
      }
    }
  }

  const storagePercent = fsInfo?.P_USED ? parseFloat(fsInfo.P_USED) : 0

  return (
    <div className="questions-page page">
      <header className="page-header">
        <h1 className="page-title">Gestion des Questions</h1>
        {activeTab === 'questions' && (
          <p className="page-subtitle">
            {filteredQuestions.length !== sortedQuestions.length
              ? `${filteredQuestions.length} / ${sortedQuestions.length} questions`
              : `${sortedQuestions.length} questions disponibles`}
          </p>
        )}
      </header>

      {/* Addendum média indisponible (v11.1, #219/#236/#237, plan
          _work/reports/plan-20260923-101500.md §3bis/tâche 9bis) — puce
          globale, "on agit ici" : retirer les sons, ou constater lesquelles
          en portent. Visible quel que soit l'onglet actif (Questions/Rafale)
          — l'audio inactif concerne tout le quiz, pas seulement l'onglet
          courant. État entièrement dérivé, aucun câblage supplémentaire. */}
      <QuizSoundWarningPill />

      {/* #215 — page en 2 onglets : Questions (définition du contenu du jeu,
          inchangée) et Rafale (accueille le réservoir de RafalePage.jsx, qui
          avait sa propre route /admin/rafale — désormais conservée en
          redirection vers cet onglet, App.jsx). Les zones Quiz/Entracte/Fonds
          d'écran ont déménagé vers /admin/backstage (BackstagePage.jsx). */}
      <div className="page-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'questions'}
          className={`page-tab ${activeTab === 'questions' ? 'active' : ''}`}
          onClick={() => setActiveTab('questions')}
        >
          <span className="page-tab-icon" aria-hidden="true">📋</span>
          Questions
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rafale'}
          className={`page-tab ${activeTab === 'rafale' ? 'active' : ''}`}
          onClick={() => setActiveTab('rafale')}
        >
          {/* 🌀 — même icône que le type RAFALE partout ailleurs dans l'app
              (utils/questionTypeMeta.js, QuestionCard/AnimPage/GamePage) —
              plus cohérente que l'éclair ⚡ de la maquette (déjà pris par
              SPEEDY dans ce même registre). */}
          <span className="page-tab-icon" aria-hidden="true">🌀</span>
          Pool Speedy
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'picto'}
          className={`page-tab ${activeTab === 'picto' ? 'active' : ''}`}
          onClick={() => setActiveTab('picto')}
        >
          {/* ✏️ — même icône que le type PICTO (utils/questionTypeMeta.js) ; ce pool alimente Picto et Rafale Picto. */}
          <span className="page-tab-icon" aria-hidden="true">✏️</span>
          Pool Picto
        </button>
      </div>

      {activeTab === 'rafale' || activeTab === 'picto' ? (
        <PoolPage instance={activeTab} />
      ) : (
        <>

      {/* Category Balance + Filters — div unique pour alignement parfait */}
      <div className="category-filter-group">
        <CategoryBalance questions={sortedQuestions} customCategories={customCategories} />

        {/* Filtre par catégorie (#40) — CategoryPicker variant="filter" (#221),
            composant partagé avec RafalePage.jsx et GamePage.jsx. */}
        <CategoryPicker
          variant="filter"
          className="questions-page-filter-bar"
          showLabel
          value={selectedCategories}
          availableCategories={availableCategories}
          customCategories={customCategories}
          allowManage
          onRefetchCategories={refetchCategories}
          onToggle={toggleCategoryFilter}
          onClear={clearCategoryFilters}
        />
      </div>

      {/* #149 — barre de mélange, entre les filtres et la grille (maquette validée §1) */}
      <div className="questions-shuffle-toolbar">
        <span className="questions-shuffle-toolbar-count">
          {sortedQuestions.length} question{sortedQuestions.length > 1 ? 's' : ''}
          {showGroups && (() => {
            const c = countEntries(sortedQuestions)
            return ` — ${c.questions} question${c.questions > 1 ? 's' : ''}${c.entractes ? ` + ${c.entractes} entracte${c.entractes > 1 ? 's' : ''}` : ''} · ${struct.rounds.length} manche${struct.rounds.length > 1 ? 's' : ''}`
          })()}
        </span>
        <Button variant="secondary" size="sm" onClick={startNewRound} disabled={draftRound || struct.rounds.length >= 50}>
          + Nouvelle manche
        </Button>
        {showGroups && struct.rounds.length > 0 && (
          <Button variant="secondary" size="sm" onClick={toggleAll} title="Replier ou déplier toutes les manches">
            ⇕ Tout replier
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          icon="⇄"
          onClick={handleShuffleQuestions}
          disabled={sortedQuestions.length < 2}
          title={sortedQuestions.length < 2 ? 'Au moins 2 questions sont necessaires pour melanger' : undefined}
        >
          Mélanger les questions
        </Button>
      </div>

      <div className="questions-layout">
        {/* Questions List */}
        <section className="questions-list-section">
          {roundsToast && (
            <div className={`wifi-toast wifi-toast-${roundsToast.type}`} role="status">{roundsToast.message}</div>
          )}
          {showGroups ? (
            <div className="rounds-list">
              {(() => {
                const filterActive = selectedCategories.size > 0
                const shownIds = new Set(filteredQuestions.map(q => String(q.ID)))
                const renderGroup = (groupKey, ids, groupProps) => {
                  const all = ids.map(id => questions[id]).filter(Boolean)
                  const shown = filterActive ? all.filter(q => shownIds.has(String(q.ID))) : all
                  const c = countEntries(all)
                  const shownCount = countEntries(shown).questions
                  const countText = `${filterActive ? `${shownCount} / ` : ''}${c.questions} question${c.questions > 1 ? 's' : ''}${c.entractes ? ` + ${c.entractes} entracte${c.entractes > 1 ? 's' : ''}` : ''}`
                  return (
                    <RoundGroup
                      key={groupKey}
                      {...groupProps}
                      countText={countText}
                      typesText={typesSummary(all)}
                      collapsed={!!collapsed[groupKey]}
                      onToggle={() => toggleGroup(groupKey)}
                      dragOver={dragOverKey === groupKey}
                      isEmpty={shown.length === 0}
                      emptyText={groupProps.unassigned
                        ? 'Aucune question sans manche.'
                        : filterActive && all.length > 0 ? 'Aucune question de cette catégorie.' : 'Manche vide : glissez des questions ici, ou « + Question ».'}
                      bodyDrag={{
                        onDragOver: (e) => { if (draggedId) { e.preventDefault(); setDragOverKey(groupKey) } },
                        onDragLeave: () => setDragOverKey(null),
                        onDrop: (e) => {
                          if (!draggedId) return
                          e.preventDefault()
                          moveQuestionTo(draggedId, groupKey, null, false)
                          setDraggedId(null); setDragOverId(null); setDragOverKey(null)
                        },
                      }}
                    >
                      {shown.length > 0 && (
                        <div className="round-cards">
                          <AnimatePresence>
                            {shown.map((question, index) => (
                              <div className="round-card-cell" key={question.ID}>
                                <QuestionCard
                                  question={question}
                                  selected={editingId === question.ID}
                                  draggable
                                  showDelete
                                  customCategories={customCategories}
                                  onClick={() => handleQuestionClick(question)}
                                  onDelete={handleDeleteQuestion}
                                  dragHandlers={{
                                    index,
                                    isDragging: draggedId === question.ID,
                                    isDragOver: dragOverId === question.ID,
                                    onDragStart: (e) => handleDragStart(e, question.ID),
                                    onDragOver: (e) => handleDragOver(e, question.ID),
                                    onDragLeave: handleDragLeave,
                                    onDragEnd: handleDragEnd,
                                    onDrop: (e) => handleDrop(e, question.ID),
                                  }}
                                />
                                <div className="round-move">
                                  <button
                                    type="button"
                                    className="round-ibtn"
                                    aria-label={`Déplacer la question ${question.ID} vers une autre manche`}
                                    aria-haspopup="menu"
                                    aria-expanded={moveMenu === question.ID}
                                    title="Déplacer vers…"
                                    onClick={(e) => { e.stopPropagation(); setMoveMenu(moveMenu === question.ID ? null : question.ID) }}
                                  >⇄</button>
                                  {moveMenu === question.ID && (
                                    <div className="round-menu" role="menu" onKeyDown={(e) => { if (e.key === 'Escape') setMoveMenu(null) }}>
                                      <div className="round-menu-label">Déplacer vers</div>
                                      {[{ k: UNASSIGNED_KEY, name: 'Sans manche' }, ...struct.rounds.map((r, ri) => ({ k: roundKey(r, ri), name: groupLabel(r, ri) }))].map(g => (
                                        <button
                                          key={g.k}
                                          type="button"
                                          role="menuitem"
                                          className="round-menu-item"
                                          disabled={g.k === groupKey}
                                          onClick={() => { setMoveMenu(null); moveQuestionTo(String(question.ID), g.k) }}
                                        >{g.name}{g.k === groupKey ? ' (actuelle)' : ''}</button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </AnimatePresence>
                        </div>
                      )}
                    </RoundGroup>
                  )
                }
                return (
                  <>
                    {renderGroup(UNASSIGNED_KEY, struct.unassigned, { unassigned: true, title: 'Sans manche' })}
                    {struct.rounds.map((r, i) => {
                      const key = roundKey(r, i)
                      const editing = roundEdit && !roundEdit.isNew && roundEdit.key === r.id
                      return renderGroup(key, r.questions, {
                        title: groupLabel(r, i),
                        name: r.name,
                        index: i,
                        total: struct.rounds.length,
                        editing: !!editing,
                        nameDraft,
                        onNameChange: setNameDraft,
                        onNameValidate: validateName,
                        onNameCancel: cancelEdit,
                        onUp: () => moveRoundBy(i, -1),
                        onDown: () => moveRoundBy(i, 1),
                        onRename: () => startRename(r),
                        onDelete: (e) => { deleteOpenerRef.current = e?.currentTarget || document.activeElement; setDeletingRound(r.id) },
                        onAmbiance: (e) => { ambianceOpenerRef.current = e?.currentTarget || document.activeElement; setAmbianceRound(r.id) },
                        ambianceCount: overriddenFields(r.ambiance).length + fileOverrides(r.ambiance).length,
                        ambianceTitle: [
                          ...overriddenFields(r.ambiance).map(f => describeOverride(f, c => cueMeta(c).label)),
                          ...fileOverrides(r.ambiance).map(c => `Fichier ${cueMeta(c).label === c && c === 'decompte' ? 'Décompte' : cueMeta(c).label} : propre à la manche`),
                        ].join(' · '),
                        onAddQuestion: () => {
                          handleNewQuestion()
                          setFormRoundId(r.id || '')
                          document.getElementById('question-input')?.focus?.()
                        },
                        headDrag: {
                          handle: { onDragStart: (e) => { setDragRound(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', `round:${i}`) }, onDragEnd: () => { setDragRound(null); setDragOverKey(null) } },
                          drop: {
                            onDragOver: (e) => { if (dragRound !== null) { e.preventDefault(); setDragOverKey(key) } },
                            onDragLeave: () => setDragOverKey(null),
                            onDrop: (e) => {
                              if (dragRound === null) return
                              e.preventDefault()
                              const from = dragRound
                              setDragRound(null); setDragOverKey(null)
                              const next = moveRound(struct, from, i)
                              if (next !== struct) applyStruct(next)
                            },
                          },
                        },
                      })
                    })}
                    {draftRound && (
                      <RoundGroup
                        key="draft-round"
                        title=""
                        index={struct.rounds.length}
                        total={struct.rounds.length + 1}
                        countText="0 question"
                        editing
                        isNew
                        nameDraft={nameDraft}
                        onNameChange={setNameDraft}
                        onNameValidate={validateName}
                        onNameCancel={cancelEdit}
                        withEntractes={withEntractes}
                        onWithEntractesChange={setWithEntractes}
                      />
                    )}
                  </>
                )
              })()}
              {ambianceRound && roundOf(ambianceRound) && (
                <RoundAmbianceDialog
                  roundId={ambianceRound}
                  roundName={roundOf(ambianceRound).name}
                  value={roundOf(ambianceRound).ambiance || {}}
                  onSave={saveRoundAmbiance}
                  onCancel={() => { setAmbianceRound(null); ambianceOpenerRef.current?.focus?.() }}
                />
              )}
              {deletingInfo && (
                <RoundDeleteDialog
                  name={deletingInfo.round.name}
                  questions={deletingInfo.questions}
                  entractes={deletingInfo.entractes}
                  onKeep={() => confirmDeleteRound('KEEP')}
                  onDelete={() => confirmDeleteRound('DELETE')}
                  onCancel={() => { setDeletingRound(null); deleteOpenerRef.current?.focus?.() }}
                />
              )}
            </div>
          ) : (
          <div className="questions-grid">
            <AnimatePresence>
              {filteredQuestions.map((question, index) => (
                <QuestionCard
                  key={question.ID}
                  question={question}
                  selected={editingId === question.ID}
                  draggable
                  showDelete
                  customCategories={customCategories}
                  onClick={() => handleQuestionClick(question)}
                  onDelete={handleDeleteQuestion}
                  dragHandlers={{
                    index,
                    isDragging: draggedId === question.ID,
                    isDragOver: dragOverId === question.ID,
                    onDragStart: (e) => handleDragStart(e, question.ID),
                    onDragOver: (e) => handleDragOver(e, question.ID),
                    onDragLeave: handleDragLeave,
                    onDragEnd: handleDragEnd,
                    onDrop: (e) => handleDrop(e, question.ID),
                  }}
                />
              ))}
            </AnimatePresence>
            {filteredQuestions.length === 0 && selectedCategories.size > 0 && (
              <div className="category-filter-empty">
                Aucune question dans cette catégorie.
              </div>
            )}
          </div>
          )}
        </section>

        {/* Sidebar */}
        <aside className="questions-sidebar">

          {/* Question Form */}
          <Card padding="lg" className="add-form-card">
            <CardHeader>
              <div className="form-header">
                <h3 className="sidebar-title">
                  {editingId ? `Modifier Question #${editingId}` : 'Nouvelle Question'}
                </h3>
                <div className="form-header-actions">
                  {/* v6.0.0 (#8) — désactivé tant qu'aucune clé n'est configurée pour le
                      provider sélectionné (maquette 137 §7, contract ai-multi-provider.md §8).
                      Reste actif si un job tourne déjà (ré-attachement, #137). */}
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setShowAIModal(true)}
                    disabled={!canOpenAiModal}
                    title={canOpenAiModal ? 'Générer des questions via IA' : 'Configurer une clé API dans Paramètres pour activer la génération IA'}
                  >
                    ✨ Générer via IA
                  </Button>
                  {editingId && (
                    <Button variant="ghost" size="sm" onClick={handleNewQuestion}>
                      + Nouveau
                    </Button>
                  )}
                </div>
              </div>
              {!canOpenAiModal && (
                <p className="ai-generate-hint">
                  <span className="ai-generate-hint-dot" aria-hidden="true">●</span>
                  Configurer une clé API dans Paramètres pour activer la génération IA
                </p>
              )}
            </CardHeader>
            <CardBody>
              {/* #190 — `noValidate` seulement quand un montant de barème est invalide : la
                  validation HTML5 (min/max du champ) bloquerait le submit AVANT notre garde
                  (handleSubmit) et son message role="alert" sur la carte concernée. */}
              <form
                onSubmit={handleSubmit}
                className="add-form"
                noValidate={formData.type === 'MEMOTION' && formData.motionCards.some(c => c.rectoTheme.trim() && pointsRuleValueError(c.pointsRule))}
              >
                {formData.type !== 'ROUE' && (
                <div className="form-group">
                  <label htmlFor="question-input">{isPictoFamily(formData.type) ? 'Titre (liste des questions) *' : formData.type === 'INTRUS' ? 'Thème (affiché en haut de la TV) *' : 'Question *'}</label>
                  {isPictoFamily(formData.type) ? (
                    <input
                      id="question-input"
                      type="text"
                      value={formData.question}
                      onChange={(e) => handleInputChange('question', e.target.value)}
                      placeholder={formData.type === 'RAFALE_PICTO' ? 'Ex. Rafale Picto — animaux et objets' : 'Ex. Picto — à la maison'}
                      required
                    />
                  ) : (
                  <textarea
                    id="question-input"
                    value={formData.question}
                    onChange={(e) => handleInputChange('question', e.target.value)}
                    placeholder="Entrez la question..."
                    rows={3}
                    required
                  />
                  )}
                </div>
                )}

                {/* #245 — champ « Manche » (maquette (f″)) : seulement s'il existe des manches ; seul ajout du formulaire.
                    Nouvelle question : envoyé en `round_id`. Question existante : le changement de manche part en
                    ROUNDS_UPDATE à l'enregistrement (fin de la manche choisie). */}
                {rounds.length > 0 && (
                  <div className="form-group">
                    <label htmlFor="round-select">Manche</label>
                    <select id="round-select" value={formRoundId} onChange={(e) => setFormRoundId(e.target.value)}>
                      <option value="">Sans manche</option>
                      {rounds.map((r, i) => (
                        <option key={r.ID} value={r.ID}>{`Manche ${i + 1} · ${r.NAME}`}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Question Type Selector — généré depuis la table unique
                    utils/questionTypeMeta.js (#183/A-F2).
                    🔴 Retour QUALIF v9.0.0.4 (Lot B, #214) — l'ancien
                    regroupement figé `[slice(0,3), slice(3)]` (2 rangées) a
                    été écrit pour 5 types ; ENTRACTE (#214, 6e) puis un 7e
                    type ont fait déborder la seconde rangée (4 boutons
                    `flex: 1` sans `flex-wrap`). Une SEULE rangée désormais,
                    construite contre QUESTION_TYPES (jamais un découpage par
                    tranche codé en dur) — le retour à la ligne est porté par
                    la règle CSS `.type-filter-row`/`.type-btn` (C4,
                    QuestionsPage.css), partagée avec le sélecteur de type de
                    carte MEMOTION ci-dessous. */}
                <div className="form-group">
                  <label>Type de question</label>
                  <div className="type-filter-grid">
                    <div className="type-filter-row">
                      {QUESTION_TYPES.map(t => (
                        <button
                          key={t.key}
                          type="button"
                          className={`type-btn ${t.key.toLowerCase()} ${formData.type === t.key ? 'active' : ''}`}
                          onClick={() => handleInputChange('type', t.key)}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sélecteur de catégorie unique — CategoryPicker (#221, ex-CategorySelector v8.0.0,
                    bugfix cohérence UI), extrait ici (#95/#97/#100), aussi
                    utilisé par RafalePage.jsx — un seul composant, plus de
                    variante dupliquée. #216 (réouverture assumée de #107) —
                    RAFALE seul en est retiré : il a de nouveau besoin de
                    PLUSIEURS catégories, son propre sélecteur multi-chips vit
                    désormais dans la section RAFALE ci-dessous (contrat
                    §3.3). Tous les autres types restent sur ce sélecteur
                    unique, inchangé. */}
                {/* Rafale Picto sur le Pool Picto : les catégories sont celles du filtre (multi, comme Rafale Speedy) — pas de
                    second sélecteur ; la catégorie du crédit est la première du filtre (voir l'envoi). */}
                {formData.type !== 'RAFALE' && !(formData.type === 'RAFALE_PICTO' && formData.rafalePictoSource === 'RESERVOIR') && (
                  <div className="form-group">
                    <CategoryPicker
                      mode="single"
                      value={formData.category}
                      onChange={(key) => handleInputChange('category', key)}
                      customCategories={customCategories}
                    />
                  </div>
                )}

                {/* Points Target Selector — ROUE : gains par cases de la roue, pas de barème de question */}
                {formData.type !== 'ROUE' && (
                <div className="form-group">
                  <label>Attribution des points</label>
                  <div className="type-selector points-target-selector">
                    <button
                      type="button"
                      className={`type-btn target-btn ${formData.pointsTarget === 'PLAYER' ? 'active' : ''}`}
                      onClick={() => handleInputChange('pointsTarget', 'PLAYER')}
                      title="Points attribues au joueur"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <circle cx="12" cy="8" r="4"/>
                        <path d="M12 14c-4 0-8 2-8 4v2h16v-2c0-2-4-4-8-4z"/>
                      </svg>
                      <span>Individuel</span>
                    </button>
                    <button
                      type="button"
                      className={`type-btn target-btn ${formData.pointsTarget === 'TEAM' ? 'active' : ''}`}
                      onClick={() => handleInputChange('pointsTarget', 'TEAM')}
                      title="Points attribues a l'equipe"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <circle cx="9" cy="7" r="3"/>
                        <circle cx="15" cy="7" r="3"/>
                        <path d="M9 12c-3 0-6 1.5-6 3v2h12v-2c0-1.5-3-3-6-3z"/>
                        <path d="M15 12c-.5 0-1 .1-1.5.2.8.6 1.5 1.4 1.5 2.3v2.5h6v-2c0-1.5-3-3-6-3z"/>
                      </svg>
                      <span>Equipe</span>
                    </button>
                  </div>
                </div>
                )}

                {/* Normal Answer */}
                {(formData.type === 'SPEEDY' || formData.type === 'ARDOISE') && (
                  <div className="form-group">
                    <label htmlFor="answer-input">
                      {formData.type === 'ARDOISE' ? 'Bonne réponse * (animateur)' : 'Reponse *'}
                    </label>
                    <input
                      id="answer-input"
                      type="text"
                      value={formData.answer}
                      onChange={(e) => handleInputChange('answer', e.target.value)}
                      placeholder={formData.type === 'ARDOISE' ? 'Réponse attendue (visible animateur seulement)...' : 'Entrez la reponse...'}
                      required
                    />
                  </div>
                )}

                {/* Note d'explication — animateur seul (v6.4.x, #168).
                    Toujours affichée, quel que soit le type de question :
                    pas de maxLength (longueur non bornée, contrat
                    §EXPLANATION), jamais rendue ailleurs que /anim. */}
                <div className="form-group">
                  <label htmlFor="explanation-input">Note d'explication (animateur seul)</label>
                  <textarea
                    id="explanation-input"
                    value={formData.explanation}
                    onChange={(e) => handleInputChange('explanation', e.target.value)}
                    placeholder="Contexte, anecdote, source... visible uniquement par l'animateur sur /anim"
                    rows={3}
                  />
                </div>

                {/* QCM Answers — extrait dans QcmAnswersEditor (#184/B-F4,
                    commit 1), réutilisé tel quel pour la carte MEMOTION QCM
                    (commit 2) : ni la forme des données ni les callbacks ne
                    changent, comportement strictement identique. */}
                {formData.type === 'QCM' && (
                  <QcmAnswersEditor
                    values={{
                      qcmAnswers: formData.qcmAnswers,
                      qcmCorrect: formData.qcmCorrect,
                      qcmHintsEnabled: formData.qcmHintsEnabled,
                      qcmHintThreshold1: formData.qcmHintThreshold1,
                      qcmHintThreshold2: formData.qcmHintThreshold2,
                      qcmPenalty1: formData.qcmPenalty1,
                      qcmPenalty2: formData.qcmPenalty2,
                    }}
                    onFieldChange={handleInputChange}
                    onAnswerChange={handleQcmAnswerChange}
                  />
                )}

                {/* Memory Pairs Editor */}
                {formData.type === 'MEMORY' && (
                  <div className="memory-section">
                    {/* Memory Mode Selector */}
                    <div className="memory-mode-selector">
                      <label>Mode de jeu</label>
                      <div className="memory-mode-options">
                        <label className="memory-mode-option">
                          <input
                            type="radio"
                            name="memoryMode"
                            value="SOLO"
                            checked={formData.memoryMode === 'SOLO'}
                            onChange={(e) => handleInputChange('memoryMode', e.target.value)}
                          />
                          <span className="memory-mode-label">
                            <strong>SOLO</strong>
                            <small>Une équipe joue seule</small>
                          </span>
                        </label>
                        <label className="memory-mode-option">
                          <input
                            type="radio"
                            name="memoryMode"
                            value="CHACUN_SON_TOUR"
                            checked={formData.memoryMode === 'CHACUN_SON_TOUR'}
                            onChange={(e) => handleInputChange('memoryMode', e.target.value)}
                          />
                          <span className="memory-mode-label">
                            <strong>CHACUN SON TOUR</strong>
                            <small>Rotation après chaque paire (match ou erreur)</small>
                          </span>
                        </label>
                        <label className="memory-mode-option">
                          <input
                            type="radio"
                            name="memoryMode"
                            value="TANT_QUE_JE_GAGNE"
                            checked={formData.memoryMode === 'TANT_QUE_JE_GAGNE'}
                            onChange={(e) => handleInputChange('memoryMode', e.target.value)}
                          />
                          <span className="memory-mode-label">
                            <strong>TANT QUE JE GAGNE</strong>
                            <small>Garde la main si match, passe au suivant si erreur</small>
                          </span>
                        </label>
                      </div>
                    </div>

                    <label>Paires de cartes * ({formData.memoryPairs.length} paires)</label>

                    {/* Pairs List */}
                    <div className="memory-pairs-list">
                      {formData.memoryPairs.map((pair, index) => (
                        <div key={pair.id} className="memory-pair-item">
                          <div className="memory-pair-header">
                            <span className="memory-pair-number">Paire {index + 1}</span>
                            {formData.memoryPairs.length > 2 && (
                              <button
                                type="button"
                                className="memory-remove-btn"
                                onClick={() => handleRemoveMemoryPair(pair.id)}
                                title="Supprimer cette paire"
                              >
                                ×
                              </button>
                            )}
                          </div>
                          <div className="memory-pair-cards">
                            {/* Card 1 */}
                            <div className="memory-card-input">
                              <div className="memory-card-type-toggle">
                                <button
                                  type="button"
                                  className={`toggle-btn ${!pair.card1.isImage ? 'active' : ''}`}
                                  onClick={() => handleMemoryCardChange(pair.id, 'card1', 'type', 'text')}
                                >
                                  Texte
                                </button>
                                <button
                                  type="button"
                                  className={`toggle-btn ${pair.card1.isImage ? 'active' : ''}`}
                                  onClick={() => handleMemoryCardChange(pair.id, 'card1', 'type', 'image')}
                                >
                                  Image
                                </button>
                              </div>
                              {pair.card1.isImage ? (
                                <div className="memory-card-image-input">
                                  {pair.card1.image ? (
                                    <div className="memory-card-image-preview">
                                      <img
                                        src={pair.card1.image instanceof File
                                          ? URL.createObjectURL(pair.card1.image)
                                          : pair.card1.image}
                                        alt="Carte 1"
                                      />
                                      <button
                                        type="button"
                                        className="memory-card-remove-img"
                                        onClick={() => handleMemoryCardChange(pair.id, 'card1', 'image', null)}
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ) : (
                                    <label className="memory-card-upload">
                                      <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0]
                                          if (file) handleMemoryCardChange(pair.id, 'card1', 'image', file)
                                        }}
                                      />
                                      <span>+ Image</span>
                                    </label>
                                  )}
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  value={pair.card1.text}
                                  onChange={(e) => handleMemoryCardChange(pair.id, 'card1', 'text', e.target.value)}
                                  placeholder="Texte carte 1..."
                                  className="memory-card-text-input"
                                />
                              )}
                            </div>

                            <span className="memory-pair-arrow">↔</span>

                            {/* Card 2 */}
                            <div className="memory-card-input">
                              <div className="memory-card-type-toggle">
                                <button
                                  type="button"
                                  className={`toggle-btn ${!pair.card2.isImage ? 'active' : ''}`}
                                  onClick={() => handleMemoryCardChange(pair.id, 'card2', 'type', 'text')}
                                >
                                  Texte
                                </button>
                                <button
                                  type="button"
                                  className={`toggle-btn ${pair.card2.isImage ? 'active' : ''}`}
                                  onClick={() => handleMemoryCardChange(pair.id, 'card2', 'type', 'image')}
                                >
                                  Image
                                </button>
                              </div>
                              {pair.card2.isImage ? (
                                <div className="memory-card-image-input">
                                  {pair.card2.image ? (
                                    <div className="memory-card-image-preview">
                                      <img
                                        src={pair.card2.image instanceof File
                                          ? URL.createObjectURL(pair.card2.image)
                                          : pair.card2.image}
                                        alt="Carte 2"
                                      />
                                      <button
                                        type="button"
                                        className="memory-card-remove-img"
                                        onClick={() => handleMemoryCardChange(pair.id, 'card2', 'image', null)}
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ) : (
                                    <label className="memory-card-upload">
                                      <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0]
                                          if (file) handleMemoryCardChange(pair.id, 'card2', 'image', file)
                                        }}
                                      />
                                      <span>+ Image</span>
                                    </label>
                                  )}
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  value={pair.card2.text}
                                  onChange={(e) => handleMemoryCardChange(pair.id, 'card2', 'text', e.target.value)}
                                  placeholder="Texte carte 2..."
                                  className="memory-card-text-input"
                                />
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Add Pair Button */}
                    {formData.memoryPairs.length < 12 && (
                      <button
                        type="button"
                        className="memory-add-btn"
                        onClick={handleAddMemoryPair}
                      >
                        + Ajouter une paire
                      </button>
                    )}

                    {/* Memory Preview Grid */}
                    <div className="memory-preview-section">
                      <label>Apercu grille ({formData.memoryPairs.length * 2} cartes)</label>
                      <div
                        className="memory-preview-grid"
                        style={{ '--grid-cols': getMemoryGridColumns(formData.memoryPairs.length) }}
                      >
                        {shuffleArray(formData.memoryPairs.flatMap(pair => [
                          { ...pair.card1, pairId: pair.id, cardNum: 1 },
                          { ...pair.card2, pairId: pair.id, cardNum: 2 },
                        ])).map((card, idx) => (
                          <div key={`${card.pairId}-${card.cardNum}-${idx}`} className="memory-preview-card">
                            {card.isImage && card.image ? (
                              <img
                                src={card.image instanceof File ? URL.createObjectURL(card.image) : card.image}
                                alt=""
                              />
                            ) : card.text ? (
                              <span className="memory-preview-text">{card.text}</span>
                            ) : (
                              <span className="memory-preview-empty">?</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Memory Config */}
                    <div className="memory-config-section">
                      <label>Configuration</label>
                      <div className="memory-config-grid">
                        <div className="memory-config-item">
                          <label>Delai retournement (s)</label>
                          <input
                            type="number"
                            value={formData.memoryConfig.flipDelay}
                            onChange={(e) => handleMemoryConfigChange('flipDelay', parseFloat(e.target.value) || 3)}
                            min="1"
                            max="10"
                            step="0.5"
                          />
                        </div>
                        <div className="memory-config-item">
                          <label>Points par paire</label>
                          <input
                            type="number"
                            value={formData.memoryConfig.pointsPerPair}
                            onChange={(e) => handleMemoryConfigChange('pointsPerPair', parseInt(e.target.value) || 10)}
                            min="1"
                            max="100"
                          />
                        </div>
                        <div className="memory-config-item">
                          <label>Penalite erreur</label>
                          <input
                            type="number"
                            value={formData.memoryConfig.errorPenalty}
                            onChange={(e) => handleMemoryConfigChange('errorPenalty', parseInt(e.target.value) || 0)}
                            min="0"
                            max="50"
                          />
                        </div>
                        <div className="memory-config-item">
                          <label>Bonus completion</label>
                          <input
                            type="number"
                            value={formData.memoryConfig.completionBonus}
                            onChange={(e) => handleMemoryConfigChange('completionBonus', parseInt(e.target.value) || 0)}
                            min="0"
                            max="100"
                          />
                        </div>
                        <div className="memory-config-item">
                          <label>Temps memorisation (s)</label>
                          <input
                            type="number"
                            value={formData.memoryConfig.memorizeTime}
                            onChange={(e) => handleMemoryConfigChange('memorizeTime', parseInt(e.target.value) || 5)}
                            min="1"
                            max="30"
                          />
                        </div>
                        <div className="memory-config-item">
                          <label>Delai reveal (s)</label>
                          <input
                            type="number"
                            value={formData.memoryConfig.revealDelay}
                            onChange={(e) => handleMemoryConfigChange('revealDelay', parseFloat(e.target.value) || 0.5)}
                            min="0.1"
                            max="2"
                            step="0.1"
                          />
                        </div>
                      </div>
                      <div className="memory-config-toggle">
                        <label>
                          <input
                            type="checkbox"
                            checked={formData.memoryConfig.useTimer}
                            onChange={(e) => handleMemoryConfigChange('useTimer', e.target.checked)}
                          />
                          Utiliser le timer global
                        </label>
                        <span className="memory-config-hint">
                          {formData.memoryConfig.useTimer
                            ? 'Le jeu s\'arrete quand le temps est ecoule'
                            : 'Pas de limite de temps, jeu jusqu\'a toutes les paires trouvees'}
                        </span>
                      </div>
                      <div className="memory-config-toggle">
                        <label>
                          <input
                            type="checkbox"
                            checked={formData.memoryConfig.showDuringMemorize}
                            onChange={(e) => handleMemoryConfigChange('showDuringMemorize', e.target.checked)}
                          />
                          Afficher les cartes pendant la memorisation
                        </label>
                        <span className="memory-config-hint">
                          {formData.memoryConfig.showDuringMemorize
                            ? 'Les cartes sont visibles pendant le decompte'
                            : 'Les cartes restent cachees jusqu\'au debut du jeu'}
                        </span>
                      </div>
                    </div>

                    {/* Validation Hint */}
                    {formData.memoryPairs.filter(p => {
                      const c1 = p.card1.isImage ? p.card1.image : p.card1.text
                      const c2 = p.card2.isImage ? p.card2.image : p.card2.text
                      return c1 && c2
                    }).length < 2 && (
                      <p className="memory-hint">Remplissez au moins 2 paires completes</p>
                    )}
                  </div>
                )}

                {/* MEMOTION Cards Editor */}
                {formData.type === 'MEMOTION' && (
                  <div className="memotion-section">
                    {/* Mode Selector */}
                    <div className="memory-mode-selector">
                      <label>Mode de jeu</label>
                      <div className="memory-mode-options">
                        {[
                          { value: 'SOLO', label: 'SOLO', desc: 'Une equipe joue seule' },
                          { value: 'CHACUN_SON_TOUR', label: 'CHACUN SON TOUR', desc: 'Rotation apres chaque carte' },
                          { value: 'TANT_QUE_JE_GAGNE', label: 'TANT QUE JE GAGNE', desc: 'Garde la main si bonne reponse' },
                        ].map(mode => (
                          <label key={mode.value} className="memory-mode-option">
                            <input
                              type="radio"
                              name="motionMode"
                              value={mode.value}
                              checked={formData.motionMode === mode.value}
                              onChange={(e) => handleInputChange('motionMode', e.target.value)}
                            />
                            <span className="memory-mode-label">
                              <strong>{mode.label}</strong>
                              <small>{mode.desc}</small>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* MEMOTION — Temps + Points par difficulté */}
                    <div className="memotion-points-config">
                      <div className="memotion-time-row">
                        <label htmlFor="memotion-time-input">Temps (s)</label>
                        <input
                          id="memotion-time-input"
                          type="number"
                          value={formData.time}
                          onChange={e => handleInputChange('time', e.target.value)}
                          min="5"
                          max="300"
                        />
                      </div>
                      <label>Points par difficulté</label>
                      <div className="memotion-points-row">
                        <span className="memotion-points-star">★</span>
                        <input
                          type="number"
                          min="1"
                          className="memotion-points-input"
                          value={formData.motionConfig?.points1 ?? 1}
                          onChange={e => setFormData(p => ({ ...p, motionConfig: { ...p.motionConfig, points1: e.target.value } }))}
                        />
                        <span className="memotion-points-star">★★</span>
                        <input
                          type="number"
                          min="1"
                          className="memotion-points-input"
                          value={formData.motionConfig?.points2 ?? 3}
                          onChange={e => setFormData(p => ({ ...p, motionConfig: { ...p.motionConfig, points2: e.target.value } }))}
                        />
                        <span className="memotion-points-star">★★★</span>
                        <input
                          type="number"
                          min="1"
                          className="memotion-points-input"
                          value={formData.motionConfig?.points3 ?? 5}
                          onChange={e => setFormData(p => ({ ...p, motionConfig: { ...p.motionConfig, points3: e.target.value } }))}
                        />
                        <span className="memotion-points-unit">pts</span>
                      </div>
                    </div>

                    {/* MEMOTION — Mode SECRET : durée mémorisation */}
                    <div className="memotion-memorize-row">
                      <label htmlFor="memotion-memorize-input">Mode SECRET — Durée mémorisation (s)</label>
                      <input
                        id="memotion-memorize-input"
                        type="number" min="0" max="120" step="5"
                        value={formData.motionMemorizeDuration ?? 0}
                        onChange={e => handleInputChange('motionMemorizeDuration', parseInt(e.target.value) || 0)}
                      />
                      <span className="memotion-memorize-hint">0 = mode standard</span>
                    </div>

                    <label>Cartes MEMOTION * ({formData.motionCards.length} cartes)</label>

                    {/* Cards List */}
                    <div className="memotion-cards-list">
                      {formData.motionCards.map((card, index) => {
                        const cardType = card.type || 'SPEEDY'
                        const cardLocked = isMotionCardTypeLocked(card)
                        return (
                        <div key={card.id} className="memotion-card-item">
                          <div className="memory-pair-header">
                            <span className="memory-pair-number">Carte {index + 1}</span>
                            {(card.sound || card.existingSound) && (
                              <span className="qcard-sound-badge motion-card-sound-chip" title="Carte sonore">♪</span>
                            )}
                            {formData.motionCards.length > 2 && (
                              <button
                                type="button"
                                className="memory-remove-btn"
                                onClick={() => handleRemoveMotionCard(card.id)}
                                title="Supprimer cette carte"
                              >
                                ×
                              </button>
                            )}
                          </div>

                          {/* Type de jeu de la carte (#184/B-F4) — sélecteur
                              filtré sur les types nestable (SPEEDY/QCM en
                              v7.0.0, questionTypeMeta.js). Désactivé + raison
                              affichée dès que la carte porte du contenu propre
                              à son type (verrou réactif, contrat §3.2). */}
                          <div className="form-group memotion-card-type-selector">
                            <label>Type de jeu de la carte</label>
                            <div className="type-filter-row">
                              {QUESTION_TYPES.filter(t => t.nestable).map(t => (
                                <button
                                  key={t.key}
                                  type="button"
                                  className={`type-btn ${t.key.toLowerCase()} ${cardType === t.key ? 'active' : ''}`}
                                  disabled={cardLocked}
                                  onClick={() => handleMotionCardChange(card.id, 'type', t.key)}
                                >
                                  {t.label}
                                </button>
                              ))}
                            </div>
                            {cardLocked && (
                              <div className="motion-card-lock-reason">
                                <span>🔒</span>
                                <span>Type verrouillé — {motionCardLockReason(card)}</span>
                              </div>
                            )}
                          </div>

                          {/* RECTO face — commune à tous les types (contrat §3.1),
                              ne verrouille jamais. */}
                          <div className="memotion-face-section">
                            <div className="memotion-face-label memotion-face-recto">RECTO</div>
                            <div className="form-group" style={{ marginBottom: '0.5rem' }}>
                              <input
                                type="text"
                                value={card.rectoTheme}
                                onChange={(e) => handleMotionCardChange(card.id, 'rectoTheme', e.target.value)}
                                placeholder="Theme / Titre..."
                                className="memory-card-text-input"
                                required
                              />
                            </div>
                            {/* Difficulty selector — commun à tous les types de carte
                                (étoiles = valeur/poids de la carte, contrat §3.1).
                                🔴 Retour QUALIF v9.0.0.4 (point C5) — libellé
                                "Difficulte :" ambigu pour une carte RAFALE, qui
                                porte un SECOND sélecteur d'étoiles juste plus bas
                                (RAFALE_DIFFICULTIES, filtre de pioche du réservoir,
                                sans rapport) : deux sélecteurs d'étoiles côte à côte
                                sans distinction visuelle claire. Renommé pour ce
                                qu'il désigne réellement — le barème STARS_PRORATA/
                                étoiles pleines de la carte elle-même (§6.2), jamais
                                un filtre. */}
                            <div className="memotion-difficulty-row">
                              <DifficultyPicker
                                mode="single"
                                label="Valeur de la carte :"
                                chipTitle={d => `Valeur de la carte : ${d}`}
                                value={card.difficulty}
                                onChange={d => handleMotionCardChange(card.id, 'difficulty', d)}
                              />
                            </div>
                            {/* #190 — barème de la carte (POINTS_RULE), sous « Valeur de la carte » */}
                            <PointsRuleControl
                              cardType={cardType}
                              value={card.pointsRule}
                              onChange={v => handleMotionCardChange(card.id, 'pointsRule', v)}
                              difficulty={card.difficulty}
                              motionConfig={editorMotionConfig(formData.motionConfig)}
                              unitsTotal={cardType === 'MEMORY' ? card.memoryPairs.length : undefined}
                              notice={card.pointsRuleNotice}
                              error={card.pointsRuleError}
                              idPrefix={`motion-card-${card.id}`}
                            />
                            {/* Recto image (optional) */}
                            <div className="memotion-img-row">
                              {card.rectoImage ? (
                                <div className="memory-card-image-preview">
                                  <img
                                    src={card.rectoImage instanceof File ? URL.createObjectURL(card.rectoImage) : card.rectoImage}
                                    alt="Recto"
                                  />
                                  <button type="button" className="memory-card-remove-img" onClick={() => handleMotionCardChange(card.id, 'rectoImage', null)}>×</button>
                                </div>
                              ) : (
                                <label className="memory-card-upload">
                                  <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleMotionCardChange(card.id, 'rectoImage', f) }} />
                                  <span>+ Image recto</span>
                                </label>
                              )}
                            </div>
                          </div>

                          {/* VERSO face — énoncé commun à tous les types
                              (contrat §3.1), suivi du sous-éditeur propre au
                              type le cas échéant (emplacement §7.1 — QCM
                              n'ajoute aucune image, seulement ses 4 réponses).
                              #187 — MEMORY n'a PAS de MediaSlot `question`
                              (contrat §7 : "recto + N paires") : l'upload
                              d'image question est masqué pour ce type, le
                              texte reste disponible (champ commun à la carte,
                              §3.1) comme consigne optionnelle au-dessus de la
                              grille. */}
                          <div className="memotion-face-section">
                            <div className="memotion-face-label memotion-face-verso">VERSO (Question)</div>
                            {/* #217 — une carte RAFALE n'a PAS de question
                                propre (mini-manche qui pioche dans le
                                réservoir global, comme la manche RAFALE
                                classique) : le texte/l'image génériques
                                ci-dessous n'ont pas de sens pour ce type,
                                masqués au profit du sous-éditeur dédié plus
                                bas — même discipline que MEMORY masquant
                                l'image question (§7, "recto + N paires"). */}
                            {cardType !== 'RAFALE' && (
                              <div className="form-group" style={{ marginBottom: '0.5rem' }}>
                                <textarea
                                  value={card.questionText}
                                  onChange={(e) => handleMotionCardChange(card.id, 'questionText', e.target.value)}
                                  placeholder="Texte de la question..."
                                  rows={2}
                                  className="memory-card-text-input"
                                />
                              </div>
                            )}
                            {cardType !== 'MEMORY' && cardType !== 'RAFALE' && (
                              <div className="memotion-img-row">
                                {card.questionImage ? (
                                  <div className="memory-card-image-preview">
                                    <img
                                      src={card.questionImage instanceof File ? URL.createObjectURL(card.questionImage) : card.questionImage}
                                      alt="Question"
                                    />
                                    <button type="button" className="memory-card-remove-img" onClick={() => handleMotionCardChange(card.id, 'questionImage', null)}>×</button>
                                  </div>
                                ) : (
                                  <label className="memory-card-upload">
                                    <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleMotionCardChange(card.id, 'questionImage', f) }} />
                                    <span>+ Image question</span>
                                  </label>
                                )}
                              </div>
                            )}
                            {cardType === 'QCM' && (
                              <QcmAnswersEditor
                                values={{
                                  qcmAnswers: card.qcmAnswers,
                                  qcmCorrect: card.qcmCorrect,
                                }}
                                showHints={false}
                                onFieldChange={(field, value) => handleMotionCardChange(card.id, field, value)}
                                onAnswerChange={(color, value) => handleMotionCardChange(
                                  card.id, 'qcmAnswers', { ...card.qcmAnswers, [color]: value }
                                )}
                              />
                            )}
                            {/* #279 (LOT-6) — carte héritée chargée avec des indices : ignorés, jamais renvoyés. */}
                            {cardType === 'QCM' && card.legacyHintsRemoved && (
                              <div className="motion-card-lock-reason" role="status">
                                <span aria-hidden="true">ℹ️</span>
                                <span>Indices retirés : une carte MEMOTION n'a plus d'indices.</span>
                              </div>
                            )}
                            {cardType === 'MEMORY' && (
                              <MotionCardMemoryEditor
                                card={card}
                                onAddPair={() => handleAddMotionCardMemoryPair(card.id)}
                                onRemovePair={(pairId) => handleRemoveMotionCardMemoryPair(card.id, pairId)}
                                onCardChange={(pairId, cardKey, field, value) => handleMotionCardMemoryCardChange(card.id, pairId, cardKey, field, value)}
                                onConfigChange={(field, value) => handleMotionCardMemoryConfigChange(card.id, field, value)}
                              />
                            )}
                            {/* #217 — sous-éditeur RAFALE d'une carte MEMOTION :
                                catégories/difficultés multi-chips réutilisées
                                telles quelles (filtrage du tirage, motif
                                éprouvé rafale-multi-216.html) — MOINS le
                                sélecteur de mode (SOLO forcé, 217-Q3 — aucun
                                autre choix possible pour une carte, rien à
                                afficher) et MOINS le barème par difficulté
                                (contrat rafale.md §14.2 : « sans objet » en
                                carte — le barème appartient à l'hôte, la carte
                                porte son propre DIFFICULTY commun/étoiles,
                                distribué en STARS_PRORATA comme MEMORY, #217-Q4).
                                PLUS les deux bornes de la carte (durée propre,
                                plafond de questions) au lieu du TIME générique
                                de la manche classique. */}
                            {cardType === 'RAFALE' && (
                              <div className="rafale-section">
                                <div className="form-group">
                                  <CategoryPicker
                                    mode="multi"
                                    label="Catégories des questions tirées"
                                    value={card.rafaleCategories}
                                    onToggle={key => toggleMotionCardRafaleCategory(card.id, key)}
                                    customCategories={customCategories}
                                  />
                                </div>

                                <div className="form-group">
                                  {/* 🔴 Retour QUALIF v9.0.0.4 (point C5) — libellé
                                      distinct du sélecteur "Valeur de la carte" plus
                                      haut (RECTO, étoiles pleines de la carte) : ce
                                      second sélecteur filtre le TIRAGE dans le
                                      réservoir, sans rapport avec le barème de la
                                      carte. Rien à retirer (ne rien supprimer sous
                                      peine de casser le filtre de pioche) — le
                                      problème était l'ambiguïté visuelle entre les
                                      deux sélecteurs d'étoiles, pas la présence des
                                      deux. */}
                                  <DifficultyPicker
                                    mode="multi"
                                    label="Difficultés des questions tirées"
                                    value={card.rafaleDifficulties}
                                    onToggle={d => toggleMotionCardRafaleDifficulty(card.id, d)}
                                  />
                                </div>

                                <div className="form-row">
                                  <div className="form-group">
                                    <label htmlFor={`motion-card-${card.id}-duration`}>Durée de la carte (s)</label>
                                    <input
                                      id={`motion-card-${card.id}-duration`}
                                      type="number"
                                      value={card.rafaleRoundTime}
                                      onChange={(e) => handleMotionCardChange(card.id, 'rafaleRoundTime', parseInt(e.target.value) || 1)}
                                      min="5"
                                      max="300"
                                    />
                                  </div>
                                  <div className="form-group">
                                    <label htmlFor={`motion-card-${card.id}-question-time`}>Temps par question (s)</label>
                                    <input
                                      id={`motion-card-${card.id}-question-time`}
                                      type="number"
                                      value={card.rafaleQuestionTime}
                                      onChange={(e) => handleMotionCardChange(card.id, 'rafaleQuestionTime', parseInt(e.target.value) || 1)}
                                      min="1"
                                      max="30"
                                    />
                                  </div>
                                  <div className="form-group">
                                    <label htmlFor={`motion-card-${card.id}-max-questions`}>Plafond de questions</label>
                                    <input
                                      id={`motion-card-${card.id}-max-questions`}
                                      type="number"
                                      value={card.rafaleMaxQuestions}
                                      onChange={(e) => handleMotionCardChange(card.id, 'rafaleMaxQuestions', Math.min(100, parseInt(e.target.value) || 1))}
                                      min="1"
                                      max="100"
                                    />
                                  </div>
                                </div>
                                <p className="section-hint">
                                  Bornée par les deux à la fois — durée propre de la carte ET plafond de questions (217-Q2), comme la manche RAFALE classique (TIME + plafond).
                                </p>
                              </div>
                            )}
                          </div>

                          {/* REVEAL face — propre à SPEEDY uniquement (contrat
                              §7 : MediaSlots de QCM/MEMORY n'en déclarent
                              aucune, aucune face reveal). QCM n'a rien à
                              saisir ici : la bonne réponse est déjà désignée
                              ci-dessus. MEMORY (#187) : la grille EST la
                              carte, il n'y a rien à révéler séparément — le
                              serveur affiche simplement toutes les paires. */}
                          {cardType === 'SPEEDY' ? (
                            <div className="memotion-face-section">
                              <div className="memotion-face-label memotion-face-reveal">REVEAL (Reponse)</div>
                              <div className="form-group" style={{ marginBottom: '0.5rem' }}>
                                <textarea
                                  value={card.answerText}
                                  onChange={(e) => handleMotionCardChange(card.id, 'answerText', e.target.value)}
                                  placeholder="Texte de la reponse..."
                                  rows={2}
                                  className="memory-card-text-input"
                                />
                              </div>
                              <div className="memotion-img-row">
                                {card.answerImage ? (
                                  <div className="memory-card-image-preview">
                                    <img
                                      src={card.answerImage instanceof File ? URL.createObjectURL(card.answerImage) : card.answerImage}
                                      alt="Reponse"
                                    />
                                    <button type="button" className="memory-card-remove-img" onClick={() => handleMotionCardChange(card.id, 'answerImage', null)}>×</button>
                                  </div>
                                ) : (
                                  <label className="memory-card-upload">
                                    <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleMotionCardChange(card.id, 'answerImage', f) }} />
                                    <span>+ Image reponse</span>
                                  </label>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="memotion-face-section">
                              <div className="memotion-face-label memotion-face-reveal">REVEAL (Reponse)</div>
                              <p className="memotion-card-no-reveal-hint">
                                {cardType === 'MEMORY'
                                  ? 'Pas de face de réponse à saisir : la grille de paires ci-dessus est déjà la carte.'
                                  : 'Pas de face de réponse à saisir : la bonne réponse est la proposition cochée ci-dessus.'}
                              </p>
                            </div>
                          )}
                          <MotionCardSoundEditor
                            card={card}
                            onChange={(field, value) => handleMotionCardChange(card.id, field, value)}
                          />
                        </div>
                        )
                      })}
                    </div>

                    {formData.motionCards.length < 12 && (
                      <button type="button" className="memory-add-btn" onClick={handleAddMotionCard}>
                        + Ajouter une carte
                      </button>
                    )}

                    {formData.motionCards.filter(c => c.rectoTheme.trim()).length < 2 && (
                      <p className="memory-hint">Remplissez le theme d'au moins 2 cartes</p>
                    )}
                  </div>
                )}

                {/* ARDOISE Keyboard Selector */}
                {formData.type === 'ARDOISE' && (
                  <div className="ardoise-section">
                    <div className="form-group">
                      <label>Type de clavier</label>
                      <div className="ardoise-keyboard-selector">
                        <button
                          type="button"
                          className={`ardoise-keyboard-btn ${formData.ardoiseKeyboardType === 'AZERTY' ? 'active' : ''}`}
                          onClick={() => handleInputChange('ardoiseKeyboardType', 'AZERTY')}
                        >
                          <span className="ardoise-keyboard-icon">⌨️</span>
                          <span className="ardoise-keyboard-label">AZERTY</span>
                          <span className="ardoise-keyboard-desc">Clavier texte complet</span>
                        </button>
                        <button
                          type="button"
                          className={`ardoise-keyboard-btn ${formData.ardoiseKeyboardType === 'NUMPAD' ? 'active' : ''}`}
                          onClick={() => handleInputChange('ardoiseKeyboardType', 'NUMPAD')}
                        >
                          <span className="ardoise-keyboard-icon">🔢</span>
                          <span className="ardoise-keyboard-label">Pavé numérique</span>
                          <span className="ardoise-keyboard-desc">Chiffres uniquement</span>
                        </button>
                      </div>
                    </div>
                    <p className="ardoise-info">
                      💡 La bonne réponse est stockée et visible uniquement par l'animateur lors de la révélation.
                    </p>
                  </div>
                )}

                {/* RAFALE — configuration de manche (v8.0.0, #16/#107,
                    contrat rafale.md §3.3, tâche 26 du plan). "Points"/
                    "Temps (s)" ci-dessous (form-row générique) portent ici
                    le BARÈME (points par bonne réponse) et la DURÉE DE
                    MANCHE — mêmes champs génériques que les autres types
                    (TIME/POINTS réutilisés tel quel, contrat §3.3). */}
                {formData.type === 'RAFALE' && (
                  <div className="rafale-section">
                    {/* #216 (réouverture assumée de #107, maquette
                        rafale-multi-216.html §02) — catégories ET difficultés
                        redeviennent multi. Motif chips éprouvé de
                        RafaleAIGenerateModal.jsx (toggle sur Set/array,
                        classe "active" au lieu de "on" — cohérent avec le
                        reste de cet éditeur, cf. .type-btn/.quiz-chip). */}
                    <div className="form-group">
                      <CategoryPicker
                        mode="multi"
                        value={formData.rafaleCategories}
                        onToggle={toggleRafaleCategory}
                        customCategories={customCategories}
                      />
                    </div>

                    <div className="form-group">
                      <DifficultyPicker
                        mode="multi"
                        value={formData.rafaleDifficulties}
                        onToggle={toggleRafaleDifficulty}
                      />
                    </div>

                    {formData.rafaleDifficulties.length > 0 && (
                      <div className="form-group">
                        <label>Points par bonne réponse, selon la difficulté</label>
                        <div className="rafale-points-by-difficulty-row">
                          {[...formData.rafaleDifficulties].sort((a, b) => a - b).map(d => (
                            <div className="form-group" key={d}>
                              <label htmlFor={`rafale-points-diff-${d}`}>{'★'.repeat(d)}</label>
                              <input
                                id={`rafale-points-diff-${d}`}
                                type="number"
                                min="0"
                                max="100"
                                placeholder={formData.points || '—'}
                                value={formData.rafalePointsByDifficulty[String(d)] || ''}
                                onChange={(e) => handleRafalePointsByDifficultyChange(d, e.target.value)}
                              />
                            </div>
                          ))}
                        </div>
                        <span className="section-hint">
                          Saisie libre. Si rien n'est renseigné pour une difficulté, le barème général de la manche (« Points » ci-dessous) s'applique.
                        </span>
                      </div>
                    )}

                    {/* Mode Selector — meme patron que MEMORY/MEMOTION
                        ci-dessus (v8.0.0, #16/#199, bugfix cohérence UI) :
                        .memory-mode-selector/-options/-option, radios,
                        reutilises tels quels (aucune nouvelle classe). */}
                    <div className="memory-mode-selector">
                      <label>Mode de jeu</label>
                      <div className="memory-mode-options">
                        {[
                          { value: 'SOLO', label: 'SOLO', desc: 'Une equipe joue seule' },
                          { value: 'CHACUN_SON_TOUR', label: 'CHACUN SON TOUR', desc: 'Rotation apres chaque reponse (juste ou fausse)' },
                          { value: 'TANT_QUE_JE_GAGNE', label: 'TANT QUE JE GAGNE', desc: 'Garde la main si bonne reponse' },
                          { value: 'MAILLON_FAIBLE', label: 'MAILLON FAIBLE', desc: 'Compteur remis a 0 sur erreur, meilleur score memorise' },
                        ].map(mode => (
                          <label key={mode.value} className="memory-mode-option">
                            <input
                              type="radio"
                              name="rafaleMode"
                              value={mode.value}
                              checked={formData.rafaleMode === mode.value}
                              onChange={(e) => handleInputChange('rafaleMode', e.target.value)}
                            />
                            <span className="memory-mode-label">
                              <strong>{mode.label}</strong>
                              <small>{mode.desc}</small>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* #282 — option Alphabétique (contrat rafale.md §15.7) */}
                    <div className="rafale-alpha-option">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={formData.rafaleAlphabetical ? 'true' : 'false'}
                        aria-label="Alphabétique"
                        className={`rafale-alpha-switch${formData.rafaleAlphabetical ? ' is-on' : ''}`}
                        onClick={() => handleInputChange('rafaleAlphabetical', !formData.rafaleAlphabetical)}
                      >
                        <span className="rafale-alpha-switch-track"><span className="rafale-alpha-switch-thumb" /></span>
                        <span className="rafale-alpha-switch-label">🔤 Alphabétique</span>
                      </button>
                      <small className="rafale-alpha-hint">
                        Les questions sont tirées par passes A→Z. La TV affiche uniquement la première lettre de la réponse (jamais la réponse elle-même).
                      </small>
                      {formData.rafaleAlphabetical && (
                        <div className="memory-mode-options rafale-wheel-layouts">
                          {[
                            { value: 'strip', label: 'Bandeau', desc: 'Ruban de lettres en bas de l\'écran' },
                            { value: 'arc', label: 'Roue', desc: 'Grande roue émergeant du bas de l\'écran' },
                          ].map(l => (
                            <label key={l.value} className="memory-mode-option">
                              <input
                                type="radio"
                                name="rafaleWheelLayout"
                                value={l.value}
                                checked={formData.rafaleWheelLayout === l.value}
                                onChange={(e) => handleInputChange('rafaleWheelLayout', e.target.value)}
                              />
                              <span className="memory-mode-label">
                                <strong>{l.label}</strong>
                                <small>{l.desc}</small>
                              </span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="rafale-question-time-input">Temps par question (s)</label>
                        <input
                          id="rafale-question-time-input"
                          type="number"
                          value={formData.rafaleQuestionTime}
                          onChange={(e) => handleInputChange('rafaleQuestionTime', parseInt(e.target.value) || 1)}
                          min="1"
                          max="30"
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="rafale-max-questions-input">Plafond de questions</label>
                        <input
                          id="rafale-max-questions-input"
                          type="number"
                          value={formData.rafaleMaxQuestions}
                          onChange={(e) => handleInputChange('rafaleMaxQuestions', Math.min(100, parseInt(e.target.value) || 1))}
                          min="1"
                          max="100"
                        />
                      </div>
                    </div>

                    {/* Alerte de pool (contrat §7.2, adaptée #216 à l'union
                        catégories×difficultés) — mêmes 3 états qu'avant le
                        lancement (GamePage.jsx), calculés ici depuis le
                        filtre en cours d'édition pour guider l'admin AVANT
                        même de sauvegarder la manche. */}
                    <RafalePoolAlert
                      categories={formData.rafaleCategories}
                      difficulties={formData.rafaleDifficulties}
                      roundTime={parseInt(formData.time) || 0}
                      questionTime={formData.rafaleQuestionTime}
                      alphabetical={formData.rafaleAlphabetical}
                    />
                  </div>
                )}

                {/* ENTRACTE (#214, milestone v9.0.0) — second déclencheur du
                    mécanisme ENTRACTE existant (#119) : cette entrée du
                    déroulé porte sa propre configuration de panneau, MÊME
                    STRUCTURE de champs que la config globale (composant
                    partagé EntracteFields, factorisé avec
                    EntracteConfigForm.jsx/#215 plutôt que dupliqué). Le champ
                    "Question" générique ci-dessus reste le libellé affiché
                    dans le déroulé (maquette §02) — Titre/Sous-titre
                    ci-dessous sont ce qui s'affiche RÉELLEMENT sur le
                    panneau pendant la pause. */}
                {/* PICTO (v13.0.0, #191, maquette M5 C) — mots, durée, points, résumé ; refus serveur affiché dans la section */}
                {isPictoFamily(formData.type) && (
                  <PictoEditor
                    values={formData}
                    onChange={handleInputChange}
                    error={/PICTO_/.test(soundError || '') ? soundError : null}
                    customCategories={customCategories}
                    fields={isRafalePicto(formData.type) ? RAFALE_PICTO_FIELDS : PICTO_FIELDS}
                  />
                )}

                {/* ROUE (v12.0.0, #145, maquette M3) — section en composant séparé */}
                {/* INTRUS (v14.0.0, #332, maquette M2 A) — propositions, déroulé, chronomètre ; refus serveur sur la ligne fautive */}
                {formData.type === 'INTRUS' && (
                  <IntrusEditor
                    values={formData}
                    onChange={handleInputChange}
                    error={soundError || null}
                  />
                )}

                {formData.type === 'ROUE' && (
                  <RoueEditor
                    values={formData}
                    onChange={(field, value) => handleInputChange(field, field === 'roueVowelPrice' && /^\d+$/.test(String(value)) ? Number(value) : value)} // prix typé en nombre dans l'état
                    onValidityChange={setRoueValid}
                    onWheelValidityChange={setRoueWheelValid}
                  />
                )}

                {formData.type === 'ENTRACTE' && (
                  <div className="rafale-section">
                    <EntracteFields
                      values={formData.entracteConfig}
                      onChange={handleEntracteConfigChange}
                      titleId="question-entracte-title"
                      subtitleId="question-entracte-subtitle"
                    />
                    {/* Image de fond — contracts/game-state.md §"Second
                        déclencheur — entracte programmée" : "l'image de fond
                        éventuelle de cette occurrence est le champ générique
                        Question.MEDIA, comme pour tout autre type — pas de
                        mécanisme dédié" (contrairement à IMAGE_IS_CUSTOM de
                        l'entracte manuel, fichier unique sur disque). Lue
                        côté panneau via EntractePanel `mediaUrl` (résolu par
                        PlayerDisplay.jsx/VPlayerPage.jsx depuis
                        gameState.question.MEDIA quand la pause active est
                        celle de la question courante). */}
                    <div className="form-group">
                      <label htmlFor="entracte-media-input">Image de fond (optionnel)</label>
                      <input
                        id="entracte-media-input"
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/*"
                      />
                      {(formData.media || formData.existingMedia) && (
                        <div className="media-preview">
                          <img
                            src={formData.media ? URL.createObjectURL(formData.media) : formData.existingMedia}
                            alt="Aperçu de l'image de fond"
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setFormData(prev => ({ ...prev, media: null, existingMedia: null }))
                              if (fileInputRef.current) fileInputRef.current.value = ''
                            }}
                          >
                            Supprimer
                          </Button>
                        </div>
                      )}
                      <p className="section-hint">Dégradé par défaut si aucune image n'est choisie.</p>
                    </div>
                  </div>
                )}

                <div className="form-row">
                  {/* Hide Points for MEMORY and MEMOTION - calculated per pair/card.
                      ENTRACTE (#214) — ne rapporte jamais aucun point (maquette
                      entracte-programme-214.html §04). */}
                  {formData.type !== 'MEMORY' && formData.type !== 'MEMOTION' && formData.type !== 'ENTRACTE' && formData.type !== 'ROUE' && formData.type !== 'INTRUS' && !isPictoFamily(formData.type) && (
                    <div className="form-group">
                      <label htmlFor="points-input">Points</label>
                      <input
                        id="points-input"
                        type="number"
                        value={formData.points}
                        onChange={(e) => handleInputChange('points', e.target.value)}
                        min="1"
                        max="100"
                      />
                    </div>
                  )}
                  {/* #254 — Pénalité mauvaise réponse : QCM seulement (jamais sur les cartes MEMOTION),
                      maquette admin_question_editor__qcm_wrong_penalty_default0. Saisie 0 à 100 après un « − »
                      fixe, enregistrée en négatif ; 0 = aucune pénalité = défaut. */}
                  {formData.type === 'QCM' && (
                    <div className="form-group penalty-group">
                      <span className="penalty-tag">NOUVEAU</span>
                      <label htmlFor="wrong-penalty-input">
                        Pénalité mauvaise réponse
                        {formData.qcmWrongPenaltyDefault && isWrongPenaltyValid(formData.qcmWrongPenalty) && (
                          <span className="penalty-default-chip">par défaut</span>
                        )}
                      </label>
                      <div className={`penalty-input${isWrongPenaltyValid(formData.qcmWrongPenalty) ? '' : ' invalid'}`}>
                        <span className="penalty-minus" aria-hidden="true">−</span>
                        <input
                          id="wrong-penalty-input"
                          type="number"
                          min="0"
                          max="100"
                          value={formData.qcmWrongPenalty}
                          onChange={(e) => handleWrongPenaltyChange(e.target.value)}
                          aria-invalid={!isWrongPenaltyValid(formData.qcmWrongPenalty)}
                          aria-describedby="wrong-penalty-help wrong-penalty-err"
                        />
                      </div>
                      {!isWrongPenaltyValid(formData.qcmWrongPenalty) && (
                        <p className="penalty-err" id="wrong-penalty-err" role="alert">Entier de 0 à 100 (0 = aucune pénalité).</p>
                      )}
                      <p className="penalty-effect" id="wrong-penalty-help">
                        {isWrongPenaltyValid(formData.qcmWrongPenalty) && (
                          <>
                            {Number(formData.qcmWrongPenalty) === 0
                              ? 'Aucune pénalité. En jeu, un clic sur une mauvaise réponse sélectionne ses équipes sans retirer de points.'
                              : `En jeu, un clic sur une mauvaise réponse met −${Number(formData.qcmWrongPenalty)} dans « Points » : « Appliquer les pénalités (N) ».`}
                            {formData.qcmWrongPenaltyDefault ? ' Question sans réglage : aucune pénalité.' : ''}
                          </>
                        )}
                      </p>
                    </div>
                  )}
                  {formData.type !== 'MEMOTION' && formData.type !== 'ROUE' && formData.type !== 'INTRUS' && !isPictoFamily(formData.type) && (
                    <div className="form-group">
                      <label htmlFor="time-input">Temps (s)</label>
                      <input
                        id="time-input"
                        type="number"
                        value={formData.time}
                        onChange={(e) => handleInputChange('time', e.target.value)}
                        min="5"
                        max="300"
                      />
                    </div>
                  )}
                </div>

                {/* Hide Image question/answer for MEMORY/MEMOTION/RAFALE — ARDOISE supports images (#94).
                    RAFALE (v8.0.0, #16) — aucun média, contrat §3.3/D3 (texte seul, réservoir).
                    ENTRACTE (#214) — le champ MEDIA générique EST utilisé (image de fond du
                    panneau), mais avec son propre champ dédié dans la section ENTRACTE ci-dessous
                    (libellé "Image de fond", pas "Image question") — pas de "Image reponse" (aucun
                    sens pour ce type), donc exclu ici comme les 3 autres. */}
                {formData.type !== 'MEMORY' && formData.type !== 'MEMOTION' && formData.type !== 'RAFALE' && formData.type !== 'ENTRACTE' && formData.type !== 'ROUE' && formData.type !== 'INTRUS' && !isPictoFamily(formData.type) && (
                  <>
                    <div className="form-group">
                      <label htmlFor="media-input">Image question (optionnel)</label>
                      <input
                        id="media-input"
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/*"
                      />
                      {(formData.media || formData.existingMedia) && (
                        <div className="media-preview">
                          <img
                            src={formData.media ? URL.createObjectURL(formData.media) : formData.existingMedia}
                            alt="Preview"
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setFormData(prev => ({ ...prev, media: null, existingMedia: null }))
                              if (fileInputRef.current) fileInputRef.current.value = ''
                            }}
                          >
                            Supprimer
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="form-group">
                      <label htmlFor="media-answer-input">Image reponse (optionnel)</label>
                      <input
                        id="media-answer-input"
                        type="file"
                        ref={fileAnswerInputRef}
                        onChange={handleFileAnswerChange}
                        accept="image/*"
                      />
                      {(formData.mediaAnswer || formData.existingMediaAnswer) && (
                        <div className="media-preview media-preview-answer">
                          <img
                            src={formData.mediaAnswer ? URL.createObjectURL(formData.mediaAnswer) : formData.existingMediaAnswer}
                            alt="Preview reponse"
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setFormData(prev => ({ ...prev, mediaAnswer: null, existingMediaAnswer: null }))
                              if (fileAnswerInputRef.current) fileAnswerInputRef.current.value = ''
                            }}
                          >
                            Supprimer
                          </Button>
                        </div>
                      )}
                    </div>

                    {renderQuestionSoundBlock()}
                  </>
                )}

                {/* #235 — Son pour MEMORY, ENTRACTE et hôte MEMOTION (maquette
                    admin_question_editor__sound_memory_memotion_entracte.html) :
                    même bloc, filtre de type levé. */}
                {['MEMORY', 'MEMOTION', 'ENTRACTE', 'ROUE', 'PICTO', 'RAFALE_PICTO'].includes(formData.type) && renderQuestionSoundBlock()}

                {/* Refus serveur (corps HTTP brut) pour les types sans section « Son »
                    (RAFALE) — ex. POINTS_RULE_* (#190). */}
                {soundError && (formData.type === 'RAFALE' || formData.type === 'ROUE') && (
                  <p className="sound-error-message" role="alert">✕ {formData.type === 'ROUE' ? roueRefusalText(soundError) : soundError}</p>
                )}

                <Button
                  type="submit"
                  variant={editingId ? 'primary' : 'fun'}
                  size="lg"
                  loading={isUploading}
                  disabled={(formData.type === 'QCM' && !isWrongPenaltyValid(formData.qcmWrongPenalty)) || (formData.type === 'ROUE' && (!roueValid || !roueWheelValid || !validVowelPrice(formData.roueVowelPrice ?? 250))) || (isPictoFamily(formData.type) && !isPictoReady(formData, isRafalePicto(formData.type) ? RAFALE_PICTO_FIELDS : PICTO_FIELDS))}
                  title={formData.type === 'QCM' && !isWrongPenaltyValid(formData.qcmWrongPenalty) ? 'Corrigez la pénalité de mauvaise réponse' : (formData.type === 'ROUE' && !roueValid ? 'Saisissez une phrase acceptée par le plateau' : (isPictoFamily(formData.type) && !isPictoReady(formData, isRafalePicto(formData.type) ? RAFALE_PICTO_FIELDS : PICTO_FIELDS) ? 'Complétez les mots (ou le filtre du pool) et une durée de 30 à 300 s' : undefined))}
                  className="submit-btn"
                >
                  {editingId ? 'Modifier' : 'Ajouter'}
                </Button>

                {/* Storage indicator */}
                <div className="storage-mini">
                  <div className="storage-bar-mini">
                    <motion.div
                      className="storage-fill-mini"
                      initial={{ width: 0 }}
                      animate={{ width: `${storagePercent}%` }}
                      style={{
                        backgroundColor: storagePercent > 80 ? 'var(--error)' :
                          storagePercent > 60 ? 'var(--warning)' : 'var(--success)'
                      }}
                    />
                  </div>
                  <span className="storage-text">
                    {storagePercent.toFixed(1)}% - {fsInfo ? `${(parseInt(fsInfo.FREE) / 1024 / 1024).toFixed(1)} MB libres` : ''}
                  </span>
                </div>
              </form>
            </CardBody>
          </Card>
        </aside>
      </div>
        </>
      )}

      {showAIModal && (
        <AIGenerateModal
          onClose={() => setShowAIModal(false)}
          apiKeyConfigured={providerConfigured}
          provider={aiConfig.provider}
          categories={apiCategories}
          // T2.5 — la modale lit gameState.quiz*, jamais l'état local du
          // formulaire ci-dessus : la génération doit utiliser ce qui est
          // réellement enregistré et diffusé (cohérent avec l'écran TV).
          quizTheme={gameState.quizTheme}
          quizPopulations={gameState.quizPopulations}
          quizDifficulties={gameState.quizDifficulties}
          quizLanguage={gameState.quizLanguage}
          quizObjectives={gameState.quizObjectives}
          // #215 — hasUnsavedQuizChanges (T2.5) omis délibérément : le
          // formulaire Quiz vit désormais sur une page séparée
          // (BackstagePage.jsx), donc plus jamais "non enregistré ET visible
          // en même temps" que cette modale — le prop retombe sur son défaut
          // (false), structurellement toujours correct depuis cette page.
          questions={questions}
          aiJob={aiJob}
          onCancelGeneration={cancelAiGeneration}
          interBatchDelayMs={aiConfig.interBatchDelayMs}
          maxConsecutiveFailures={aiConfig.maxConsecutiveFailures}
          onGenerated={handleAIGenerated}
          onNavigateToQuizSettings={handleNavigateToQuizSettings}
        />
      )}

      {aiToast && (
        <div className={`wifi-toast wifi-toast-${aiToast.type}`}>
          {aiToast.message}
        </div>
      )}

      {shuffleToast && (
        <div className={`wifi-toast wifi-toast-${shuffleToast.type}`}>
          {shuffleToast.message}
        </div>
      )}

      {/* #219 — avertissement contextuel son (durée vs Question.TIME),
          même patron aiToast/shuffleToast ci-dessus. */}
      {soundToast && (
        <div className={`wifi-toast wifi-toast-${soundToast.type}`}>
          {soundToast.message}
        </div>
      )}
    </div>
  )
}
