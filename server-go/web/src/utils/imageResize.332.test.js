// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { fitWithin, resizeImage, IMAGE_MAX_BYTES, IMAGE_MAX_SIDE } from './imageResize'

// #332 — redimensionnement côté éditeur (contrat intrus.md §3.3 : 1280 px au plus grand côté, 2 Mo).
describe('fitWithin', () => {
  it('constantes du contrat', () => {
    expect(IMAGE_MAX_SIDE).toBe(1280)
    expect(IMAGE_MAX_BYTES).toBe(2 * 1024 * 1024)
  })
  it('image déjà petite : inchangée, non réduite', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600, scaled: false })
    expect(fitWithin(1280, 1280)).toEqual({ width: 1280, height: 1280, scaled: false })
  })
  it('plus grand côté ramené à 1280, ratio conservé (paysage et portrait)', () => {
    expect(fitWithin(2560, 1440)).toEqual({ width: 1280, height: 720, scaled: true })
    expect(fitWithin(1000, 4000)).toEqual({ width: 320, height: 1280, scaled: true })
  })
  it('jamais de dimension nulle', () => {
    expect(fitWithin(100000, 10).height).toBeGreaterThanOrEqual(1)
  })
})

describe('resizeImage', () => {
  it('SVG, GIF et fichier absent : renvoyés tels quels', async () => {
    const svg = { type: 'image/svg+xml', size: 10 }
    const gif = { type: 'image/gif', size: 10 }
    expect(await resizeImage(svg)).toBe(svg)
    expect(await resizeImage(gif)).toBe(gif)
    expect(await resizeImage(null)).toBe(null)
  })
  it('échec de décodage : le fichier d\'origine est renvoyé (jamais d\'exception)', async () => {
    const png = { type: 'image/png', size: 10, name: 'a.png' }
    expect(await resizeImage(png)).toBe(png)
  })
})
