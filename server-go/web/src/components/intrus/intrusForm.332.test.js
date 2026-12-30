// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  defaultIntrusFields, loadIntrusFields, newIntrusItem, filledItems, duplicateKeys, intrusCounts,
  validWrongPenalty, validIntrusTime, validMemorize, isIntrusReady, intrusProblem, appendIntrusFormData, refusalRow,
} from './intrusForm'

// #332 — règles et (dé)sérialisation du formulaire INTRUS (contrat intrus.md §3, §3.1–3.3).
const it_ = (text, wrong = false, over = {}) => newIntrusItem({ text, wrong, ...over })
const ready = (over = {}) => ({
  intrusItems: [it_('Paris'), it_('Berlin'), it_('Madrid'), it_('Sydney', true)],
  intrusMode: 'SOLO', intrusDisplay: 'VISIBLE', intrusMemorizeDuration: '10',
  intrusSuddenDeath: false, intrusReset: false, intrusWrongPenalty: '0', time: '120', points: '2', ...over,
})

describe('defaults et chargement', () => {
  it('défauts : 4 lignes vides, SOLO, face visible, mémorisation 10, pas d\'option, pénalité 0', () => {
    const d = defaultIntrusFields()
    expect(d.intrusItems).toHaveLength(4)
    expect(d.intrusItems.every(i => i.text === '' && i.wrong === false && i.image === null)).toBe(true)
    expect(new Set(d.intrusItems.map(i => i.key)).size).toBe(4)
    expect(d).toMatchObject({ intrusMode: 'SOLO', intrusDisplay: 'VISIBLE', intrusMemorizeDuration: '10', intrusSuddenDeath: false, intrusReset: false, intrusWrongPenalty: '0' })
  })

  it('loadIntrusFields : propositions, clé INTRUS_WRONG par ID, images conservées', () => {
    const f = loadIntrusFields({
      INTRUS_ITEMS: [{ ID: 'i1', TEXT: 'Paris', IMAGE: '/question/q/a.jpg' }, { ID: 'i2', TEXT: 'Sydney' }],
      INTRUS_WRONG: ['i2'], INTRUS_MODE: 'CHACUN_SON_TOUR', INTRUS_DISPLAY: 'HIDDEN', INTRUS_MEMORIZE_DURATION: 20,
      INTRUS_SUDDEN_DEATH: true, INTRUS_WRONG_PENALTY: -2,
    })
    expect(f.intrusItems.map(i => [i.id, i.text, i.wrong, i.image])).toEqual([['i1', 'Paris', false, '/question/q/a.jpg'], ['i2', 'Sydney', true, null]])
    expect(f).toMatchObject({ intrusMode: 'CHACUN_SON_TOUR', intrusDisplay: 'HIDDEN', intrusMemorizeDuration: '20', intrusSuddenDeath: true, intrusWrongPenalty: '-2' })
  })

  it('valeurs absentes ou invalides : SOLO, VISIBLE, mémorisation 10', () => {
    const f = loadIntrusFields({ INTRUS_ITEMS: [], INTRUS_MODE: 'BIZARRE', INTRUS_DISPLAY: 'X' })
    expect(f).toMatchObject({ intrusMode: 'SOLO', intrusDisplay: 'VISIBLE', intrusMemorizeDuration: '10', intrusReset: false })
    expect(f.intrusItems).toHaveLength(4)
  })

  it('RAZ chargée seulement en Tant que je gagne (P11bis)', () => {
    expect(loadIntrusFields({ INTRUS_MODE: 'SOLO', INTRUS_RESET: true }).intrusReset).toBe(false)
    expect(loadIntrusFields({ INTRUS_MODE: 'CHACUN_SON_TOUR', INTRUS_RESET: true }).intrusReset).toBe(false)
    expect(loadIntrusFields({ INTRUS_MODE: 'TANT_QUE_JE_GAGNE', INTRUS_RESET: true }).intrusReset).toBe(true)
  })
})

describe('compteurs et doublons', () => {
  it('intrusCounts ignore les lignes vides ; images comptées', () => {
    const v = ready({ intrusItems: [it_('A'), it_('B', true, { image: '/x.png' }), it_('  '), it_('C')] })
    expect(intrusCounts(v)).toEqual({ total: 3, wrong: 1, good: 2, images: 1 })
    expect(filledItems(v)).toHaveLength(3)
  })

  it('doublons sans casse ni accents, après trim, les deux lignes signalées', () => {
    const a = it_('Éléphant'), b = it_('  elephant '), c = it_('Chat')
    expect(Array.from(duplicateKeys(ready({ intrusItems: [a, b, c] }))).sort()).toEqual([a.key, b.key].sort())
    expect(duplicateKeys(ready()).size).toBe(0)
  })
})

