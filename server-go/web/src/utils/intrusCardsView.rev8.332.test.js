// #332 rév. 8 — affichage minimal du verdict (§5.7) : la card désignée garde sa face de verdict (held) même quand la
// RAZ l'a remise à UNPLAYED, bandeau seulement pendant le délai, aucun verdict inventé.
import { describe, it, expect } from 'vitest'
import { buildIntrusCards, intrusBanner, canSelectIntrusCard } from './intrusCardsView'

const ITEMS = [{ ID: 'a', TEXT: 'Paris' }, { ID: 'b', TEXT: 'Lyon' }, { ID: 'c', TEXT: 'Banane' }, { ID: 'd', TEXT: 'Rome' }]
const gs = (over = {}) => ({
  phase: 'STARTED', question: { INTRUS_ITEMS: ITEMS, INTRUS_DISPLAY: 'VISIBLE' }, INTRUS_SUBPHASE: 'GRID',
  INTRUS_ORDER: ['a', 'b', 'c', 'd'], INTRUS_CARD_STATES: {}, INTRUS_CARD_TEAMS: {}, INTRUS_CURRENT_TEAM: 'Bleu',
  INTRUS_ELIMINATED_TEAMS: [], INTRUS_LAST_RESULT: { SEQ: 3, ID: 'c', TEAM: 'Rouge', RESULT: 'WRONG', POINTS: 0, SERIES_LOST: true },
  ...over,
})
const held = { SEQ: 3, ID: 'c', TEAM: 'Rouge', RESULT: 'WRONG', POINTS: 0, SERIES_LOST: true }
const build = (g, h) => buildIntrusCards({ question: g.question, gameState: g, getTeamColor: t => `col-${t}`, held: h })
const byId = (cards) => Object.fromEntries(cards.map(c => [c.id, c]))

describe('verdict conservé (held) — RAZ qui remet la grille à zéro', () => {
  it('sans held : la card remise à UNPLAYED est un texte ordinaire', () => {
    const c = byId(build(gs()))
    expect(c.c.face).toBe('text')
    expect(c.c.footer).toBe('')
  })
  it('avec held : la card désignée garde sa face de verdict et la couleur de l\'équipe qui a désigné', () => {
    const c = byId(build(gs(), held))
    expect(c.c.face).toBe('wrong')
    expect(c.c.teamLabel).toBe('Rouge')
    expect(c.c.teamColor).toBe('col-Rouge')
    expect(c.c.footer).toContain('INTRUS · Rouge')
    // ... mais reste « jouable » pour la nouvelle équipe : la grille est rouverte
    expect(c.c.state).toBe('UNPLAYED')
    expect(canSelectIntrusCard(c.c, { gameState: gs(), playerTeam: 'Bleu' })).toBe(true)
    // les autres cards ne sont pas touchées
    expect(c.a.face).toBe('text')
  })
  it('held bonne réponse avec points : montant signé au pied', () => {
    const h = { SEQ: 4, ID: 'a', TEAM: 'Rouge', RESULT: 'GOOD', POINTS: 2, SERIES_LOST: false }
    expect(byId(build(gs({ INTRUS_LAST_RESULT: h }), h)).a.footer).toBe('Rouge +2')
    const neg = { SEQ: 5, ID: 'c', TEAM: 'Rouge', RESULT: 'WRONG', POINTS: -3, SERIES_LOST: false }
    expect(byId(build(gs({ INTRUS_LAST_RESULT: neg }), neg)).c.footer).toBe('INTRUS · Rouge −3')
  })
  it('en face cachée la card tenue se retourne, les autres restent de dos', () => {
    const g = gs({ question: { INTRUS_ITEMS: ITEMS, INTRUS_DISPLAY: 'HIDDEN' } })
    const c = byId(build(g, held))
    expect(c.c.face).toBe('wrong')
    expect(c.c.flipped).toBe(true)
    expect(c.a.face).toBe('back')
    expect(c.a.coord).not.toBe('')
  })
  it('held sans verdict (RESULT vide, SEQ 0) : aucune face de verdict', () => {
    const none = { SEQ: 0, ID: '', TEAM: '', RESULT: '', POINTS: 0 }
    expect(build(gs({ INTRUS_LAST_RESULT: none }), none).every(c => c.face === 'text')).toBe(true)
  })
})

describe('bandeau du verdict (held)', () => {
  it('rien sans held ; verdict pendant le délai ; série perdue indiquée', () => {
    expect(intrusBanner(gs())).toBe('')
    expect(intrusBanner(gs(), held)).toBe('✗ Banane — INTRUS · Rouge · série perdue')
    expect(intrusBanner(gs(), { SEQ: 4, ID: 'a', TEAM: 'Bleu', RESULT: 'GOOD', POINTS: 2 })).toBe('✓ Paris — Bleu +2')
  })
  it('« Mémorisez ! » et la gagnante priment sur le verdict tenu', () => {
    expect(intrusBanner(gs({ INTRUS_SUBPHASE: 'MEMORIZE' }), held)).toBe('Mémorisez !')
    expect(intrusBanner(gs({ phase: 'REVEALED', INTRUS_WINNERS: ['Rouge'] }), held)).toBe('Rouge gagne !')
  })
})

describe('plus de sous-phase REVEAL (rév. 8)', () => {
  it('le clic reste possible dès que la grille est en GRID, sans attendre de « Continuer »', () => {
    const card = { id: 'a', state: 'UNPLAYED' }
    expect(canSelectIntrusCard(card, { gameState: gs({ INTRUS_SUBPHASE: 'GRID' }), playerTeam: 'Bleu' })).toBe(true)
    expect(canSelectIntrusCard(card, { gameState: gs({ INTRUS_SUBPHASE: 'REVEAL' }), playerTeam: 'Bleu' })).toBe(false)
  })
})
