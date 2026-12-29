import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'

// framer-motion est aliasé sur un mock qui supprime `animate` / `transition` :
// ici on le remplace localement par un mock qui les expose en data-attributs,
// pour observer le retournement sur place (LOT-1 reliquat M3, INTRUS M1 = B).
vi.mock('framer-motion', () => {
  const make = (Tag) => function M({ children, animate, transition, initial, exit, ...rest }) {
    return (
      <Tag {...rest} data-animate={animate ? JSON.stringify(animate) : undefined}
        data-transition={transition ? JSON.stringify(transition) : undefined}>{children}</Tag>
    )
  }
  const cache = {}
  return { motion: new Proxy({}, { get: (_, t) => (cache[t] ||= make(t)) }), AnimatePresence: ({ children }) => children }
})

import MotionCardTile from './MotionCardTile'
import MotionCardGrid from './MotionCardGrid'

const card = (o = {}) => ({ id: 'a', title: 'Paris', image: '', footer: '', state: 'UNPLAYED', teamColor: null, teamLabel: '', coord: '', ...o })
const inner = (c) => c.querySelector('.memory-card-inner')
const anim = (c) => JSON.parse(inner(c).getAttribute('data-animate'))
const trans = (c) => JSON.parse(inner(c).getAttribute('data-transition'))

describe('MotionCardTile — retournement sur place (flippable / flipped)', () => {
  it('par défaut (MEMOTION) : jamais de rotation, durée 0, même si flipped=true', () => {
    let r = render(<MotionCardTile card={card()} />)
    expect(anim(r.container)).toEqual({ rotateY: 0 })
    expect(trans(r.container)).toEqual({ duration: 0 })
    r.unmount()
    r = render(<MotionCardTile card={card()} flipped />)
    expect(anim(r.container)).toEqual({ rotateY: 0 })
    expect(trans(r.container)).toEqual({ duration: 0 })
  })

  it('flippable sans flipped : dos affiché (rotateY 0), animation de 0,5 s armée', () => {
    const { container } = render(<MotionCardTile card={card()} flippable />)
    expect(anim(container)).toEqual({ rotateY: 0 })
    expect(trans(container)).toEqual({ duration: 0.5 })
  })

  it('flippable + flipped : la tuile se retourne sur place (rotateY 180, 0,5 s)', () => {
    const { container } = render(<MotionCardTile card={card()} flippable flipped />)
    expect(anim(container)).toEqual({ rotateY: 180 })
    expect(trans(container)).toEqual({ duration: 0.5 })
  })

  it('le retournement ne déplace ni ne duplique la tuile : mêmes faces avant/arrière, aucun layoutId ni overlay', () => {
    const { container } = render(<MotionCardTile card={card({ image: '/i.jpg', footer: 'Paris' })} flippable flipped />)
    expect(container.querySelectorAll('.memory-card')).toHaveLength(1)
    expect(Array.from(inner(container).children).map(e => e.className)).toEqual(['memory-card-front', 'memory-card-back'])
    expect(container.querySelector('.memotion-tv-fullscreen')).toBeNull()
  })

  it('face arrière : dos à coordonnées si coord renseignée, sinon titre + image + pied', () => {
    let r = render(<MotionCardTile card={card({ coord: 'B2' })} flippable />)
    expect(r.container.querySelector('.memory-card-back .memotion-card-coord').textContent).toBe('B2')
    expect(r.container.querySelector('.memotion-card-title')).toBeNull()
    r.unmount()
    r = render(<MotionCardTile card={card({ image: '/i.jpg', footer: 'x' })} flippable />)
    expect(r.container.querySelector('.memotion-card-title').textContent).toBe('Paris')
    expect(r.container.querySelector('img.memotion-card-img').getAttribute('src')).toBe('/i.jpg')
    expect(r.container.querySelector('.memotion-card-stars').textContent).toBe('x')
  })

  it('variant : classe memotion-card-variant-<v> ajoutée, aucune pour « memotion »', () => {
    expect(render(<MotionCardTile card={card()} variant="intrus" />).container.querySelector('.memory-card').className).toMatch(/memotion-card-variant-intrus/)
    expect(render(<MotionCardTile card={card()} />).container.querySelector('.memory-card').className).not.toMatch(/variant/)
  })
})

describe('MotionCardGrid — isFlipped par card', () => {
  const cards = [card({ id: 'a' }), card({ id: 'b' }), card({ id: 'c' })]

  it('flippable : chaque tuile reçoit isFlipped(card) ; les autres restent sur le dos', () => {
    const { container } = render(<MotionCardGrid cards={cards} flippable isFlipped={(c) => c.id === 'b'} />)
    const rot = Array.from(container.querySelectorAll('.memory-card-inner')).map(el => JSON.parse(el.getAttribute('data-animate')).rotateY)
    expect(rot).toEqual([0, 180, 0])
  })

  it('sans flippable : isFlipped est sans effet', () => {
    const { container } = render(<MotionCardGrid cards={cards} isFlipped={() => true} />)
    const rot = Array.from(container.querySelectorAll('.memory-card-inner')).map(el => JSON.parse(el.getAttribute('data-animate')).rotateY)
    expect(rot).toEqual([0, 0, 0])
  })

  it('flippable sans isFlipped : aucune tuile retournée', () => {
    const { container } = render(<MotionCardGrid cards={cards} flippable />)
    expect(Array.from(container.querySelectorAll('.memory-card-inner')).every(el => JSON.parse(el.getAttribute('data-animate')).rotateY === 0)).toBe(true)
  })

  it('canSelect (booléen ou fonction) et onSelect : clic uniquement sur les tuiles autorisées', () => {
    const onSelect = vi.fn()
    const { container } = render(<MotionCardGrid cards={cards} canSelect={(c) => c.id !== 'a'} onSelect={onSelect} />)
    const t = container.querySelectorAll('.memory-card')
    t[0].click(); t[1].click()
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith('b')
    expect(t[0].style.cursor).toBe('default')
    expect(t[1].style.cursor).toBe('pointer')
  })
})
