// #332 (M-3) — AnimMotionGrid en mode INTRUS : une seule marque par card (✗ / ✓), jamais doublée.
import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import AnimMotionGrid from './AnimMotionGrid'

const card = (over) => ({ id: 'a', title: 'Paris', footer: '', state: 'UNPLAYED', face: 'text', coord: '', isKey: false, teamColor: null, teamLabel: '', ...over })
const titleOf = (cardProps) => {
  const { container } = render(
    <AnimMotionGrid cards={[card(cardProps)]} phase="STARTED" subphase="GRID" currentTeam="" teams={{}} onSelect={vi.fn()} hud={[]} />
  )
  return container.querySelector('.anim-motion-card-title')?.textContent
}
const count = (s, ch) => (s.match(new RegExp(ch, 'g')) || []).length

describe('AnimMotionGrid INTRUS — une seule marque par card', () => {
  it.each([
    ['wrong', 'WRONG', '✗'], ['misswrong', 'WRONG', '✗'],
  ])('face %s : un seul ✗, même avec la marque de la clé', (face, state, mark) => {
    const t = titleOf({ face, state, isKey: true, teamLabel: 'Rouge' })
    expect(count(t, mark)).toBe(1)
    expect(t).toContain('Paris')
  })
  it('face good : un seul ✓ et aucun ✗', () => {
    const t = titleOf({ face: 'good', state: 'GOOD', teamLabel: 'Rouge' })
    expect(count(t, '✓')).toBe(1)
    expect(t).not.toContain('✗')
  })
  it('face text (non jouée) : ✗ de la clé seulement pour un intrus, rien sinon', () => {
    expect(count(titleOf({ face: 'text', isKey: true }), '✗')).toBe(1)
    expect(titleOf({ face: 'text', isKey: false })).toBe('Paris')
  })
})
