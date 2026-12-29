import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import AnimMotionGrid from './AnimMotionGrid'

// ---------------------------------------------------------------------------
// LOT-1 (#333, v14.0.0) — NON-RÉGRESSION de la grille MEMOTION tablette
// (/anim) AVANT paramétrage d'AnimMotionGrid (cards normalisées + HUD).
// Complément additif de AnimMotionGrid.test.jsx (immuable) : fige la
// structure DOM, les libellés ARIA et les valeurs de style actuels.
// ---------------------------------------------------------------------------

const CARDS = [
  { ID: 'c1', RECTO_THEME: 'Cinéma', DIFFICULTY: 1 },
  { ID: 'c2', RECTO_THEME: 'Sport', DIFFICULTY: 2 },
  { ID: 'c3', RECTO_THEME: 'Histoire', DIFFICULTY: 3 },
  { ID: 'c4', RECTO_THEME: 'Musique' }, // sans DIFFICULTY → repli 1 étoile
  { ID: 'c5', RECTO_THEME: 'Science', DIFFICULTY: 2 },
  { ID: 'c6', RECTO_THEME: 'Cuisine', DIFFICULTY: 3 },
]

const props = (o = {}) => ({
  question: { ID: 'q', MOTION_CARDS: CARDS },
  phase: 'STARTED',
  subphase: 'GRID',
  cardStates: {},
  cardTeams: {},
  currentTeam: '',
  selectedId: null,
  teams: {},
  onSelect: vi.fn(),
  ...o,
})
const secret = { ID: 'q', MOTION_MEMORIZE_DURATION: 15, MOTION_CARDS: CARDS }
const cards = (c) => Array.from(c.querySelectorAll('.anim-motion-grid > button.anim-motion-card'))

describe('NR AnimMotionGrid — structure', () => {
  it('racine .anim-motion = HUD puis grille ; HUD sans « au tour de » hors STARTED ou sans équipe', () => {
    const { container } = render(<AnimMotionGrid {...props()} />)
    const root = container.firstChild
    expect(root.className).toBe('anim-motion')
    expect(Array.from(root.children).map(e => e.className)).toEqual(['anim-motion-hud', 'anim-motion-grid'])
    expect(root.querySelector('.anim-motion-hud-turn')).toBeNull()
    expect(root.querySelectorAll('.anim-motion-hud-chip')).toHaveLength(1)
  })

  it('HUD : puce « au tour de <équipe> » en tête (classe -turn) seulement en phase STARTED', () => {
    let r = render(<AnimMotionGrid {...props({ currentTeam: 'Rouges' })} />)
    const chips = r.container.querySelectorAll('.anim-motion-hud-chip')
    expect(chips).toHaveLength(2)
    expect(chips[0].className).toMatch(/\banim-motion-hud-turn\b/)
    expect(chips[0].querySelector('.anim-motion-hud-key').textContent).toBe('au tour de')
    expect(chips[0].querySelector('.anim-motion-hud-value').textContent).toBe('Rouges')
    expect(chips[1].querySelector('.anim-motion-hud-key').textContent).toBe('cartes')
    expect(chips[1].querySelector('.anim-motion-hud-value').textContent).toBe('0/6')
    r.unmount()
    r = render(<AnimMotionGrid {...props({ currentTeam: 'Rouges', phase: 'PAUSED' })} />)
    expect(r.container.querySelector('.anim-motion-hud-turn')).toBeNull()
  })

  it('HUD : compteur ne compte que les cartes DONE (QUESTION / REVEALED ne comptent pas)', () => {
    const { container } = render(<AnimMotionGrid {...props({ cardStates: { c1: 'DONE', c2: 'QUESTION', c3: 'REVEALED', c4: 'DONE' } })} />)
    expect(container.querySelectorAll('.anim-motion-hud-value')[0].textContent).toBe('2/6')
  })

  it('une <button type="button"> par carte, dans l\'ordre de MOTION_CARDS ; colonnes via --anim-motion-cols', () => {
    const { container } = render(<AnimMotionGrid {...props()} />)
    const b = cards(container)
    expect(b).toHaveLength(6)
    b.forEach(el => expect(el.getAttribute('type')).toBe('button'))
    expect(container.querySelector('.anim-motion-grid').style.getPropertyValue('--anim-motion-cols')).toBe('3')
    expect(b.map(el => el.querySelector('.anim-motion-card-title').textContent)).toEqual(CARDS.map(c => c.RECTO_THEME))
  })
})

