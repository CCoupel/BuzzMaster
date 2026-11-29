import { describe, it, expect } from 'vitest'
import { stripPerspective, signedDistance, PERSPECTIVE_ALPHA_DEG, PERSPECTIVE_K, PERSPECTIVE_B } from './geometry'

// #330 (v13.1.1) — bandeau en perspective (contracts/wheel-component.md §10).
const A = (PERSPECTIVE_ALPHA_DEG * Math.PI) / 180

describe('stripPerspective', () => {
  it('constantes de la maquette validée : 14°, k 0,28, b 0,51', () => {
    expect([PERSPECTIVE_ALPHA_DEG, PERSPECTIVE_K, PERSPECTIVE_B]).toEqual([14, 0.28, 0.51])
  })
  it('case centrale : x 0, pleine largeur, luminosité 1, agrandie de 6 %', () => {
    const g = stripPerspective(0, 100)
    expect(g.visible).toBe(true)
    expect(g.x).toBe(0)
    expect(g.scaleX).toBe(1)
    expect(g.scaleY).toBeCloseTo(1.06, 6)
    expect(g.brightness).toBe(1)
  })
  it('θ = d × 14° : x = (W/α)·sin θ, scaleX = cos θ, luminosité = 1 − b·|sin θ|', () => {
    const g = stripPerspective(3, 200)
    expect(g.x).toBeCloseTo((200 / A) * Math.sin(3 * A), 6)
    expect(g.scaleX).toBeCloseTo(Math.cos(3 * A), 6)
    expect(g.scaleY).toBeCloseTo(1 - 0.28 * (1 - Math.cos(3 * A)), 6)
    expect(g.brightness).toBeCloseTo(1 - 0.51 * Math.sin(3 * A), 6)
  })
  it('symétrie gauche / droite', () => {
    for (const d of [0.5, 1, 2.3, 4, 5.9]) {
      const l = stripPerspective(-d, 80)
      const r = stripPerspective(d, 80)
      expect(l.x).toBeCloseTo(-r.x, 9)
      expect(l.scaleX).toBeCloseTo(r.scaleX, 9)
      expect(l.scaleY).toBeCloseTo(r.scaleY, 9)
      expect(l.brightness).toBeCloseTo(r.brightness, 9)
      expect(l.z).toBe(r.z)
    }
  })
  it('cellule cachée à ±0,98 × 90° (≈ 6,3 cases) et visible juste avant', () => {
    const limit = (0.98 * 90) / 14
    expect(stripPerspective(limit - 0.01).visible).toBe(true)
    expect(stripPerspective(limit + 0.01).visible).toBe(false)
    expect(stripPerspective(-(limit + 0.01)).visible).toBe(false)
    expect(stripPerspective(NaN).visible).toBe(false)
  })
  it('z-index décroissant avec l\'éloignement, luminosité et largeur monotones', () => {
    let prev = stripPerspective(0)
    for (let d = 0.5; d < 6.2; d += 0.5) {
      const g = stripPerspective(d)
      expect(g.z).toBeLessThanOrEqual(prev.z)
      expect(g.brightness).toBeLessThan(prev.brightness)
      expect(g.scaleX).toBeLessThan(prev.scaleX)
      prev = g
    }
  })
})

describe('signedDistance', () => {
  it('dans ]-n/2, n/2], modulo n, sûr après 1 000 mouvements', () => {
    const n = 24
    expect(signedDistance(3, 3, n)).toBe(0)
    expect(signedDistance(5, 3, n)).toBe(2)
    expect(signedDistance(1, 3, n)).toBe(-2)
    expect(signedDistance(0, 23, n)).toBe(1)
    for (let k = 0; k < 1000; k++) {
      const pos = Math.random() * 1e6 - 5e5
      const d = signedDistance(Math.floor(Math.random() * n), pos, n)
      expect(d).toBeGreaterThan(-n / 2 - 1e-9)
      expect(d).toBeLessThanOrEqual(n / 2 + 1e-9)
    }
  })
})
