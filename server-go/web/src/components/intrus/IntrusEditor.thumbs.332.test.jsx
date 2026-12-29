// #332 (M-4) — aperçus d'image de l'éditeur INTRUS : un seul createObjectURL par fichier malgré les rendus,
// révocation au retrait de l'image et au démontage.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render } from '@testing-library/react'
import IntrusEditor from './IntrusEditor'
import { newIntrusItem } from './intrusForm'

vi.mock('./IntrusEditor.css', () => ({}))

let created, revoked
beforeEach(() => {
  created = []; revoked = []
  let n = 0
  URL.createObjectURL = vi.fn(() => { const u = `blob:test/${++n}`; created.push(u); return u })
  URL.revokeObjectURL = vi.fn(u => { revoked.push(u) })
})
afterEach(() => { vi.restoreAllMocks() })

const file = (name) => new File([new Uint8Array([1, 2, 3])], name, { type: 'image/png' })
const values = (items) => ({
  intrusItems: items, intrusMode: 'SOLO', intrusDisplay: 'VISIBLE', intrusMemorizeDuration: '10',
  intrusSuddenDeath: false, intrusReset: false, intrusWrongPenalty: '0', time: '0', points: '1',
})
const base = (f1, f2) => [
  newIntrusItem({ text: 'A', image: f1 }), newIntrusItem({ text: 'B', image: f2 }),
  newIntrusItem({ text: 'C' }), newIntrusItem({ text: 'D', wrong: true }),
]

describe('IntrusEditor — aperçus d\'image (M-4)', () => {
  it('une URL par fichier, stable sur les rendus successifs', () => {
    const [f1, f2] = [file('a.png'), file('b.png')]
    const items = base(f1, f2)
    const { rerender } = render(<IntrusEditor values={values(items)} onChange={() => {}} />)
    expect(created).toHaveLength(2)
    for (let i = 0; i < 5; i++) rerender(<IntrusEditor values={values([...items])} onChange={() => {}} />)
    expect(created).toHaveLength(2)
    expect(revoked).toHaveLength(0)
  })

  it('l\'image retirée voit son aperçu révoqué, l\'autre reste', () => {
    const [f1, f2] = [file('a.png'), file('b.png')]
    const items = base(f1, f2)
    const { rerender } = render(<IntrusEditor values={values(items)} onChange={() => {}} />)
    const urlOfFirst = created[0]
    const without = [{ ...items[0], image: null }, ...items.slice(1)]
    rerender(<IntrusEditor values={values(without)} onChange={() => {}} />)
    expect(revoked).toEqual([urlOfFirst])
    expect(created).toHaveLength(2)
  })

  it('au démontage, tous les aperçus restants sont révoqués (une seule fois chacun)', () => {
    const [f1, f2] = [file('a.png'), file('b.png')]
    const { unmount } = render(<IntrusEditor values={values(base(f1, f2))} onChange={() => {}} />)
    unmount()
    expect([...revoked].sort()).toEqual([...created].sort())
  })

  it('une image déjà enregistrée (chaîne) ne crée aucune URL d\'objet', () => {
    const items = [newIntrusItem({ text: 'A', image: '/question/1/a.png' }), newIntrusItem({ text: 'B' }), newIntrusItem({ text: 'C' }), newIntrusItem({ text: 'D', wrong: true })]
    render(<IntrusEditor values={values(items)} onChange={() => {}} />)
    expect(created).toHaveLength(0)
  })
})
