// #332 — IntrusPanel (régie) : clé des intrus, Terminer, séries / MAX.
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import IntrusPanel from './IntrusPanel'

const ITEMS = [{ ID: 'a', TEXT: 'Paris' }, { ID: 'b', TEXT: 'Lyon' }, { ID: 'c', TEXT: 'Banane' }]
const gs = (over = {}) => ({
  phase: 'STARTED', question: { INTRUS_ITEMS: ITEMS, INTRUS_WRONG: ['c'], INTRUS_DISPLAY: 'VISIBLE' },
  INTRUS_SUBPHASE: 'GRID', INTRUS_ORDER: ['a', 'b', 'c'], INTRUS_CARD_STATES: {}, INTRUS_CARD_TEAMS: {},
  INTRUS_CURRENT_TEAM: 'Rouge', INTRUS_PARTICIPATING_TEAMS: ['Rouge'], INTRUS_ELIMINATED_TEAMS: [], INTRUS_WINNERS: [],
  INTRUS_LAST_RESULT: {}, INTRUS_TEAM_SERIES: {}, INTRUS_COUNTS: { GOOD_TOTAL: 2, WRONG_TOTAL: 1, GOOD_FOUND: 0, WRONG_FOUND: 0 },
  ...over,
})
const mount = (g, h = {}) => {
  const p = { onSelect: vi.fn(), onEnd: vi.fn(), ...h }
  render(<IntrusPanel gameState={g} {...p} />)
  return p
}

describe('IntrusPanel', () => {
  it('la clé marque les intrus ✗ et les bonnes ✓ (réservé admin / anim)', () => {
    mount(gs())
    const rows = Array.from(screen.getByTestId('intrus-key').children)
    expect(rows).toHaveLength(3)
    expect(rows[0].textContent).toContain('✓')
    expect(rows[2].textContent).toContain('✗')
    expect(rows[2].textContent).toContain('Banane')
  })
  it('plus de bouton « Continuer » (rév. 8), même avec un verdict récent', () => {
    mount(gs({ INTRUS_LAST_RESULT: { SEQ: 1, ID: 'a', RESULT: 'GOOD', TEAM: 'Rouge', POINTS: 1 } }))
    expect(screen.queryByTestId('intrus-continue')).toBeNull()
    expect(screen.queryByText('Continuer')).toBeNull()
  })
  it('Terminer la manche : actif en jeu et en pause, inactif une fois révélée', () => {
    let p = mount(gs())
    fireEvent.click(screen.getByTestId('intrus-end'))
    expect(p.onEnd).toHaveBeenCalledTimes(1)
    document.body.innerHTML = ''
    mount(gs({ phase: 'PAUSED' }))
    expect(screen.getByTestId('intrus-end').disabled).toBe(false)
    document.body.innerHTML = ''
    mount(gs({ phase: 'REVEALED', INTRUS_END_REASON: 'ALL_GOOD_FOUND' }))
    expect(screen.getByTestId('intrus-end').disabled).toBe(true)
    expect(screen.getByText(/toutes les bonnes réponses trouvées/)).toBeTruthy()
  })
  it('la clé est en lecture seule (INTRUS_SELECT non ouvert à l\'admin) : aucune ligne cliquable', () => {
    const p = mount(gs())
    const rows = Array.from(screen.getByTestId('intrus-key').children)
    rows.forEach(r => { expect(r.tagName).not.toBe('BUTTON'); fireEvent.click(r) })
    expect(within(screen.getByTestId('intrus-key')).queryAllByRole('button')).toHaveLength(0)
    expect(p.onSelect).not.toHaveBeenCalled()
  })
  it('séries / MAX affichés seulement avec la RAZ', () => {
    mount(gs())
    expect(screen.queryByTestId('intrus-series')).toBeNull()
    document.body.innerHTML = ''
    mount(gs({ INTRUS_TEAM_SERIES: { Rouge: { GOOD: 1, POINTS: 2, MAX: 3 } } }))
    expect(screen.getByTestId('intrus-series').textContent).toMatch(/Rouge.*MAX\s*3/)
  })
})
