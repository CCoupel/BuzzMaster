import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import PlayerDisplay from './PlayerDisplay'

// ---------------------------------------------------------------------------
// Mocks — PlayerDisplay imports
// framer-motion est auto-mocké via l'alias vite.config.js (src/mocks/framer-motion.jsx)
// ---------------------------------------------------------------------------

vi.mock('nosleep.js', () => ({
  default: class NoSleep {
    enable() { return Promise.resolve() }
    disable() {}
  },
}))

vi.mock('canvas-confetti', () => ({ default: vi.fn() }))

vi.mock('../hooks/GameContext', () => ({
  useGame: vi.fn(),
  GameProvider: ({ children }) => children,
}))

vi.mock('../components/Timer', () => ({
  // #185 (correction ponctuelle) — hintMarkers exposé via un attribut data-*
  // pour vérifier son câblage sans dépendre du rendu réel de Timer.jsx
  // (déjà testé en isolation) ; rétrocompatible avec les tests existants qui
  // ne lisent que le textContent (currentTime).
  default: ({ currentTime, hintMarkers }) => (
    <div data-testid="timer" data-hint-markers={hintMarkers ? JSON.stringify(hintMarkers) : ''}>
      {currentTime}
    </div>
  ),
}))

vi.mock('../components/Podium', () => ({
  default: () => <div data-testid="podium" />,
}))

vi.mock('../components/QRCodeOverlay', () => ({
  default: () => null,
}))

vi.mock('../components/QRCodeDisplay', () => ({
  default: () => null,
}))

vi.mock('./QuestionsPage', () => ({
  CATEGORIES: [],
}))

vi.mock('../constants/colors', () => ({
  getCategoryColor: vi.fn(() => '#8b5cf6'),
}))

vi.mock('../utils/colorUtils', () => ({
  getRgbColor: vi.fn((color) => (Array.isArray(color) ? `rgb(${color.join(',')})` : color)),
}))

vi.mock('./PlayerDisplay.css', () => ({}))
vi.mock('../styles/neon.css', () => ({}))

// ---------------------------------------------------------------------------
// Import useGame après les mocks
// ---------------------------------------------------------------------------
import { useGame } from '../hooks/GameContext'

// ---------------------------------------------------------------------------
// Isolation entre tests — correction QA (_work/reports/qa-20260827-190500.md
// §2) : le test "aperçu admin (?admin=true)" (describe carte MEMOTION,
// hérité, non modifié ici) restaure l'URL avec
// `window.history.pushState({}, '', originalSearch)` — mais si
// `originalSearch` valait `''` (cas du tout premier test à manipuler l'URL
// dans ce fichier), pousser une chaîne vide comme 3e argument résout comme
// "URL courante inchangée" (résolution d'URL relative), PAS comme "retirer
// la query string" : `?admin=true` reste dans `window.location.search` pour
// tous les tests suivants du fichier (jsdom partage un seul `window` par
// fichier de test, pas par test). `afterEach` global ci-dessous neutralise
// cette pollution après CHAQUE test, quel que soit celui qui l'a introduite,
// plutôt que de modifier le test existant fautif (règle de non-régression —
// ne pas toucher un test hérité sans changement de contrat documenté).
// `cleanup()` explicite en complément : ce fichier ne l'appelait jamais
// lui-même avant ce correctif (l'auto-cleanup RTL par défaut suffisait tant
// qu'aucun test ne laissait de state global — window.history — fuiter).
// ---------------------------------------------------------------------------
let initialHref
beforeAll(() => {
  initialHref = window.location.href
})
afterEach(() => {
  cleanup()
  window.history.pushState({}, '', initialHref)
})

// ---------------------------------------------------------------------------
// INTRUS (#332, cycle 3) — clic sur une card → INTRUS_SELECT émis, via le vrai câblage de PlayerDisplay
// (useGame().intrusSelect → IntrusTvGrid → MotionCardGrid → MotionCardTile). Le test unitaire de
// IntrusTvGrid montait le composant seul : il ne voyait pas le câblage de PlayerDisplay.
// ---------------------------------------------------------------------------
const ITEMS = [{ ID: 'i1', TEXT: 'Paris' }, { ID: 'i2', TEXT: 'Sydney' }, { ID: 'i3', TEXT: 'Rome' }, { ID: 'i4', TEXT: 'Oslo' }]

