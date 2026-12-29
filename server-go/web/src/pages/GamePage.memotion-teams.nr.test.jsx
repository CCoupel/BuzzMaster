import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import GamePage from './GamePage'

// ---------------------------------------------------------------------------
// LOT-1 (#333, v14.0.0) — NON-RÉGRESSION du sélecteur d'équipes MEMOTION de la
// régie (/admin, GamePage) AVANT son extraction en `ParticipatingTeamsSelector`.
// Les blocs MEMORY / RAFALE ne sont pas extraits : ils servent de témoins
// (aucun changement de leur rendu). Complète GamePage.test.jsx (immuable).
// ---------------------------------------------------------------------------

vi.mock('../hooks/GameContext', () => ({ useGame: vi.fn(), GameProvider: ({ children }) => children }))
vi.mock('../components/Timer', () => ({ default: () => <div data-testid="timer" /> }))
vi.mock('../components/QuestionPreview', () => ({ default: () => <div /> }))
vi.mock('../components/TeamCard', () => ({ default: ({ name }) => <div data-testid={`team-card-${name}`} />, OtaAllModal: () => null }))
vi.mock('../components/QuestionCard', () => ({
  default: ({ question, onClick }) => <div data-testid={`question-card-${question.ID}`} onClick={() => onClick && onClick(question)} />,
  CATEGORIES: {},
}))
vi.mock('../components/Card', () => ({ default: ({ children, className, padding, variant, ...rest }) => <div className={className} {...rest}>{children}</div> }))
vi.mock('../components/Button', () => ({ default: ({ children, onClick, disabled, variant, size, ...rest }) => <button onClick={onClick} disabled={disabled} {...rest}>{children}</button> }))
vi.mock('./GamePage.css', () => ({}))

import { useGame } from '../hooks/GameContext'

const bumpersFor = (names) => Object.fromEntries(names.map((n, i) => [`MAC-${i}`, { TEAM: n, NAME: `P${i}`, SCORE: 0 }]))

const mk = ({ phase = 'PREPARE', question, participating = [], teams, bumpers, extra = {} }) => ({
  gameState: {
    phase, question, remote: 'GAME', timer: 0, totalTime: 30,
    MEMORY_PARTICIPATING_TEAMS: [], MEMOTION_PARTICIPATING_TEAMS: participating, ...extra,
  },
  teams,
  bumpers: bumpers ?? bumpersFor(Object.keys(teams)),
  questions: { [question.ID]: { ...question, ORDER: 1 } },
  startGame: vi.fn(), stopGame: vi.fn(), pauseGame: vi.fn(), continueGame: vi.fn(), revealAnswer: vi.fn(),
  selectQuestion: vi.fn(), setRemoteDisplay: vi.fn(), setBumperPoints: vi.fn(), setTeamPoints: vi.fn(),
  forceReady: vi.fn(), simulateButton: vi.fn(), simulatePong: vi.fn(), sendMessage: vi.fn(),
})

const TEAMS3 = {
  Rouge: { NAME: 'Rouge', READY: true, COLOR: [255, 0, 0] },
  Bleu: { NAME: 'Bleu', READY: true, COLOR: [0, 0, 255] },
  Vert: { NAME: 'Vert', READY: false, COLOR: [0, 255, 0] },
}
const MOTION = (mode) => ({ ID: '1', TYPE: 'MEMOTION', ...(mode ? { MOTION_MODE: mode } : {}) })

const setup = (o) => {
  const game = mk(o)
  useGame.mockReturnValue(game)
  const r = render(<GamePage />)
  const sel = r.container.querySelector('.memory-team-selector')
  return { game, sel, ...r }
}
const chip = (sel, kind, name) =>
  Array.from(sel.querySelectorAll(`.memory-team-chip.${kind}`)).find(e => e.querySelector('.chip-name').textContent === name)
const names = (sel, kind) => Array.from(sel.querySelectorAll(`.memory-team-chip.${kind} .chip-name`)).map(e => e.textContent)

beforeEach(() => vi.clearAllMocks())

