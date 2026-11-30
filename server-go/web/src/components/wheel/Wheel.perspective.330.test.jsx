import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'
import Wheel from './Wheel'
import { stripPerspective, signedDistance } from './geometry'

// #330 (v13.1.1) — bandeau en perspective (contracts/wheel-component.md §10).
afterEach(() => { cleanup(); vi.useRealTimers() })

const segs = (n = 22) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, label: String(100 * (i + 1)), kind: 'value' }))
const run = async (ms) => { await act(async () => { vi.advanceTimersByTime(ms) }) }
const cells = (c) => [...c.querySelectorAll('.wheel-cell')]
const visible = (c) => cells(c).filter((e) => e.style.visibility === 'visible')
/** Cellule la plus lumineuse / la plus grande = celle sous le pointeur. */
const centerIndex = (c) => {
  const z = cells(c).map((e) => (e.style.visibility === 'visible' ? Number(e.style.zIndex) : -1))
  return z.indexOf(Math.max(...z))
}

describe('Wheel perspective', () => {
  it('n cellules (aucune répétition), centre pleine taille, latérales plus étroites et assombries', () => {
    const { container } = render(<Wheel segments={segs()} current={5} perspective />)
    const root = container.querySelector('.wheel')
    expect(root.className).toContain('wheel-persp')
    expect(cells(container)).toHaveLength(22)
    expect(centerIndex(container)).toBe(5)
    const c = cells(container)
    expect(c[5].style.filter).toBe('none')
    expect(c[5].style.transform).toContain('scale(1.0000, 1.0600)')
    const side = c[8]
    expect(side.style.visibility).toBe('visible')
    expect(side.style.filter).toMatch(/brightness\(0\.\d+\)/)
    const sx = Number(/scale\(([\d.]+),/.exec(side.style.transform)[1])
    expect(sx).toBeLessThan(1)
    expect(c[5].getAttribute('data-current')).toBe('true')
  })

  it('cellules au-delà de ±6,3 cases masquées, comme stripPerspective', () => {
    const { container } = render(<Wheel segments={segs()} current={0} perspective />)
    cells(container).forEach((e, i) => {
      expect(e.style.visibility === 'visible').toBe(stripPerspective(signedDistance(i, 0, 22)).visible)
    })
    expect(visible(container).length).toBeLessThan(22)
  })

  it('100 mouvements : la cellule courante est sous le pointeur, position normalisée', async () => {
    vi.useFakeTimers()
    const { container, rerender } = render(<Wheel segments={segs()} current={0} perspective />)
    let cur = 0
    for (let k = 0; k < 100; k++) {
      cur = (cur + 1 + (k % 5)) % 22
      rerender(<Wheel segments={segs()} current={cur} perspective />)
      await run(700)
    }
    const root = container.querySelector('.wheel')
    expect(Number(root.getAttribute('data-pos'))).toBe(cur)
    expect(centerIndex(container)).toBe(cur)
    expect(container.querySelector('[data-current="true"]').textContent).toBe(String(100 * (cur + 1)))
    expect(cells(container)).toHaveLength(22)
  }, 30000)

  it('spin puis land : cellule d\'arrêt sous le pointeur', async () => {
    vi.useFakeTimers()
    const { container, rerender } = render(<Wheel segments={segs()} perspective motion={{ mode: 'spin', periodMs: 2500 }} />)
    await run(1500)
    const p = Number(container.querySelector('.wheel').getAttribute('data-pos'))
    expect(p).toBeGreaterThanOrEqual(0)
    expect(p).toBeLessThan(22)
    rerender(<Wheel segments={segs()} perspective motion={{ mode: 'land', to: 9, durationMs: 3000, minTurns: 1 }} />)
    await run(3300)
    expect(centerIndex(container)).toBe(9)
    expect(Number(container.querySelector('.wheel').getAttribute('data-pos'))).toBe(9)
  })

  it('perspective=false : ruban plat inchangé (REP × n cellules, translateX sur le ruban)', () => {
    const { container } = render(<Wheel segments={segs()} current={5} />)
    expect(container.querySelector('.wheel').className).not.toContain('wheel-persp')
    expect(cells(container)).toHaveLength(22 * 7)
    expect(container.querySelector('.wheel-track').style.transform).toMatch(/^translateX\(-/)
    expect(cells(container)[0].style.transform).toBe('')
  })

  it('arc et compact : perspective ignorée', () => {
    const arc = render(<Wheel segments={segs()} current={2} layout="arc" perspective />)
    expect(arc.container.querySelector('.wheel').className).not.toContain('wheel-persp')
    expect(arc.container.querySelectorAll('.wheel-sector')).toHaveLength(22)
    cleanup()
    const compact = render(<Wheel segments={segs()} current={2} size="compact" perspective />)
    expect(compact.container.querySelector('.wheel').className).not.toContain('wheel-persp')
    expect(cells(compact.container)).toHaveLength(22 * 7)
  })

  it('états disabled / played et marque BONUS conservés', () => {
    const s = segs(10)
    s[3] = { ...s[3], state: 'disabled' }
    s[4] = { ...s[4], state: 'played' }
    s[6] = { ...s[6], mark: 'bonus' }
    const { container } = render(<Wheel segments={s} current={5} perspective />)
    const c = cells(container)
    expect(c[3].className).toContain('disabled')
    expect(c[4].className).toContain('played')
    expect(c[6].className).toContain('marked')
    expect(c[6].querySelector('[data-testid="wheel-mark"].on')).not.toBeNull()
  })
})