describe('validateurs de champs', () => {
  it.each([['0', true], ['-1', true], ['-100', true], ['-101', false], ['1', false], ['abc', false], ['', false], ['-1.5', false]])('pénalité %j → %s', (v, ok) => expect(validWrongPenalty(v)).toBe(ok))
  it.each([['0', true], ['3600', true], ['3601', false], ['-1', false], ['', false], ['12.5', false]])('chrono %j → %s', (v, ok) => expect(validIntrusTime(v)).toBe(ok))
  it.each([['0', true], ['3', true], ['120', true], ['1', false], ['2', false], ['121', false], ['', false], ['x', false]])('mémorisation %j → %s', (v, ok) => expect(validMemorize(v)).toBe(ok))
})

describe('intrusProblem (A3 : message du refus en amont)', () => {
  it('prêt → null ; sinon un message préfixé INTRUS_CLIENT', () => {
    expect(intrusProblem(ready())).toBeNull()
    expect(intrusProblem(ready({ intrusItems: [it_('A'), it_('B'), it_('C'), it_('D')] }))).toMatch(/^INTRUS_CLIENT: .*intrus/)
    expect(intrusProblem(ready({ intrusDisplay: 'HIDDEN', intrusMemorizeDuration: '2' }))).toMatch(/^INTRUS_CLIENT: .*mémorisation/)
  })
})

describe('isIntrusReady (contrôle en amont, le serveur fait foi)', () => {
  it('valide', () => expect(isIntrusReady(ready())).toBe(true))
  it('3 propositions → non ; 12 → oui ; 13 → non', () => {
    const many = (n, wrongFrom = 1) => Array.from({ length: n }, (_, i) => it_(`P${i}`, i >= n - wrongFrom))
    expect(isIntrusReady(ready({ intrusItems: many(3) }))).toBe(false)
    expect(isIntrusReady(ready({ intrusItems: many(12) }))).toBe(true)
    expect(isIntrusReady(ready({ intrusItems: many(13) }))).toBe(false)
  })
  it('aucune bonne réponse ou aucun intrus → non', () => {
    expect(isIntrusReady(ready({ intrusItems: [it_('A', true), it_('B', true), it_('C', true), it_('D', true)] }))).toBe(false)
    expect(isIntrusReady(ready({ intrusItems: [it_('A'), it_('B'), it_('C'), it_('D')] }))).toBe(false)
  })
  it('texte de 41 caractères → non ; 40 → oui', () => {
    const t = (n) => 'x'.repeat(n)
    expect(isIntrusReady(ready({ intrusItems: [it_(t(41)), it_('B'), it_('C'), it_('D', true)] }))).toBe(false)
    expect(isIntrusReady(ready({ intrusItems: [it_(t(40)), it_('B'), it_('C'), it_('D', true)] }))).toBe(true)
  })
  it('doublon → non', () => expect(isIntrusReady(ready({ intrusItems: [it_('A'), it_('a'), it_('C'), it_('D', true)] }))).toBe(false))
  it('mémorisation contrôlée seulement en face cachée', () => {
    expect(isIntrusReady(ready({ intrusMemorizeDuration: '1' }))).toBe(true)
    expect(isIntrusReady(ready({ intrusDisplay: 'HIDDEN', intrusMemorizeDuration: '1' }))).toBe(false)
    expect(isIntrusReady(ready({ intrusDisplay: 'HIDDEN', intrusMemorizeDuration: '3' }))).toBe(true)
  })
  it('chrono invalide → non ; pénalité invalide → non, sauf avec la RAZ (ignorée)', () => {
    expect(isIntrusReady(ready({ time: '4000' }))).toBe(false)
    expect(isIntrusReady(ready({ intrusWrongPenalty: '5' }))).toBe(false)
    expect(isIntrusReady(ready({ intrusWrongPenalty: '5', intrusReset: true, intrusMode: 'TANT_QUE_JE_GAGNE' }))).toBe(true)
  })
  it('fichier image de plus de 2 Mo → non', () => {
    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'a.png', { type: 'image/png' })
    expect(isIntrusReady(ready({ intrusItems: [it_('A', false, { image: big }), it_('B'), it_('C'), it_('D', true)] }))).toBe(false)
  })
})

