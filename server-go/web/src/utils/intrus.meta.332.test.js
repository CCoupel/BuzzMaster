// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { QUESTION_TYPES, QUESTION_TYPE_META, GENERABLE_TYPES } from './questionTypeMeta'
import { participantsConform, prepareWaitReasons } from './prepareWaitReason'
import { CUE_LABELS } from './soundCues'

// #332 — INTRUS : méta du type (intrus.md §3, D1), règle des équipes (§5.1), libellé du bruitage `perdu` (§9).
describe('questionTypeMeta — INTRUS', () => {
  it('entrée unique : 🕵️, « Intrus », #0f766e, non imbriquable', () => {
    const e = QUESTION_TYPES.filter(t => t.key === 'INTRUS')
    expect(e).toHaveLength(1)
    expect(e[0]).toMatchObject({ label: 'Intrus', icon: '🕵️', color: '#0f766e', nestable: false })
    expect(QUESTION_TYPE_META.INTRUS.nestable).toBe(false)
  })
  it('pas générable par l\'IA au LOT-2 (ajouté au LOT-3)', () => {
    expect(GENERABLE_TYPES.map(t => t.key ?? t)).toContain('INTRUS') // LOT-3 (#334)
  })
  it('les types existants gardent leur définition', () => {
    ;['SPEEDY', 'QCM', 'MEMORY', 'MEMOTION', 'PICTO', 'RAFALE'].forEach(k => expect(QUESTION_TYPE_META[k]).toBeTruthy())
  })
})

describe('prepareWaitReason — INTRUS suit INTRUS_MODE', () => {
  it('SOLO (ou absent) : exactement 1 équipe ; multi : au moins 2', () => {
    expect(participantsConform({ TYPE: 'INTRUS' }, ['A'])).toBe(true)
    expect(participantsConform({ TYPE: 'INTRUS' }, [])).toBe(false)
    expect(participantsConform({ TYPE: 'INTRUS', INTRUS_MODE: 'SOLO' }, ['A', 'B'])).toBe(false)
    for (const m of ['CHACUN_SON_TOUR', 'TANT_QUE_JE_GAGNE']) {
      expect(participantsConform({ TYPE: 'INTRUS', INTRUS_MODE: m }, ['A'])).toBe(false)
      expect(participantsConform({ TYPE: 'INTRUS', INTRUS_MODE: m }, ['A', 'B'])).toBe(true)
    }
  })
  it('motifs d\'attente : sélectionner une / au moins deux équipes, lus dans INTRUS_PARTICIPATING_TEAMS', () => {
    const teams = [{ name: 'A', READY: true }]
    const solo = prepareWaitReasons('PREPARE', { TYPE: 'INTRUS' }, teams, { INTRUS_PARTICIPATING_TEAMS: [] })
    expect(JSON.stringify(solo)).toContain('sélectionnez une équipe')
    const multi = prepareWaitReasons('PREPARE', { TYPE: 'INTRUS', INTRUS_MODE: 'CHACUN_SON_TOUR' }, teams, { INTRUS_PARTICIPATING_TEAMS: ['A'] })
    expect(JSON.stringify(multi)).toContain('sélectionnez au moins deux équipes')
    const ok = prepareWaitReasons('PREPARE', { TYPE: 'INTRUS' }, teams, { INTRUS_PARTICIPATING_TEAMS: ['A'] })
    expect(JSON.stringify(ok)).not.toContain('sélectionnez')
  })
  it('un type voisin (MEMOTION) n\'est pas lu dans INTRUS_*', () => {
    expect(participantsConform({ TYPE: 'MEMOTION', MOTION_MODE: 'SOLO' }, ['A'])).toBe(true)
  })
})

describe('soundCues — perdu', () => {
  it('sous-titre : « Paire ratée en MEMORY, intrus en INTRUS »', () => {
    expect(CUE_LABELS.perdu.sub).toBe('Paire ratée en MEMORY, intrus en INTRUS')
  })
})