describe('NR AnimMotionGrid — contenu et libellés ARIA', () => {
  it('mode normal : titre puis étoiles (repli 1) ; aria-label = thème', () => {
    const { container } = render(<AnimMotionGrid {...props()} />)
    const b = cards(container)
    expect(Array.from(b[0].children).map(e => e.className)).toEqual(['anim-motion-card-title', 'anim-motion-card-stars'])
    expect(b.map(el => el.querySelector('.anim-motion-card-stars').textContent)).toEqual(['★', '★★', '★★★', '★', '★★', '★★★'])
    expect(b[1].getAttribute('aria-label')).toBe('Sport')
  })

  it('thème absent : aria-label « Carte <rang> » (rang à partir de 1)', () => {
    const q = { ID: 'q', MOTION_CARDS: [{ ID: 'a', DIFFICULTY: 1 }, { ID: 'b', DIFFICULTY: 1 }] }
    const { container } = render(<AnimMotionGrid {...props({ question: q })} />)
    expect(cards(container).map(el => el.getAttribute('aria-label'))).toEqual(['Carte 1', 'Carte 2'])
  })

  it('mode Secret / GRID : coordonnée seule (A1, A2, A3, B1…), aria-label « Carte <coord> »', () => {
    const { container } = render(<AnimMotionGrid {...props({ question: secret })} />)
    const b = cards(container)
    expect(b.map(el => el.querySelector('.anim-motion-card-coord').textContent)).toEqual(['A1', 'A2', 'A3', 'B1', 'B2', 'B3'])
    expect(b[3].getAttribute('aria-label')).toBe('Carte B1')
    expect(Array.from(b[0].children).map(e => e.className)).toEqual(['anim-motion-card-coord'])
  })

  it('mode Secret / MEMORIZE : thèmes et étoiles visibles, aria-label = thème, cartes inertes', () => {
    const { container } = render(<AnimMotionGrid {...props({ question: secret, subphase: 'MEMORIZE' })} />)
    const b = cards(container)
    expect(b[0].querySelector('.anim-motion-card-title').textContent).toBe('Cinéma')
    expect(b[0].getAttribute('aria-label')).toBe('Cinéma')
    expect(container.querySelector('.anim-motion-card-coord')).toBeNull()
    b.forEach(el => { expect(el.disabled).toBe(true); expect(el.className).toMatch(/anim-motion-card-inert/) })
  })

  it('mode Secret : une carte DONE montre titre + équipe (pas la coordonnée)', () => {
    const { container } = render(<AnimMotionGrid {...props({ question: secret, cardStates: { c1: 'DONE' }, cardTeams: { c1: 'Rouges' } })} />)
    const done = cards(container)[0]
    expect(Array.from(done.children).map(e => e.className)).toEqual(['anim-motion-card-title', 'anim-motion-card-team'])
    expect(done.querySelector('.anim-motion-card-coord')).toBeNull()
  })
})