const makeIntrusMock = (over = {}, intrusSelect = vi.fn()) => ({
  intrusSelect,
  gameState: {
    phase: 'STARTED',
    remote: 'GAME',
    timer: 90,
    totalTime: 120,
    question: { TYPE: 'INTRUS', QUESTION: 'Capitales', INTRUS_MODE: 'SOLO', INTRUS_DISPLAY: 'VISIBLE', INTRUS_ITEMS: ITEMS },
    INTRUS_SUBPHASE: 'GRID',
    INTRUS_ORDER: ['i1', 'i2', 'i3', 'i4'],
    INTRUS_CARD_STATES: { i1: 'UNPLAYED', i2: 'UNPLAYED', i3: 'UNPLAYED', i4: 'UNPLAYED' },
    INTRUS_CARD_TEAMS: {},
    INTRUS_CURRENT_TEAM: 'Rouge',
    INTRUS_CURRENT_TEAM_COLOR: [220, 38, 38],
    INTRUS_PARTICIPATING_TEAMS: ['Rouge'],
    INTRUS_ELIMINATED_TEAMS: [],
    INTRUS_LAST_RESULT: { SEQ: 0, ID: '', TEAM: '', RESULT: '', POINTS: 0, SERIES_LOST: false },
    INTRUS_COUNTS: { GOOD_FOUND: 0, GOOD_TOTAL: 3, WRONG_FOUND: 0, WRONG_TOTAL: 1 },
    INTRUS_TEAM_SERIES: {},
    INTRUS_WINNERS: [],
    ...over,
  },
  teams: { r: { NAME: 'Rouge', COLOR: [220, 38, 38] } },
  bumpers: {},
  flipMemoryCard: vi.fn(),
  selectMotionCard: vi.fn(),
  status: 'connected',
})

describe('PlayerDisplay — INTRUS : clic sur une card → INTRUS_SELECT', () => {
  beforeEach(() => vi.clearAllMocks())

  it('tablette liée à l\'équipe qui a la main : le toucher émet intrusSelect(id)', () => {
    const spy = vi.fn()
    useGame.mockReturnValue(makeIntrusMock({}, spy))
    const { getByText } = render(<PlayerDisplay isVPlayer teamName="Rouge" playerId="b1" />)
    fireEvent.click(getByText('Paris'))
    expect(spy).toHaveBeenCalledWith('i1', 0)
  })

  it('tablette d\'une autre équipe : aucun envoi', () => {
    const spy = vi.fn()
    useGame.mockReturnValue(makeIntrusMock({}, spy))
    const { getByText } = render(<PlayerDisplay isVPlayer teamName="Bleu" playerId="b2" />)
    fireEvent.click(getByText('Paris'))
    expect(spy).not.toHaveBeenCalled()
  })

  it('aperçu régie (?admin=true) : le clic émet intrusSelect(id)', () => {
    window.history.pushState({}, '', '/tv?admin=true')
    const spy = vi.fn()
    useGame.mockReturnValue(makeIntrusMock({}, spy))
    const { getByText } = render(<PlayerDisplay />)
    fireEvent.click(getByText('Sydney'))
    expect(spy).toHaveBeenCalledWith('i2', 0)
  })

  it('TV publique (ni aperçu ni tablette) : aucun envoi', () => {
    const spy = vi.fn()
    useGame.mockReturnValue(makeIntrusMock({}, spy))
    const { getByText } = render(<PlayerDisplay />)
    fireEvent.click(getByText('Paris'))
    expect(spy).not.toHaveBeenCalled()
  })

  it('état serveur réaliste juste après START (CARD_STATES vide) : card sélectionnable', () => {
    const spy = vi.fn()
    useGame.mockReturnValue(makeIntrusMock({ INTRUS_CARD_STATES: {} }, spy))
    const { getByText } = render(<PlayerDisplay isVPlayer teamName="Rouge" playerId="b1" />)
    fireEvent.click(getByText('Rome'))
    expect(spy).toHaveBeenCalledWith('i3', 0)
  })

  it('2 sélections de suite sans pause (rév. 8) : la 2ᵉ part avec le SEQ du verdict de la 1ʳᵉ, verdict encore affiché', () => {
    const spy = vi.fn()
    useGame.mockReturnValue(makeIntrusMock({}, spy))
    const { getByText, rerender } = render(<PlayerDisplay isVPlayer teamName="Rouge" playerId="b1" />)
    fireEvent.click(getByText('Paris'))
    expect(spy).toHaveBeenLastCalledWith('i1', 0)
    // le serveur répond : verdict SEQ 1, Paris trouvée, la main reste à Rouge (aucun blocage entre deux sélections)
    useGame.mockReturnValue(makeIntrusMock({
      INTRUS_CARD_STATES: { i1: 'GOOD', i2: 'UNPLAYED', i3: 'UNPLAYED', i4: 'UNPLAYED' }, INTRUS_CARD_TEAMS: { i1: 'Rouge' },
      INTRUS_LAST_RESULT: { SEQ: 1, ID: 'i1', TEAM: 'Rouge', RESULT: 'GOOD', POINTS: 1, SERIES_LOST: false },
    }, spy))
    rerender(<PlayerDisplay isVPlayer teamName="Rouge" playerId="b1" />)
    fireEvent.click(getByText('Rome'))
    expect(spy).toHaveBeenLastCalledWith('i3', 1)
  })
})
