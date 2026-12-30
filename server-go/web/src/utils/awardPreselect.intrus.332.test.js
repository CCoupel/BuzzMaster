import { describe, it, expect } from 'vitest'
import { preselectAwardKeys } from './awardPreselect'
import { resolveAwardLevel, defaultTeamAward } from './pointsAward'

// #332 (rév. 8) — crédit de fin de manche INTRUS : gagnante(s) = INTRUS_WINNERS, montant = INTRUS_ROUND_POINTS[équipe].
const call = (gs = {}, over = {}) => {
  const gameState = { INTRUS_WINNERS: ['Rouge'], INTRUS_ROUND_POINTS: { Rouge: 7, Bleu: 3 }, ...gs }
  return preselectAwardKeys({
    question: { TYPE: 'INTRUS' }, bumpers: {}, awardLevel: 'TEAM', awarded: [], amountOf: (k) => gameState.INTRUS_ROUND_POINTS[k] ?? 0,
    gameState, ...over,
  })
}

describe('preselectAwardKeys — INTRUS', () => {
  it('la gagnante proposée est cochée', () => expect(call()).toEqual(['Rouge']))
  it('ex æquo : les deux équipes sont cochées', () => {
    expect(call({ INTRUS_WINNERS: ['Rouge', 'Bleu'], INTRUS_ROUND_POINTS: { Rouge: 5, Bleu: 5 } })).toEqual(['Rouge', 'Bleu'])
  })
  it.each([0, -2])('compteur de manche %s : rien n\'est coché', (n) => {
    expect(call({ INTRUS_ROUND_POINTS: { Rouge: n } })).toEqual([])
  })
  it('aucune gagnante : rien', () => expect(call({ INTRUS_WINNERS: [] })).toEqual([]))
  it('jamais une équipe déjà créditée', () => expect(call({}, { awarded: ['Rouge'] })).toEqual([]))
  it('niveau JOUEUR : aucune clé valide', () => expect(call({}, { awardLevel: 'PLAYER' })).toEqual([]))
})

describe('INTRUS — niveau et montant', () => {
  it('resolveAwardLevel : toujours TEAM', () => {
    expect(resolveAwardLevel({ TYPE: 'INTRUS', POINTS_TARGET: 'PLAYER' })).toBe('TEAM')
  })
  it('defaultTeamAward : montant pré-rempli = compteur de manche de l\'équipe', () => {
    const p = { question: { TYPE: 'INTRUS' }, basePoints: 1, teamBumpers: [], intrusRoundPoints: { Rouge: 7, Bleu: 3 } }
    expect(defaultTeamAward({ ...p, teamName: 'Rouge' })).toBe(7)
    expect(defaultTeamAward({ ...p, teamName: 'Bleu' })).toBe(3)
  })
})