describe('NR AnimMotionGrid — états, couleurs, clic', () => {
  it('classes d\'état : active (cliquable GRID+STARTED), inert (sinon), done', () => {
    const { container } = render(<AnimMotionGrid {...props({ cardStates: { c2: 'DONE' } })} />)
    const b = cards(container)
    expect(b[0].className).toBe('anim-motion-card anim-motion-card-active')
    expect(b[1].className).toBe('anim-motion-card anim-motion-card-done')
    const inert = render(<AnimMotionGrid {...props({ subphase: 'QUESTION' })} />)
    expect(cards(inert.container)[0].className).toBe('anim-motion-card anim-motion-card-inert')
  })

  it('DONE : titre + « <équipe> ✓ », couleur gagnante = rgb de l\'équipe, repli #4b4368 sans gagnant', () => {
    const { container } = render(<AnimMotionGrid {...props({
      cardStates: { c1: 'DONE', c2: 'DONE', c3: 'DONE' },
      cardTeams: { c1: 'Rouges', c3: 'Fantômes' },
      teams: { Rouges: { COLOR: [255, 0, 0] } },
    })} />)
    const b = cards(container)
    expect(b[0].querySelector('.anim-motion-card-team').textContent).toBe('Rouges ✓')
    expect(b[0].querySelector('.anim-motion-card-title').textContent).toBe('Cinéma')
    expect(b[0].style.getPropertyValue('--anim-motion-winner-color')).toMatch(/255,\s*0,\s*0/)
    expect(b[1].querySelector('.anim-motion-card-team').textContent).toBe('PERSONNE –')
    expect(b[1].style.getPropertyValue('--anim-motion-winner-color')).toBe('#4b4368')
    // équipe inconnue de `teams` : nom affiché, couleur neutre
    expect(b[2].querySelector('.anim-motion-card-team').textContent).toBe('Fantômes ✓')
    expect(b[2].style.getPropertyValue('--anim-motion-winner-color')).toBe('#4b4368')
    // une carte non jouée ne porte pas la variable
    const idle = render(<AnimMotionGrid {...props()} />)
    expect(cards(idle.container)[0].style.getPropertyValue('--anim-motion-winner-color')).toBe('')
  })

  it('clic : seule une carte non jouée en GRID/STARTED émet onSelect(ID) ; selectedId n\'a aucun effet visuel', () => {
    const onSelect = vi.fn()
    const { container } = render(<AnimMotionGrid {...props({ onSelect, selectedId: 'c2', cardStates: { c1: 'DONE' } })} />)
    const b = cards(container)
    fireEvent.click(b[0])
    expect(onSelect).not.toHaveBeenCalled()
    fireEvent.click(b[1])
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith('c2')
    expect(b[1].className).toBe('anim-motion-card anim-motion-card-active')
  })

  it('état de carte absent de cardStates ⇒ UNPLAYED ; états de carte undefined acceptés', () => {
    const { container } = render(<AnimMotionGrid {...props({ cardStates: undefined, cardTeams: undefined, teams: undefined })} />)
    expect(cards(container).every(el => !el.disabled)).toBe(true)
  })
})

describe('NR AnimMotionGrid — aria-label d\'une card DONE (phase × Secret)', () => {
  const done = { cardStates: { c4: 'DONE' }, cardTeams: { c4: 'Rouges' } }
  const label = (o) => cards(render(<AnimMotionGrid {...props({ ...done, ...o })} />).container)[3].getAttribute('aria-label')

  it('Secret / GRID : « Carte B1 » (coordonnée), jamais le titre, même si la card est DONE', () => {
    expect(label({ question: secret })).toBe('Carte B1')
  })
  it('Secret / MEMORIZE : titre', () => {
    expect(label({ question: secret, subphase: 'MEMORIZE' })).toBe('Musique')
  })
  it.each(['SELECTED', 'QUESTION', 'REVEAL'])('Secret / %s : titre', (subphase) => {
    expect(label({ question: secret, subphase })).toBe('Musique')
  })
  it('mode normal / GRID : titre (DONE ou non)', () => {
    expect(label({})).toBe('Musique')
    expect(label({ cardStates: {} })).toBe('Musique')
  })
  it('Secret / GRID : une card non jouée garde « Carte B1 » (témoin)', () => {
    expect(label({ question: secret, cardStates: {} })).toBe('Carte B1')
  })
})
