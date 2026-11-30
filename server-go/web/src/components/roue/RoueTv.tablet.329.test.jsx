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
  it('ordre : catégorie (zone 1), carte de la présentation (zone 2), plateau, annonce, zone de la roue, cagnotte de mon équipe seule', () => {
    const { container } = render(<RoueTv gameState={gs()} teams={teams} catMeta={cat} isVPlayer teamName="Rouges" onStop={() => {}} />)
    const root = container.querySelector('[data-testid="roue-vp"]')
    const idx = order(root, ['.roue-vp-z1', '.roue-vp-z2 .roue-vp-pres', '.roue-bonus-wrap', '.roue-vp-info', '.roue-vp-zone', '.roue-vp-mybank'])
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
  it('CSS (M2 A) : zones SPEEDY, présentation en clamp(1.2rem, 3.5vh, 3rem), plateau sans plafond 40cqh, aucune marge fixe de 3.2rem', () => {
    const css = readFileSync(join(here, 'RoueTv.css'), 'utf8')
    expect(css).toMatch(/\.roue-vp-z1 \{ height: 10vh;/)
    expect(css).toMatch(/\.roue-vp-z2 \{ min-height: 10vh;[^}]*width: 90%/) // grandit avec la carte (2 lignes) : jamais de débordement
    expect(css).toMatch(/\.roue-vp-z4 \{ height: 25vh;[^}]*width: 95%/)
    expect(css).toMatch(/\.roue-vp-pres \{[^}]*font-size: clamp\(1\.2rem, 3\.5vh, 3rem\)/)
    expect(css).toMatch(/\.roue-vp-pres-card \{[^}]*padding: 1\.5vh 3vw/)
    expect(css).not.toMatch(/3\.2rem/)
    expect(css).not.toMatch(/overflow(-x|-y)?\s*:\s*(auto|scroll)/)
    const board = readFileSync(join(here, 'RoueGameBoard.css'), 'utf8')
    expect(board).not.toMatch(/40cqh/)
    expect(board).toMatch(/\.rgb-tablet \{ --rgb-cs: min\(calc\(\(100cqw - 28px\) \/ 14 - 3px\), calc\(\(100cqh - 9px\) \/ 4\)\)/)
  })
  it('CSS : aucune taille de texte fixe en rem sur la tablette (clamp / vh / vw seulement)', () => {
    const css = readFileSync(join(here, 'RoueTv.css'), 'utf8')
    const rules = (css.match(/[^{}]*\.roue-vp[^{}]*\{[^}]*\}/g) || [])
    expect(rules.length).toBeGreaterThan(10)
    for (const r of rules) {
      for (const m of r.matchAll(/font-size:\s*([^;}]+)/g)) {
        expect(m[1].trim(), r).not.toMatch(/^[\d.]+rem$/)
      }
    }
  })
  it('catégorie : en zone 1 (paysage), répétée dans la carte (portrait) ; sans présentation, zone 2 vide', () => {
    const a = render(<RoueTv gameState={gs()} teams={teams} catMeta={cat} isVPlayer teamName="Rouges" />)
    expect(a.container.querySelector('.roue-vp-z1.has-pres')).not.toBeNull()
    expect(a.container.querySelector('.roue-vp-pres-card .roue-vp-cat-card').textContent).toMatch(/Expression/)
    cleanup()
    const b = render(<RoueTv gameState={gs({ question: { TYPE: 'ROUE' } })} teams={teams} catMeta={cat} isVPlayer teamName="Rouges" />)
    expect(b.container.querySelector('.roue-vp-z1.has-pres')).toBeNull()
    expect(b.container.querySelector('.roue-vp-z1 .roue-vp-cat').textContent).toMatch(/Expression/)
    expect(b.container.querySelector('.roue-vp-pres-card')).toBeNull()
  })
  it('CSS : bandeau tablette = chaîne TV (cadre 0,731 × case, ruban 84 %, cellules top/bottom 0) en unités de la zone (cqw)', () => {
    const css = readFileSync(join(here, 'RoueTv.css'), 'utf8')
    expect(css).toMatch(/\.roue-vp-zone \{ --vp-cw: 10cqw; \}/)
    expect(css).toMatch(/\.roue-vp-zone \.wheel-strip \{ --cell-w: var\(--vp-cw\); \}/)
    expect(css).toMatch(/orientation: portrait\) \{[^@]*--vp-cw: 18cqw/)
    expect(css).not.toMatch(/margin-block: auto/) // plus de règle de hauteur propre à la tablette
    expect(css).not.toMatch(/\.roue-vp-zone \.wheel-strip \{ --cell-w: clamp/)
    const wheel = readFileSync(join(here, '..', 'wheel', 'Wheel.css'), 'utf8')
    expect(wheel).toMatch(/\.wheel-track \{[^}]*top: 8%;[^}]*bottom: 8%/) // ruban 84 % du cadre, commun TV / tablette
    expect(wheel).toMatch(/\.wheel-track-persp > \.wheel-cell \{[^}]*top: 0;[^}]*bottom: 0/)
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