describe('NR GamePage — sélecteur d\'équipes MEMOTION : libellés et conteneur', () => {
  it.each([
    [undefined, 'solo-mode', '🃏 MEMOTION · Mode SOLO'],
    ['SOLO', 'solo-mode', '🃏 MEMOTION · Mode SOLO'],
    ['CHACUN_SON_TOUR', 'multi-mode', '🃏 MEMOTION · Chacun son tour'],
    ['TANT_QUE_JE_GAGNE', 'multi-mode', '🃏 MEMOTION · Tant que je gagne'],
  ])('MOTION_MODE=%s → classe %s, libellé « %s »', (mode, cls, label) => {
    const { sel } = setup({ question: MOTION(mode), teams: TEAMS3 })
    expect(sel.className).toBe(`memory-team-selector ${cls}`)
    expect(sel.querySelector('.memory-selector-label').textContent).toBe(label)
  })

  it('structure : libellé, motifs d\'attente, rangée de puces (dans cet ordre)', () => {
    const { sel } = setup({ question: MOTION('CHACUN_SON_TOUR'), teams: TEAMS3 })
    const kids = Array.from(sel.children).map(e => e.className.split(' ')[0])
    expect(kids[0]).toBe('memory-selector-label')
    expect(kids[kids.length - 1]).toBe('memory-chips-row')
    expect(sel.querySelector('.wait-reason-list')).not.toBeNull()
  })

  it.each(['PREPARE', 'READY'])('affiché en phase %s', (phase) => {
    expect(setup({ phase, question: MOTION(), teams: TEAMS3 }).sel).not.toBeNull()
  })

  it.each(['STARTED', 'STOPPED', 'PAUSED', 'REVEALED'])('absent en phase %s', (phase) => {
    expect(setup({ phase, question: MOTION(), teams: TEAMS3 }).sel).toBeNull()
  })

  it('ne se confond pas avec MEMORY (libellé de mode seul) ni RAFALE (« 🌀 Rafale Speedy · … »)', () => {
    const mem = setup({ question: { ID: '1', TYPE: 'MEMORY' }, teams: TEAMS3 })
    expect(mem.sel.querySelector('.memory-selector-label').textContent).toBe('Mode SOLO')
    mem.unmount()
    const raf = setup({ question: { ID: '1', TYPE: 'RAFALE', RAFALE_MODE: 'CHACUN_SON_TOUR' }, teams: TEAMS3 })
    expect(raf.sel.querySelector('.memory-selector-label').textContent).toBe('🌀 Rafale Speedy · Chacun son tour')
  })
})

describe('NR GamePage — sélecteur MEMOTION : puces', () => {
  it('seules les équipes ayant un buzzer sont listées', () => {
    const { sel } = setup({ question: MOTION(), teams: TEAMS3, bumpers: bumpersFor(['Rouge', 'Bleu']) })
    expect([...names(sel, 'available'), ...names(sel, 'selected')].sort()).toEqual(['Bleu', 'Rouge'])
  })

  it('SOLO : la puce sélectionnée a .solo-active, ni rang ni ×, pas de titre, pas de clic ; séparateur « | » entre sélection et disponibles', () => {
    const { sel, game } = setup({ question: MOTION(), teams: TEAMS3, participating: ['Rouge'] })
    const c = chip(sel, 'selected', 'Rouge')
    expect(c.className).toBe('memory-team-chip selected solo-active')
    expect(c.querySelector('.chip-order')).toBeNull()
    expect(c.querySelector('.chip-action')).toBeNull()
    expect(c.hasAttribute('title')).toBe(false)
    expect(c.style.getPropertyValue('--team-color')).toMatch(/255,\s*0,\s*0/)
    fireEvent.click(c)
    expect(game.sendMessage).not.toHaveBeenCalled()
    expect(sel.querySelector('.memory-chips-divider').textContent).toBe('|')
  })

  it('multi : puces sélectionnées numérotées (1, 2…), « × », titre « Cliquer pour retirer », ordre de sélection conservé', () => {
    const { sel } = setup({ question: MOTION('CHACUN_SON_TOUR'), teams: TEAMS3, participating: ['Bleu', 'Rouge'] })
    expect(names(sel, 'selected')).toEqual(['Rouge', 'Bleu']) // ordre d'affichage = ordre de la liste d'équipes (non l'ordre de sélection)
    const orders = Array.from(sel.querySelectorAll('.memory-team-chip.selected')).map(e => e.querySelector('.chip-order').textContent)
    expect(orders).toEqual(['1', '2'])
    const c = chip(sel, 'selected', 'Bleu')
    expect(c.className).toBe('memory-team-chip selected')
    expect(c.querySelector('.chip-action').textContent).toBe('×')
    expect(c.getAttribute('title')).toBe('Cliquer pour retirer')
  })

  it('pas de séparateur sans sélection ou sans équipe disponible', () => {
    expect(setup({ question: MOTION(), teams: TEAMS3 }).sel.querySelector('.memory-chips-divider')).toBeNull()
    const all = setup({ question: MOTION('CHACUN_SON_TOUR'), teams: { Rouge: TEAMS3.Rouge }, participating: ['Rouge'] })
    expect(all.sel.querySelector('.memory-chips-divider')).toBeNull()
  })

  it('disponible prête : « + », titre « Cliquer pour ajouter », pas .not-ready ; non prête : .not-ready, sans « + », titre dédié', () => {
    const { sel } = setup({ question: MOTION(), teams: TEAMS3 })
    const ok = chip(sel, 'available', 'Rouge')
    expect(ok.className).toBe('memory-team-chip available')
    expect(ok.querySelector('.chip-action').textContent).toBe('+')
    expect(ok.getAttribute('title')).toBe('Cliquer pour ajouter')
    const ko = chip(sel, 'available', 'Vert')
    expect(ko.className).toBe('memory-team-chip available not-ready')
    expect(ko.querySelector('.chip-action')).toBeNull()
    expect(ko.getAttribute('title')).toBe('Buzzer(s) non prêt(s)')
  })

  it('READY="TRUE" (chaîne) est aussi « prêt »', () => {
    const { sel } = setup({ question: MOTION(), teams: { Rouge: { NAME: 'Rouge', READY: 'TRUE', COLOR: [255, 0, 0] } } })
    expect(chip(sel, 'available', 'Rouge').className).not.toMatch(/not-ready/)
  })
})

