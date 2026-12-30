// #332 — IntrusTvGrid : clic de désignation réservé (tablette de l'équipe qui a la main, aperçu régie), bandeau,
// confidentialité (aucune clé), compteurs, séries en RAZ. Le moteur de cards est celui de MEMOTION (MotionCardGrid).
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import IntrusTvGrid from './IntrusTvGrid'

const ITEMS = [{ ID: 'a', TEXT: 'Paris' }, { ID: 'b', TEXT: 'Lyon' }, { ID: 'c', TEXT: 'Rome' }, { ID: 'd', TEXT: 'Banane' }]
const state = (over = {}) => ({
  phase: 'STARTED', question: { QUESTION: 'Les capitales', INTRUS_ITEMS: ITEMS, INTRUS_DISPLAY: 'VISIBLE' },
  INTRUS_SUBPHASE: 'GRID', INTRUS_ORDER: ['a', 'b', 'c', 'd'], INTRUS_CARD_STATES: {}, INTRUS_CARD_TEAMS: {},
  INTRUS_LAST_RESULT: {}, INTRUS_CURRENT_TEAM: 'Rouge', INTRUS_ELIMINATED_TEAMS: [],
  INTRUS_PARTICIPATING_TEAMS: ['Rouge', 'Bleu'], INTRUS_WINNERS: [], INTRUS_TEAM_SERIES: {},
  INTRUS_COUNTS: { GOOD_TOTAL: 3, WRONG_TOTAL: 1, GOOD_FOUND: 1, WRONG_FOUND: 0 }, ...over,
})
const teams = { Rouge: { COLOR: [255, 0, 0] }, Bleu: { COLOR: [0, 0, 255] } }
const mount = (g, props = {}) => {
  const onSelect = vi.fn()
  render(<IntrusTvGrid gameState={g} teams={teams} getTeamColor={() => '#f00'} onSelect={onSelect} timerNode={<i>t</i>} {...props} />)
  return onSelect
}
const click = (text) => fireEvent.click(screen.getByText(text))

describe('IntrusTvGrid — clic de désignation', () => {
  it('tablette de l\'équipe qui a la main : désigne', () => {
    const onSelect = mount(state(), { playerTeam: 'Rouge' })
    click('Paris')
    expect(onSelect).toHaveBeenCalledWith('a')
  })
  it('tablette d\'une autre équipe, tablette non liée, TV : aucun appel', () => {
    for (const props of [{ playerTeam: 'Bleu' }, { playerTeam: '' }, {}]) {
      const onSelect = mount(state(), props)
      click('Lyon')
      expect(onSelect).not.toHaveBeenCalled()
      document.body.innerHTML = ''
    }
  })
  it('équipe éliminée : aucun appel ; mémorisation : aucun appel même pour l\'aperçu régie', () => {
    let onSelect = mount(state({ INTRUS_ELIMINATED_TEAMS: ['Rouge'] }), { playerTeam: 'Rouge' })
    click('Paris')
    expect(onSelect).not.toHaveBeenCalled()
    document.body.innerHTML = ''
    onSelect = mount(state({ INTRUS_SUBPHASE: 'MEMORIZE' }), { isAdminPreview: true })
    click('Rome')
    expect(onSelect).not.toHaveBeenCalled()
  })
  it('aperçu régie : désigne en GRID ; jamais une card déjà jouée', () => {
    const onSelect = mount(state({ INTRUS_CARD_STATES: { b: 'GOOD' }, INTRUS_CARD_TEAMS: { b: 'Rouge' } }), { isAdminPreview: true })
    click('Rome')
    expect(onSelect).toHaveBeenCalledWith('c')
    onSelect.mockClear()
    expect(screen.queryByText('Lyon')).toBeNull() // la card jouée montre sa face de verdict, plus son texte
    document.querySelectorAll('.memotion-card, [class*="card"]').forEach(el => fireEvent.click(el))
    expect(onSelect.mock.calls.every(([id]) => id !== 'b')).toBe(true)
  })
})

describe('IntrusTvGrid — contenu public', () => {
  it('thème, compteurs Bonnes / Intrus sans RAZ, équipe au tour', () => {
    mount(state())
    expect(screen.getByText('Les capitales')).toBeTruthy()
    expect(screen.getByText('1/3')).toBeTruthy()
    expect(screen.getByText('0/1')).toBeTruthy()
    expect(screen.getAllByText('Rouge').length).toBeGreaterThan(0)
  })
  it('bandeau du verdict, gagnante en fin de manche', () => {
    mount(state({ INTRUS_SUBPHASE: 'GRID', INTRUS_LAST_RESULT: { SEQ: 0, ID: 'a', RESULT: 'GOOD', TEAM: 'Rouge', POINTS: 2 } }))
    expect(screen.queryByText('✓ Paris — Rouge +2')).toBeNull() // SEQ déjà présent au montage : pas rejoué
    document.body.innerHTML = ''
    mount(state({ phase: 'REVEALED', INTRUS_WINNERS: ['Bleu'] }))
    expect(screen.getByText('Bleu gagne !')).toBeTruthy()
  })
  it('RAZ : la série de l\'équipe en cours et le MAX de chaque équipe remplacent les compteurs', () => {
    mount(state({ INTRUS_TEAM_SERIES: { Rouge: { GOOD: 2, POINTS: 4, MAX: 4 }, Bleu: { GOOD: 0, POINTS: 0, MAX: 2 } } }))
    expect(screen.getByText('MAX 4')).toBeTruthy()
    expect(screen.getByText('MAX 2')).toBeTruthy()
    expect(screen.queryByText(/^Bonnes/)).toBeNull()
  })
  it('jamais de fuite : aucun intrus désigné dans le DOM tant qu\'il n\'est pas joué', () => {
    const { container } = render(<IntrusTvGrid gameState={state()} teams={teams} getTeamColor={() => '#f00'} timerNode={null} />)
    expect(container.textContent).not.toMatch(/INTRUS ·/)
  })
  it('affichage READY : slot d\'attente, aucune card', () => {
    mount(state({ phase: 'READY' }), { showReady: true, readySlot: <span>Prêts ?</span> })
    expect(screen.getByText('Prêts ?')).toBeTruthy()
    expect(screen.queryByText('Paris')).toBeNull()
  })
})

describe('IntrusTvGrid — compteur de manche sur les chips (rév. 8)', () => {
  it('chaque équipe participante affiche INTRUS_ROUND_POINTS à la place du score', () => {
    mount(state({ INTRUS_PARTICIPATING_TEAMS: ['Rouge', 'Bleu'], INTRUS_ROUND_POINTS: { Rouge: 4, Bleu: -1 } }))
    expect(screen.getByTestId('intrus-pts-Rouge').textContent).toBe('4 pts')
    expect(screen.getByTestId('intrus-pts-Bleu').textContent).toBe('-1 pts')
  })
})
