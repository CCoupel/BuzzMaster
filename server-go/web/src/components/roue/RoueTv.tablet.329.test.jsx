import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import RoueTv from './RoueTv'

// v13.1.1 — #329 (tablette recentrée, maquette B) et #330 (perspective TV + tablette ; RAFALE plate).
afterEach(cleanup)
const here = dirname(fileURLToPath(import.meta.url))
const wheel = (over = {}) => ({
  LAYOUT: 'strip', SPIN_PERIOD_MS: 2500, SPIN_UP_MS: 5000, SPIN_MAX_MS: 10000, FULL_SPEED: true, CURRENT: 2,
  SEGMENTS: [{ ID: 'a', VALUE: 100 }, { ID: 'b', VALUE: 200 }, { ID: 'c', VALUE: 300 }, { ID: 'd', VALUE: 400 }, { KIND: 'bankrupt', ID: 'e' }],
  ...over,
})
const gs = (over = {}) => ({
  phase: 'STARTED', question: { TYPE: 'ROUE', ROUE_PRESENTATION: 'Chanson' }, ROUE_SUBPHASE: 'SPINNING', ROUE_CURRENT_TEAM: 'Rouges',
  ROUE_TEAMS: ['Rouges', 'Bleus'], ROUE_TEAM_BANK: { Rouges: 1200, Bleus: 55 }, ROUE_BOARD: { ROWS: [], COLS: 14 }, ROUE_LETTERS: [], ROUE_WHEEL: wheel(), ...over,
})
const teams = { Rouges: { COLOR: [239, 68, 68] }, Bleus: { COLOR: [59, 130, 246] } }
const cat = { icon: '🎬', label: 'Expression' }
const order = (el, sels) => sels.map((s) => [...el.querySelectorAll('*')].indexOf(el.querySelector(s)))

describe('RoueTv tablette — disposition B (#329)', () => {
  it('ordre : indice, plateau, annonce, zone de la roue, cagnotte de mon équipe seule', () => {
    const { container } = render(<RoueTv gameState={gs()} teams={teams} catMeta={cat} isVPlayer teamName="Rouges" onStop={() => {}} />)
    const root = container.querySelector('[data-testid="roue-vp"]')
    const idx = order(root, ['.roue-vp-hint', '.roue-bonus-wrap', '.roue-vp-info', '.roue-vp-zone', '.roue-vp-mybank'])
    expect(idx.every((i) => i >= 0)).toBe(true)
    expect([...idx].sort((a, b) => a - b)).toEqual(idx)
  })
  it('plus de ligne équipe + cagnotte en haut ; cagnotte de mon équipe seule, sous la roue', () => {
    const { container } = render(<RoueTv gameState={gs()} teams={teams} catMeta={cat} isVPlayer teamName="Bleus" />)
    expect(container.querySelector('.roue-vp-top')).toBeNull()
    const bank = container.querySelector('.roue-vp-mybank')
    expect(bank.textContent).toMatch(/Bleus/)
    expect(bank.textContent).toMatch(/55/)
    expect(bank.textContent).not.toMatch(/1\s?200/)
    expect(container.querySelectorAll('.roue-vp-bank')).toHaveLength(1)
  })
  it('cagnotte inconnue : aucune ligne', () => {
    const { container } = render(<RoueTv gameState={gs({ ROUE_TEAM_BANK: {} })} teams={teams} isVPlayer teamName="Bleus" />)
    expect(container.querySelector('.roue-vp-mybank')).toBeNull()
  })
  it('la roue garde le même parent entre non tapable et tapable (calque seulement quand tapable)', () => {
    const onStop = vi.fn()
    const { container, rerender, getByRole, queryByRole } = render(<RoueTv gameState={gs({ ROUE_WHEEL: wheel({ FULL_SPEED: false }) })} teams={teams} isVPlayer teamName="Rouges" onStop={onStop} />)
    const el = container.querySelector('[data-testid="fortune-wheel"]')
    const parent = el.parentElement
    expect(queryByRole('button', { name: /Arrêter la roue/ })).toBeNull()
    rerender(<RoueTv gameState={gs()} teams={teams} isVPlayer teamName="Rouges" onStop={onStop} />)
    expect(container.querySelector('[data-testid="fortune-wheel"]')).toBe(el)
    expect(el.parentElement).toBe(parent)
    fireEvent.click(getByRole('button', { name: /Arrêter la roue/ }))
    expect(onStop).toHaveBeenCalledTimes(1)
  })
  it('CSS : hauteur de zone fixe, indice centré, aucun défilement', () => {
    const css = readFileSync(join(here, 'RoueTv.css'), 'utf8')
    expect(css).toMatch(/\.roue-vp-zone \{[^}]*flex: 0 0 auto; height: 22cqh/)
    expect(css).toMatch(/\.roue-vp-hint \{[^}]*justify-content: center/)
    expect(css).not.toMatch(/overflow(-x|-y)?\s*:\s*(auto|scroll)/)
  })
  it('CSS : cases du bandeau tablette carrées (hauteur = --cell-w), centrées, non étirées', () => {
    const css = readFileSync(join(here, 'RoueTv.css'), 'utf8')
    const r = (css.match(/\.roue-vp-zone \.wheel-track-persp > \.wheel-cell \{[^}]*\}/) || [''])[0]
    expect(r).toMatch(/height: min\(var\(--cell-w\), 100%\)/)
    expect(r).toMatch(/margin-block: auto/)
  })
  it('CSS : largeur des cases du bandeau proportionnelle à la largeur de la zone (cqw), comme la TV (vw)', () => {
    const css = readFileSync(join(here, 'RoueTv.css'), 'utf8')
    const rules = css.match(/\.roue-vp-zone \.wheel-strip \{[^}]*--cell-w[^}]*\}/g) || []
    expect(rules.length).toBeGreaterThanOrEqual(2) // paysage + portrait
    for (const r of rules) expect(r).toMatch(/cqw/)
  })
})

describe('RoueTv — perspective du bandeau (#330, P1 / P2)', () => {
  it('TV et tablette : bandeau en perspective (n cellules)', () => {
    const tv = render(<RoueTv gameState={gs()} teams={teams} />)
    expect(tv.container.querySelector('.wheel-persp')).not.toBeNull()
    expect(tv.container.querySelectorAll('.wheel-cell')).toHaveLength(5)
    cleanup()
    const vp = render(<RoueTv gameState={gs()} teams={teams} isVPlayer teamName="Rouges" />)
    expect(vp.container.querySelector('.roue-vp-zone .wheel-persp')).not.toBeNull()
  })
  it('arc : rendu inchangé (pas de perspective)', () => {
    const { container } = render(<RoueTv gameState={gs({ ROUE_WHEEL: wheel({ LAYOUT: 'arc' }) })} teams={teams} />)
    expect(container.querySelector('.wheel-persp')).toBeNull()
    expect(container.querySelector('.wheel-arc')).not.toBeNull()
  })
  it('RAFALE alphabétique : RafaleLetterWheel n\'active jamais la perspective', () => {
    expect(readFileSync(join(here, '..', 'RafaleLetterWheel.jsx'), 'utf8')).not.toMatch(/perspective/)
  })
})