describe('NR GamePage — sélecteur MEMOTION : messages MEMOTION_SET_TEAMS', () => {
  it('SOLO, aucune sélection : clic sur une disponible → [équipe]', () => {
    const { sel, game } = setup({ question: MOTION(), teams: TEAMS3 })
    fireEvent.click(chip(sel, 'available', 'Bleu'))
    expect(game.sendMessage).toHaveBeenCalledTimes(1)
    expect(game.sendMessage).toHaveBeenCalledWith('MEMOTION_SET_TEAMS', { TEAMS: ['Bleu'] })
  })

  it('SOLO, une équipe déjà sélectionnée : clic sur une autre disponible la REMPLACE (sélection unique)', () => {
    const { sel, game } = setup({ question: MOTION('SOLO'), teams: TEAMS3, participating: ['Rouge'] })
    fireEvent.click(chip(sel, 'available', 'Bleu'))
    expect(game.sendMessage).toHaveBeenCalledWith('MEMOTION_SET_TEAMS', { TEAMS: ['Bleu'] })
  })

  it('multi : clic sur une disponible AJOUTE en fin de liste', () => {
    const { sel, game } = setup({ question: MOTION('TANT_QUE_JE_GAGNE'), teams: TEAMS3, participating: ['Bleu'] })
    fireEvent.click(chip(sel, 'available', 'Rouge'))
    expect(game.sendMessage).toHaveBeenCalledWith('MEMOTION_SET_TEAMS', { TEAMS: ['Bleu', 'Rouge'] })
  })

  it('multi : clic sur une sélectionnée la RETIRE', () => {
    const { sel, game } = setup({ question: MOTION('CHACUN_SON_TOUR'), teams: TEAMS3, participating: ['Rouge', 'Bleu'] })
    fireEvent.click(chip(sel, 'selected', 'Rouge'))
    expect(game.sendMessage).toHaveBeenCalledWith('MEMOTION_SET_TEAMS', { TEAMS: ['Bleu'] })
  })

  it('équipe non prête : aucun message', () => {
    const { sel, game } = setup({ question: MOTION(), teams: TEAMS3 })
    fireEvent.click(chip(sel, 'available', 'Vert'))
    expect(game.sendMessage).not.toHaveBeenCalled()
  })

  it('n\'émet jamais MEMORY_SET_TEAMS / RAFALE_SET_TEAMS', () => {
    const { sel, game } = setup({ question: MOTION('CHACUN_SON_TOUR'), teams: TEAMS3 })
    fireEvent.click(chip(sel, 'available', 'Rouge'))
    expect(game.sendMessage.mock.calls.map(c => c[0])).toEqual(['MEMOTION_SET_TEAMS'])
  })
})

describe('NR GamePage — sélecteur MEMOTION : motifs d\'attente (une ligne chacun)', () => {
  const lines = (sel) => Array.from(sel.querySelectorAll('.wait-reason-list li')).map(li => li.textContent)

  it('SOLO sans sélection → « sélectionnez une équipe »', () => {
    const ready = { Rouge: TEAMS3.Rouge, Bleu: TEAMS3.Bleu }
    expect(lines(setup({ question: MOTION(), teams: ready }).sel)).toEqual(['sélectionnez une équipe'])
  })

  it('multi avec une seule équipe → « sélectionnez au moins deux équipes »', () => {
    const ready = { Rouge: TEAMS3.Rouge, Bleu: TEAMS3.Bleu }
    expect(lines(setup({ question: MOTION('CHACUN_SON_TOUR'), teams: ready, participating: ['Rouge'] }).sel))
      .toEqual(['sélectionnez au moins deux équipes'])
  })

  it('motifs cumulés, un par ligne : buzzers en attente (équipe non prête) PUIS motif de sélection', () => {
    expect(lines(setup({ question: MOTION(), teams: TEAMS3 }).sel))
      .toEqual(['Buzzers en attente : 2/3', 'sélectionnez une équipe'])
  })

  it('SOLO avec une équipe prête sélectionnée : aucun motif de sélection', () => {
    const l = lines(setup({ question: MOTION(), teams: { Rouge: TEAMS3.Rouge }, participating: ['Rouge'] }).sel)
    expect(l).not.toContain('sélectionnez une équipe')
  })
})