describe('appendIntrusFormData — multipart de POST /questions (§3.2, §3.3)', () => {
  it('JSON des propositions (lignes vides écartées), index des intrus, options', () => {
    const fd = new FormData()
    appendIntrusFormData(fd, ready({
      intrusItems: [it_('Paris', false, { id: 'i1', image: '/question/q/a.jpg' }), it_(' '), it_('Berlin'), it_('Sydney', true)],
      intrusMode: 'CHACUN_SON_TOUR', intrusSuddenDeath: true, intrusWrongPenalty: '-2',
    }))
    expect(JSON.parse(fd.get('intrus_items'))).toEqual([{ TEXT: 'Paris', ID: 'i1', IMAGE: '/question/q/a.jpg' }, { TEXT: 'Berlin' }, { TEXT: 'Sydney' }])
    expect(JSON.parse(fd.get('intrus_wrong'))).toEqual([2]) // index dans la liste envoyée (hors lignes vides)
    expect(fd.get('intrus_mode')).toBe('CHACUN_SON_TOUR')
    expect(fd.get('intrus_display')).toBe('VISIBLE')
    expect(fd.get('intrus_memorize_duration')).toBeNull() // ignoré en face visible
    expect(fd.get('intrus_sudden_death')).toBe('true')
    expect(fd.get('intrus_reset')).toBe('false')
    expect(fd.get('intrus_wrong_penalty')).toBe('-2')
  })

  it('face cachée : durée de mémorisation envoyée ; fichiers sous intrus_item_image_<index>', () => {
    const f = new File(['x'], 'a.png', { type: 'image/png' })
    const fd = new FormData()
    appendIntrusFormData(fd, ready({
      intrusDisplay: 'HIDDEN', intrusMemorizeDuration: '15',
      intrusItems: [it_('Paris'), it_(''), it_('Berlin', false, { image: f }), it_('Sydney', true)],
    }))
    expect(fd.get('intrus_memorize_duration')).toBe('15')
    expect(fd.get('intrus_item_image_1').name).toBe('a.png') // 2ᵉ ligne remplie (index 1)
    expect(fd.get('intrus_item_image_0')).toBeNull()
  })

  it('face cachée, durée 0 : envoyée telle quelle (pas de mémorisation), jamais remplacée par le défaut (A4)', () => {
    const fd = new FormData()
    appendIntrusFormData(fd, ready({ intrusDisplay: 'HIDDEN', intrusMemorizeDuration: '0' }))
    expect(fd.get('intrus_memorize_duration')).toBe('0')
  })

  it('RAZ : envoyée seulement en Tant que je gagne, pénalité forcée à 0', () => {
    let fd = new FormData()
    appendIntrusFormData(fd, ready({ intrusMode: 'TANT_QUE_JE_GAGNE', intrusReset: true, intrusWrongPenalty: '-3' }))
    expect(fd.get('intrus_reset')).toBe('true')
    expect(fd.get('intrus_wrong_penalty')).toBe('0')
    fd = new FormData()
    appendIntrusFormData(fd, ready({ intrusMode: 'SOLO', intrusReset: true }))
    expect(fd.get('intrus_reset')).toBe('false')
  })
})

describe('refusalRow — ligne fautive d\'un refus serveur', () => {
  it.each([
    ['INTRUS_ITEM_LENGTH: ligne 3 trop longue', 2],
    ['INTRUS_ITEM_DUPLICATE: proposition 2 en double', 1],
    ['INTRUS_IMAGE_INVALID: item 4', 3],
    ['INTRUS_ITEM_LENGTH: #1', 0],
  ])('%s → %i', (msg, row) => expect(refusalRow(msg)).toBe(row))
  it.each([[null], [''], ['INTRUS_WRONG_COUNT: au moins un intrus']])('%j → null', (m) => expect(refusalRow(m)).toBeNull())
})

describe('question INTRUS générée par l\'IA (#334, intrus.md §11.4) : se recharge dans l\'éditeur sans modification', () => {
  const generated = {
    TYPE: 'INTRUS', QUESTION: 'Capitales d\'Europe', TIME: '90', POINTS: 2,
    INTRUS_ITEMS: [{ ID: 'i1', TEXT: 'Paris' }, { ID: 'i2', TEXT: 'Sydney' }, { ID: 'i3', TEXT: 'Rome' }, { ID: 'i4', TEXT: 'Oslo' }],
    INTRUS_WRONG: ['i2'],
  }
  it('réglages de jeu absents : SOLO, face visible, sans option ; prête à enregistrer', () => {
    const f = loadIntrusFields(generated)
    expect(f).toMatchObject({ intrusMode: 'SOLO', intrusDisplay: 'VISIBLE', intrusSuddenDeath: false, intrusReset: false })
    expect(f.intrusItems.map(i => [i.text, i.wrong])).toEqual([['Paris', false], ['Sydney', true], ['Rome', false], ['Oslo', false]])
    expect(isIntrusReady({ ...f, time: generated.TIME })).toBe(true)
  })
})
