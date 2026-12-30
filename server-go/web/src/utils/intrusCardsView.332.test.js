// #332 (v14.0.0) — faces, clic réservé, bandeau, HUD et séries de l'adaptateur INTRUS → cards (contracts/intrus.md §4, §5.3, §5.7).
import { describe, it, expect } from 'vitest'
import { buildIntrusCards, canSelectIntrusCard, intrusBanner, intrusHud, intrusSeriesRows, intrusOrderedItems } from './intrusCardsView'
import { getMotionGridCols, getMotionCardCoord } from './motionGrid'

const ITEMS = [
  { ID: 'a', TEXT: 'Paris' }, { ID: 'b', TEXT: 'Lyon' }, { ID: 'c', TEXT: 'Rome' }, { ID: 'd', TEXT: 'Banane' }, { ID: 'e', TEXT: 'Pomme' },
]
const question = (over = {}) => ({ INTRUS_ITEMS: ITEMS, INTRUS_DISPLAY: 'VISIBLE', ...over })
const gs = (over = {}) => ({
  phase: 'STARTED', question: question(), INTRUS_SUBPHASE: 'GRID', INTRUS_ORDER: ['a', 'b', 'c', 'd', 'e'],
  INTRUS_CARD_STATES: {}, INTRUS_CARD_TEAMS: {}, INTRUS_LAST_RESULT: {},
  INTRUS_CURRENT_TEAM: 'Rouge', INTRUS_ELIMINATED_TEAMS: [], INTRUS_PARTICIPATING_TEAMS: ['Rouge', 'Bleu'],
  INTRUS_COUNTS: { GOOD_TOTAL: 3, WRONG_TOTAL: 2, GOOD_FOUND: 0, WRONG_FOUND: 0 }, INTRUS_TEAM_SERIES: {}, INTRUS_WINNERS: [],
  ...over,
})
const color = (t) => `col-${t}`
const build = (g, extra = {}) => buildIntrusCards({ question: g.question, gameState: g, getTeamColor: color, ...extra })
const byId = (cards) => Object.fromEntries(cards.map(c => [c.id, c]))

