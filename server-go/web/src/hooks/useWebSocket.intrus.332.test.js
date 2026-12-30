import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import useWebSocket from './useWebSocket'
import { buildIntrusCards, canSelectIntrusCard, intrusBanner } from '../utils/intrusCardsView'

// Cycle 3 (#332, KO B2) : le hook ne recopiait aucun champ INTRUS_* dans gameState → INTRUS_SUBPHASE restait
// undefined → aucune card sélectionnable. Ces tests passent par le vrai hook (message serveur → état React → clic → trame).

let ws = null
const sent = []
class MockWebSocket {
  constructor(url) { ws = this; this.url = url; this.readyState = 0 }
  send(m) { sent.push(JSON.parse(m)) }
  close() { this.readyState = 3; this.onclose && this.onclose() }
}
MockWebSocket.OPEN = 1

const ITEMS = [{ ID: 'i1', TEXT: 'Paris' }, { ID: 'i2', TEXT: 'Sydney' }]
const GAME = {
  PHASE: 'STARTED',
  QUESTION: { TYPE: 'INTRUS', INTRUS_DISPLAY: 'VISIBLE', INTRUS_ITEMS: ITEMS },
  INTRUS_SUBPHASE: 'GRID',
  INTRUS_ORDER: ['i2', 'i1'],
  INTRUS_CARD_STATES: { i1: 'UNPLAYED', i2: 'UNPLAYED' },
  INTRUS_CARD_TEAMS: {},
  INTRUS_CURRENT_TEAM: 'Rouge',
  INTRUS_CURRENT_TEAM_COLOR: [220, 38, 38],
  INTRUS_PARTICIPATING_TEAMS: ['Rouge'],
  INTRUS_ELIMINATED_TEAMS: [],
  INTRUS_LAST_RESULT: { SEQ: 4, ID: '', TEAM: '', RESULT: '', POINTS: 0, SERIES_LOST: false },
  INTRUS_COUNTS: { GOOD_FOUND: 0, GOOD_TOTAL: 1, WRONG_FOUND: 0, WRONG_TOTAL: 1 },
  INTRUS_TEAM_SERIES: {},
  INTRUS_WINNERS: [],
  INTRUS_ROUND_POINTS: { Rouge: 0 },
  INTRUS_END_REASON: '',
}
const push = (game) => act(async () => { ws.onmessage({ data: JSON.stringify({ ACTION: 'UPDATE', MSG: { GAME: game } }) }) })

describe('useWebSocket — champs INTRUS (#332, cycle 3)', () => {
  beforeEach(() => { ws = null; sent.length = 0; vi.stubGlobal('WebSocket', MockWebSocket) })
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

  it('état initial : valeurs zéro du contrat (jamais undefined)', () => {
    const { result } = renderHook(() => useWebSocket('/ws/tv'))
    const g = result.current.gameState
    expect(g.INTRUS_SUBPHASE).toBe('')
    expect(g.INTRUS_ORDER).toEqual([])
    expect(g.INTRUS_CARD_STATES).toEqual({})
    expect(g.INTRUS_COUNTS).toEqual({ GOOD_FOUND: 0, GOOD_TOTAL: 0, WRONG_FOUND: 0, WRONG_TOTAL: 0 })
  })

  it('UPDATE serveur : les 14 champs INTRUS_* arrivent dans gameState', async () => {
    const { result } = renderHook(() => useWebSocket('/ws/tv'))
    await push(GAME)
    const g = result.current.gameState
    for (const k of Object.keys(GAME).filter(k => k.startsWith('INTRUS_'))) expect(g[k]).toEqual(GAME[k])
  })

  it('un champ absent d\'un UPDATE garde sa valeur précédente', async () => {
    const { result } = renderHook(() => useWebSocket('/ws/tv'))
    await push(GAME)
    await push({ PHASE: 'STARTED', QUESTION: GAME.QUESTION, INTRUS_END_REASON: 'TIME_UP' })
    expect(result.current.gameState.INTRUS_END_REASON).toBe('TIME_UP')
    expect(result.current.gameState.INTRUS_SUBPHASE).toBe('GRID')
  })

  it('bout en bout client : UPDATE → card sélectionnable → intrusSelect émet INTRUS_SELECT {ID}', async () => {
    const { result } = renderHook(() => useWebSocket('/ws/tv'))
    ws.readyState = 1
    await push(GAME)
    const gs = result.current.gameState
    const cards = buildIntrusCards({ question: gs.question, gameState: gs, getTeamColor: () => '#f00' })
    expect(cards.length).toBe(2)
    const card = cards.find(c => c.id === 'i1')
    expect(canSelectIntrusCard(card, { gameState: gs, isAdminPreview: true })).toBe(true)
    expect(canSelectIntrusCard(card, { gameState: gs, playerTeam: 'Rouge' })).toBe(true)
    act(() => result.current.intrusSelect(card.id, gs.INTRUS_LAST_RESULT.SEQ))
    expect(sent).toContainEqual({ ACTION: 'INTRUS_SELECT', MSG: { ID: 'i1', SEQ: 4 } })
  })
})

describe('INTRUS HIDDEN avec mémorisation 0 : directement en GRID, cards de dos (rév. 7)', () => {
  it('aucune hypothèse « HIDDEN ⇒ MEMORIZE » : cards de dos, sélectionnables, sans bandeau « Mémorisez ! »', () => {
    const gs = { ...GAME, phase: 'STARTED', question: { ...GAME.QUESTION, INTRUS_DISPLAY: 'HIDDEN', INTRUS_MEMORIZE_DURATION: 0 } }
    const cards = buildIntrusCards({ question: gs.question, gameState: gs, getTeamColor: () => '#f00' })
    expect(cards.every(c => c.face === 'back')).toBe(true)
    expect(canSelectIntrusCard(cards[0], { gameState: gs, isAdminPreview: true })).toBe(true)
    expect(intrusBanner(gs)).not.toMatch(/Mémorisez/)
  })
})

describe('useWebSocket — rév. 8 : plus de INTRUS_CONTINUE ni INTRUS_SELECTED', () => {
  it('le hook n\'expose plus intrusContinue ; l\'état n\'a plus INTRUS_SELECTED', () => {
    const { result } = renderHook(() => useWebSocket('/ws/tv'))
    expect(result.current.intrusContinue).toBeUndefined()
    expect('INTRUS_SELECTED' in result.current.gameState).toBe(false)
  })
})

describe('useWebSocket — INTRUS_ROUND_POINTS (rév. 8)', () => {
  beforeEach(() => { ws = null; sent.length = 0; vi.stubGlobal('WebSocket', MockWebSocket) })
  afterEach(() => { vi.unstubAllGlobals() })
  it('compteur de manche : {} au départ, reçu par UPDATE, conservé si absent', async () => {
    const { result } = renderHook(() => useWebSocket('/ws/tv'))
    expect(result.current.gameState.INTRUS_ROUND_POINTS).toEqual({})
    await push({ PHASE: 'STARTED', QUESTION: GAME.QUESTION, INTRUS_ROUND_POINTS: { Rouge: 3 } })
    expect(result.current.gameState.INTRUS_ROUND_POINTS).toEqual({ Rouge: 3 })
    await push({ PHASE: 'STARTED', QUESTION: GAME.QUESTION })
    expect(result.current.gameState.INTRUS_ROUND_POINTS).toEqual({ Rouge: 3 })
  })
})