describe('intrusOrderedItems', () => {
  it('suit INTRUS_ORDER (mélangé au START), ordre de la question avant, ID inconnus ignorés, oubliés ajoutés', () => {
    expect(intrusOrderedItems(question(), gs({ INTRUS_ORDER: ['c', 'a', 'zz', 'b'] })).map(i => i.ID)).toEqual(['c', 'a', 'b', 'd', 'e'])
    expect(intrusOrderedItems(question(), gs({ INTRUS_ORDER: [] })).map(i => i.ID)).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})

describe('buildIntrusCards — faces', () => {
  it('toutes les propositions non jouées montrent leur texte (face text) en affichage VISIBLE', () => {
    const cards = build(gs())
    expect(cards.map(c => c.face)).toEqual(Array(5).fill('text'))
    expect(cards.map(c => c.title)).toEqual(['Paris', 'Lyon', 'Rome', 'Banane', 'Pomme'])
    expect(cards.every(c => c.flipped && c.state === 'UNPLAYED' && c.coord === '' && c.footer === '')).toBe(true)
  })

  it('une bonne désignée = face good (équipe, couleur), un intrus désigné = face wrong avec "INTRUS · équipe"', () => {
    const c = byId(build(gs({
      INTRUS_CARD_STATES: { a: 'GOOD', d: 'WRONG' }, INTRUS_CARD_TEAMS: { a: 'Rouge', d: 'Bleu' },
    })))
    expect(c.a.face).toBe('good')
    expect(c.a.footer).toBe('Rouge')
    expect(c.a.teamColor).toBe('col-Rouge')
    expect(c.d.face).toBe('wrong')
    expect(c.d.footer).toBe('INTRUS · Bleu')
    expect(c.d.teamColor).toBe('col-Bleu')
  })

  it('le montant du dernier verdict n\'est affiché que sur la card désignée, pendant le verdict conservé (held)', () => {
    const g = gs({ INTRUS_CARD_STATES: { a: 'GOOD', b: 'GOOD' }, INTRUS_CARD_TEAMS: { a: 'Rouge', b: 'Bleu' } })
    const hb = (held) => byId(buildIntrusCards({ question: g.question, gameState: g, getTeamColor: () => '#f00', held }))
    const c = hb({ SEQ: 1, ID: 'a', RESULT: 'GOOD', TEAM: 'Rouge', POINTS: 2 })
    expect(c.a.footer).toBe('Rouge +2')
    expect(c.b.footer).toBe('Bleu') // pas le dernier : pas de montant
    const g2 = gs({ INTRUS_CARD_STATES: { d: 'WRONG' }, INTRUS_CARD_TEAMS: { d: 'Rouge' } })
    const h2 = (held) => byId(buildIntrusCards({ question: g2.question, gameState: g2, getTeamColor: () => '#f00', held }))
    expect(h2({ SEQ: 2, ID: 'd', RESULT: 'WRONG', TEAM: 'Rouge', POINTS: -5 }).d.footer).toBe('INTRUS · Rouge −5')
    expect(h2({ SEQ: 2, ID: 'd', RESULT: 'WRONG', TEAM: 'Rouge', POINTS: 0 }).d.footer).toBe('INTRUS · Rouge')
    expect(h2(null).d.footer).toBe('INTRUS · Rouge') // verdict plus conservé : jamais de montant
  })
  it('RAZ : la card désignée, remise à UNPLAYED par le serveur, garde sa face de verdict tant que held (§5.7), restant sélectionnable', () => {
    const g = gs({ INTRUS_CARD_STATES: { a: 'UNPLAYED' }, INTRUS_CARD_TEAMS: {} })
    const c = byId(buildIntrusCards({ question: g.question, gameState: g, getTeamColor: () => '#f00', held: { SEQ: 3, ID: 'd', RESULT: 'WRONG', TEAM: 'Rouge', POINTS: -5, SERIES_LOST: true } }))
    expect(c.d.face).toBe('wrong')
    expect(c.d.state).toBe('UNPLAYED')
    expect(canSelectIntrusCard(c.d, { gameState: g, isAdminPreview: true })).toBe(true)
    expect(byId(buildIntrusCards({ question: g.question, gameState: g, getTeamColor: () => '#f00' })).d.face).not.toBe('wrong')
  })
  it('dévoilement de fin de manche : une card jouée sans équipe = missgood / misswrong', () => {
    const c = byId(build(gs({
      phase: 'REVEALED', INTRUS_CARD_STATES: { a: 'GOOD', b: 'GOOD', d: 'WRONG', e: 'WRONG' }, INTRUS_CARD_TEAMS: { a: 'Rouge', d: 'Bleu' },
    })))
    expect(c.a.face).toBe('good')
    expect(c.b.face).toBe('missgood')
    expect(c.b.footer).toBe('non trouvée')
    expect(c.b.teamColor).toBeNull()
    expect(c.d.face).toBe('wrong')
    expect(c.e.face).toBe('misswrong')
    expect(c.e.footer).toBe('intrus non trouvé')
  })

  it('propositions inconnues de CARD_STATES : UNPLAYED ; image conservée', () => {
    const g = gs({ question: question({ INTRUS_ITEMS: [{ ID: 'a', TEXT: 'x', IMAGE: '/question/q/a.png' }, ...ITEMS.slice(1)] }) })
    const [first] = build(g)
    expect(first.state).toBe('UNPLAYED')
    expect(first.image).toBe('/question/q/a.png')
  })
})

describe('buildIntrusCards — affichage HIDDEN', () => {
  const hiddenQ = question({ INTRUS_DISPLAY: 'HIDDEN' })

  it('mémorisation : textes visibles ; ensuite dos avec coordonnées, non retournées', () => {
    const mem = build(gs({ question: hiddenQ, INTRUS_SUBPHASE: 'MEMORIZE' }))
    expect(mem.every(c => c.face === 'text' && c.flipped)).toBe(true)
    const grid = build(gs({ question: hiddenQ }))
    expect(grid.every(c => c.face === 'back' && !c.flipped)).toBe(true)
    const cols = getMotionGridCols(5)
    expect(grid.map(c => c.coord)).toEqual([0, 1, 2, 3, 4].map(i => getMotionCardCoord(i, cols)))
    expect(new Set(grid.map(c => c.coord)).size).toBe(5)
  })

  it('une card désignée se retourne sur sa face de verdict ; en REVEALED tout est retourné', () => {
    const g = gs({ question: hiddenQ, INTRUS_CARD_STATES: { a: 'GOOD' }, INTRUS_CARD_TEAMS: { a: 'Rouge' } })
    const c = byId(build(g))
    expect(c.a.face).toBe('good')
    expect(c.a.flipped).toBe(true)
    expect(c.a.coord).toBe('')
    expect(c.b.face).toBe('back')
    expect(build({ ...g, phase: 'REVEALED' }).filter(x => x.face === 'back')).toHaveLength(0)
  })
})

describe('buildIntrusCards — la clé des intrus (admin / anim seulement)', () => {
  it('sans wrongIds (TV, tablettes) : aucune card n\'est marquée ; avec : seules les ID de la liste', () => {
    expect(build(gs()).some(c => c.isKey)).toBe(false)
    const keyed = build(gs(), { wrongIds: ['d', 'e'] })
    expect(keyed.filter(c => c.isKey).map(c => c.id)).toEqual(['d', 'e'])
    expect(build(gs(), { wrongIds: null }).some(c => c.isKey)).toBe(false)
  })

  it('la face d\'une card non jouée ne trahit jamais le verdict, même avec la clé', () => {
    expect(build(gs(), { wrongIds: ['d'] }).every(c => c.face === 'text')).toBe(true)
  })
})

describe('canSelectIntrusCard — clic réservé à l\'équipe qui a la main (§5.3)', () => {
  const card = { id: 'a', state: 'UNPLAYED' }
  it('tablette de l\'équipe qui a la main, en GRID, card non jouée : oui', () => {
    expect(canSelectIntrusCard(card, { gameState: gs(), playerTeam: 'Rouge' })).toBe(true)
  })
  it('tablette d\'une autre équipe, non liée, ou TV (sans équipe) : non', () => {
    expect(canSelectIntrusCard(card, { gameState: gs(), playerTeam: 'Bleu' })).toBe(false)
    expect(canSelectIntrusCard(card, { gameState: gs(), playerTeam: '' })).toBe(false)
    expect(canSelectIntrusCard(card, { gameState: gs() })).toBe(false)
  })
  it('équipe éliminée : non, même si elle a encore la main dans l\'état', () => {
    expect(canSelectIntrusCard(card, { gameState: gs({ INTRUS_ELIMINATED_TEAMS: ['Rouge'] }), playerTeam: 'Rouge' })).toBe(false)
  })
  it('card déjà jouée : non, pour tous (aperçu régie compris)', () => {
    const played = { id: 'a', state: 'GOOD' }
    expect(canSelectIntrusCard(played, { gameState: gs(), playerTeam: 'Rouge' })).toBe(false)
    expect(canSelectIntrusCard(played, { gameState: gs(), isAdminPreview: true })).toBe(false)
  })
  it('hors STARTED / GRID (mémorisation, pause, fin) : non, aperçu régie compris', () => {
    for (const over of [{ INTRUS_SUBPHASE: 'MEMORIZE' }, { phase: 'PAUSED' }, { phase: 'REVEALED' }, { phase: 'STOPPED' }, { phase: 'READY' }]) {
      expect(canSelectIntrusCard(card, { gameState: gs(over), playerTeam: 'Rouge' })).toBe(false)
      expect(canSelectIntrusCard(card, { gameState: gs(over), isAdminPreview: true })).toBe(false)
    }
  })
  it('l\'aperçu régie peut désigner à la place de l\'équipe en GRID', () => {
    expect(canSelectIntrusCard(card, { gameState: gs(), isAdminPreview: true })).toBe(true)
  })
  it('gameState absent : non', () => {
    expect(canSelectIntrusCard(card, {})).toBe(false)
    expect(canSelectIntrusCard(undefined, { gameState: gs(), isAdminPreview: true })).toBe(false)
  })
})

describe('intrusBanner', () => {
  it('mémorisation, verdict bonne / intrus (montant signé, série perdue), gagnante(s), rien en GRID', () => {
    expect(intrusBanner(gs({ INTRUS_SUBPHASE: 'MEMORIZE' }))).toBe('Mémorisez !')
    expect(intrusBanner(gs())).toBe('')
    expect(intrusBanner(null)).toBe('')
    expect(intrusBanner(gs(), { ID: 'a', RESULT: 'GOOD', TEAM: 'Rouge', POINTS: 2 }))
      .toBe('✓ Paris — Rouge +2')
    expect(intrusBanner(gs(), { ID: 'd', RESULT: 'WRONG', TEAM: 'Bleu', POINTS: -5 }))
      .toBe('✗ Banane — INTRUS · Bleu −5')
    expect(intrusBanner(gs(), { ID: 'd', RESULT: 'WRONG', TEAM: 'Bleu', POINTS: 0, SERIES_LOST: true }))
      .toBe('✗ Banane — INTRUS · Bleu · série perdue')
    expect(intrusBanner(gs({ phase: 'REVEALED', INTRUS_WINNERS: ['Rouge'] }))).toBe('Rouge gagne !')
    expect(intrusBanner(gs({ phase: 'REVEALED', INTRUS_WINNERS: ['Rouge', 'Bleu'] }))).toBe('Rouge et Bleu gagnent !')
    expect(intrusBanner(gs({ phase: 'REVEALED', INTRUS_WINNERS: ['A', 'B', 'C'] }))).toBe('A, B et C gagnent !')
    expect(intrusBanner(gs({ phase: 'REVEALED', INTRUS_WINNERS: [] }))).toBe('')
  })
})

describe('intrusHud / intrusSeriesRows', () => {
  it('équipe au tour, compteurs X/Y, temps seulement si chrono, série seulement avec RAZ', () => {
    const base = intrusHud(gs())
    expect(base.find(h => h.key === 'au tour de')).toMatchObject({ value: 'Rouge', turn: true })
    expect(base.find(h => h.key === 'bonnes').value).toBe('0/3')
    expect(base.find(h => h.key === 'intrus').value).toBe('0/2')
    expect(base.find(h => h.key === 'temps')).toBeUndefined()
    expect(base.find(h => h.key === 'série')).toBeUndefined()
    const timed = intrusHud(gs({ totalTime: 90, timer: 75 }))
    expect(timed.find(h => h.key === 'temps').value).toBe('1:15')
    const reset = intrusHud(gs({ INTRUS_TEAM_SERIES: { Rouge: { GOOD: 2, POINTS: 4, MAX: 4 } } }))
    expect(reset.find(h => h.key === 'série').value).toBe('2/3 · 4 pts')
    expect(intrusHud(gs({ phase: 'REVEALED' })).find(h => h.key === 'au tour de')).toBeUndefined()
  })

  it('séries : une ligne par équipe participante qui en a une, vide sans RAZ', () => {
    expect(intrusSeriesRows(gs())).toEqual([])
    expect(intrusSeriesRows(gs({ INTRUS_TEAM_SERIES: { Rouge: { GOOD: 1, POINTS: 2, MAX: 5 }, Hors: { GOOD: 9 } } })))
      .toEqual([{ team: 'Rouge', good: 1, points: 2, max: 5 }])
  })
})
