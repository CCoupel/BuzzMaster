import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import PlayerDisplay from './PlayerDisplay'

// ---------------------------------------------------------------------------
// LOT-1 (#333, v14.0.0) — NON-RÉGRESSION de l'affichage par cards MEMOTION
// sur /tv et dans l'aperçu admin (`?admin=true`), figée AVANT la factorisation
// `MotionCardGrid` + `MotionCardTile`. La factorisation est sans effet visible :
// ces tests décrivent le comportement ACTUEL (classes CSS, styles, textes,
// ordre des enfants) et doivent rester verts après. Ne complètent que les
// fichiers PlayerDisplay.memotion*.test.jsx existants (non modifiés).
// ---------------------------------------------------------------------------

vi.mock('nosleep.js', () => ({ default: class NoSleep { enable() { return Promise.resolve() } disable() {} } }))
vi.mock('canvas-confetti', () => ({ default: vi.fn() }))
vi.mock('../hooks/GameContext', () => ({ useGame: vi.fn(), GameProvider: ({ children }) => children }))
vi.mock('../components/Timer', () => ({ default: ({ currentTime }) => <div data-testid="timer">{currentTime}</div> }))
vi.mock('../components/Podium', () => ({ default: () => <div data-testid="podium" /> }))
vi.mock('../components/QRCodeOverlay', () => ({ default: () => null }))
vi.mock('../components/QRCodeDisplay', () => ({ default: () => null }))
vi.mock('./QuestionsPage', () => ({ CATEGORIES: [] }))
vi.mock('../constants/colors', () => ({ getCategoryColor: vi.fn(() => '#8b5cf6') }))
vi.mock('../utils/colorUtils', () => ({
  getRgbColor: vi.fn((color) => (Array.isArray(color) ? `rgb(${color.join(',')})` : color)),
}))
vi.mock('./PlayerDisplay.css', () => ({}))
vi.mock('../styles/neon.css', () => ({}))

import { useGame } from '../hooks/GameContext'

const CARDS = [
  { ID: 'c1', RECTO_THEME: 'Cinéma', DIFFICULTY: 1, RECTO_IMAGE: '/img/c1.jpg', QUESTION_TEXT: 'Q1 ?', ANSWER_TEXT: 'R1' },
  { ID: 'c2', RECTO_THEME: 'Sport', DIFFICULTY: 2 },
  { ID: 'c3', RECTO_THEME: 'Histoire', DIFFICULTY: 3 },
  { ID: 'c4', RECTO_THEME: 'Musique', DIFFICULTY: 1 },
  { ID: 'c5', RECTO_THEME: 'Science', DIFFICULTY: 2 },
  { ID: 'c6', RECTO_THEME: 'Cuisine', DIFFICULTY: 3 },
]

const makeMock = ({ subphase = 'GRID', selected = null, cards = CARDS, secret = false,
  cardStates = {}, cardTeams = {}, active = undefined, selectMotionCard = vi.fn() } = {}) => ({
  gameState: {
    phase: 'STARTED',
    remote: 'GAME',
    timer: 10,
    totalTime: 30,
    question: {
      TYPE: 'MEMOTION',
      MOTION_CARDS: cards,
      MOTION_CONFIG: { POINTS_1_STAR: 1, POINTS_2_STAR: 3, POINTS_3_STAR: 5 },
      MOTION_MEMORIZE_DURATION: secret ? 15 : 0,
    },
    MEMOTION_SUBPHASE: subphase,
    MEMOTION_CARD_STATES: cardStates,
    MEMOTION_CARD_TEAMS: cardTeams,
    MEMOTION_CURRENT_TEAM: 'Rouges',
    MEMOTION_CURRENT_TEAM_COLOR: [255, 0, 0],
    MEMOTION_SELECTED: selected,
    MEMOTION_PARTICIPATING_TEAMS: ['Rouges', 'Bleus'],
    MEMORY_PARTICIPATING_TEAMS: [],
    ...(active ? { MEMOTION_ACTIVE: active } : {}),
    newGameBackgrounds: [],
  },
  teams: {
    Rouges: { NAME: 'Rouges', SCORE: 10, COLOR: [255, 0, 0] },
    Bleus: { NAME: 'Bleus', SCORE: 5, COLOR: [0, 0, 255] },
  },
  bumpers: {},
  flipMemoryCard: vi.fn(),
  showQRCode: false,
  selectMotionCard,
})

const show = (opts) => {
  const mock = makeMock(opts)
  useGame.mockReturnValue(mock)
  return { mock, ...render(<PlayerDisplay />) }
}

const tiles = (c) => Array.from(c.querySelectorAll('.memory-grid > .memory-card.memotion-card'))

beforeEach(() => {
  vi.clearAllMocks()
  window.history.pushState({}, '', '/tv')
  Object.defineProperty(document.documentElement, 'requestFullscreen', {
    value: vi.fn().mockResolvedValue(undefined), writable: true, configurable: true,
  })
})
afterEach(() => window.history.pushState({}, '', '/'))

describe('NR MEMOTION /tv — GRID', () => {
  it('colonnes et lignes viennent de utils/motionGrid (6 cartes → 3 × 2), une tuile par carte, dans l\'ordre', () => {
    const { container } = show()
    const grid = container.querySelector('.zone-memory-grid > .memory-grid')
    expect(grid.style.getPropertyValue('--memory-cols')).toBe('3')
    expect(grid.style.getPropertyValue('--memory-rows')).toBe('2')
    const t = tiles(container)
    expect(t).toHaveLength(6)
    expect(t.map(el => el.querySelector('.memotion-card-title').textContent))
      .toEqual(CARDS.map(c => c.RECTO_THEME))
  })

  it.each([[4, '2', '2'], [12, '4', '3'], [20, '5', '4']])('%i cartes → %s colonnes × %s lignes', (n, cols, rows) => {
    const cards = Array.from({ length: n }, (_, i) => ({ ID: `k${i}`, RECTO_THEME: `T${i}`, DIFFICULTY: 1 }))
    const { container } = show({ cards })
    const grid = container.querySelector('.memory-grid')
    expect(grid.style.getPropertyValue('--memory-cols')).toBe(cols)
    expect(grid.style.getPropertyValue('--memory-rows')).toBe(rows)
  })

  it('structure d\'une tuile : memory-card-inner > front (✓ + –) + back (header / body / footer)', () => {
    const { container } = show()
    const tile = tiles(container)[0]
    const inner = tile.querySelector(':scope > .memory-card-inner')
    expect(inner).not.toBeNull()
    expect(Array.from(inner.children).map(e => e.className)).toEqual(['memory-card-front', 'memory-card-back'])
    const back = inner.querySelector('.memory-card-back')
    expect(Array.from(back.children).map(e => e.className))
      .toEqual(['memotion-card-header', 'memotion-card-body', 'memotion-card-footer'])
    expect(back.querySelector('.memotion-card-header .memotion-card-title').textContent).toBe('Cinéma')
    expect(back.querySelector('.memotion-card-footer .memotion-card-stars').textContent).toBe('★')
  })

  it('étoiles = DIFFICULTY (repli 1 si absente) ; image de card uniquement si RECTO_IMAGE, dans le body', () => {
    const { container } = show({ cards: [CARDS[0], CARDS[2], { ID: 'x', RECTO_THEME: 'Sans diff' }] })
    const t = tiles(container)
    expect(t[0].querySelector('.memotion-card-body > img.memotion-card-img').getAttribute('src')).toBe('/img/c1.jpg')
    expect(t[1].querySelector('.memotion-card-stars').textContent).toBe('★★★')
    expect(t[1].querySelector('.memotion-card-img')).toBeNull()
    expect(t[2].querySelector('.memotion-card-stars').textContent).toBe('★')
  })

  it('aucune coordonnée en mode normal ; aucune tuile « selected » ni « matched »', () => {
    const { container } = show()
    expect(container.querySelector('.memotion-card-coord')).toBeNull()
    expect(container.querySelector('.memory-card.selected')).toBeNull()
    expect(container.querySelector('.memory-card.matched')).toBeNull()
    expect(container.querySelector('.memotion-grid-body').className).not.toMatch(/memotion-grid-dimmed/)
  })

  it('étiquette de l\'équipe au tour (couleur d\'équipe) et barre des équipes participantes', () => {
    const { container } = show()
    const label = container.querySelector('.zone-question .memotion-current-team-label')
    expect(label.textContent).toBe('Rouges')
    expect(label.style.color).toBe('rgb(255, 0, 0)')
    const chips = container.querySelectorAll('.zone-answers .memory-team-bar .memory-team-chip')
    expect(Array.from(chips).map(c => c.querySelector('.team-name').textContent)).toEqual(['Rouges', 'Bleus'])
    expect(chips[0].className).toMatch(/\bactive\b/)
    expect(chips[0].querySelector('.team-play-icon')).not.toBeNull()
    expect(chips[1].className).toMatch(/\binactive\b/)
    expect(chips[1].querySelector('.team-play-icon')).toBeNull()
  })

  it('le chrono occupe .zone-timer au-dessus de la grille', () => {
    const { container } = show()
    expect(container.querySelector('.zone-timer [data-testid="timer"]')).not.toBeNull()
  })
})

describe('NR MEMOTION /tv — MEMORIZE', () => {
  it('bandeau « MÉMORISEZ ! » à la place de l\'équipe au tour, grille marquée memotion-memorize-active, thèmes visibles', () => {
    const { container } = show({ subphase: 'MEMORIZE', secret: true })
    expect(container.querySelector('.memotion-memorize-banner').textContent).toContain('MÉMORISEZ')
    expect(container.querySelector('.memotion-current-team-label')).toBeNull()
    expect(container.querySelector('.memotion-game').className).toMatch(/\bmemotion-memorize-active\b/)
    const t = tiles(container)
    expect(t).toHaveLength(6)
    expect(t[1].querySelector('.memotion-card-title').textContent).toBe('Sport')
    expect(t[1].querySelector('.memotion-card-stars').textContent).toBe('★★')
    expect(container.querySelector('.memotion-card-coord')).toBeNull()
  })

  it('hors MEMORIZE, la classe memotion-memorize-active est absente', () => {
    const { container } = show({ subphase: 'GRID', secret: true })
    expect(container.querySelector('.memotion-game').className).not.toMatch(/memotion-memorize-active/)
  })
})

describe('NR MEMOTION /tv — mode Secret en GRID', () => {
  it('coordonnée seule (A1…B3, lettre = ligne), header et footer vides, ni thème ni étoiles ni image', () => {
    const { container } = show({ secret: true })
    const t = tiles(container)
    expect(t.map(el => el.querySelector('.memotion-card-coord').textContent))
      .toEqual(['A1', 'A2', 'A3', 'B1', 'B2', 'B3'])
    t.forEach((el) => {
      const back = el.querySelector('.memory-card-back')
      expect(Array.from(back.children).map(e => e.className))
        .toEqual(['memotion-card-header', 'memotion-card-body', 'memotion-card-footer'])
      expect(back.querySelector('.memotion-card-header').children).toHaveLength(0)
      expect(back.querySelector('.memotion-card-footer').children).toHaveLength(0)
      expect(back.querySelector('.memotion-card-title')).toBeNull()
      expect(back.querySelector('.memotion-card-stars')).toBeNull()
      expect(back.querySelector('.memotion-card-img')).toBeNull()
    })
  })
})

describe('NR MEMOTION /tv — faces DONE', () => {
  it('DONE avec gagnant : classe matched, couleur d\'équipe, face avant ✓ + nom, réduction d\'échelle 0.8', () => {
    const { container } = show({ cardStates: { c1: 'DONE' }, cardTeams: { c1: 'Bleus' } })
    const done = tiles(container)[0]
    expect(done.className).toMatch(/\bmatched\b/)
    expect(done.style.getPropertyValue('--matched-team-color')).toBe('rgb(0,0,255)')
    expect(done.querySelector('.memory-card-front .memotion-card-check').textContent).toBe('✓')
    expect(done.querySelector('.memory-card-front .memotion-card-winner').textContent).toBe('Bleus')
    expect(done.querySelector('.memory-card-front .memotion-card-nowinner')).toBeNull()
    // pied de la face arrière : étoiles + équipe gagnante
    expect(done.querySelector('.memory-card-back .memotion-card-footer .memotion-card-done-team').textContent).toBe('Bleus')
    // les autres tuiles ne sont pas touchées
    expect(tiles(container)[1].className).not.toMatch(/matched/)
    expect(tiles(container)[1].style.getPropertyValue('--matched-team-color')).toBe('')
  })

  it('DONE sans gagnant : « – » en face avant, couleur neutre blanche translucide, pas de nom en pied', () => {
    const { container } = show({ cardStates: { c2: 'DONE' }, cardTeams: {} })
    const done = tiles(container)[1]
    expect(done.className).toMatch(/\bmatched\b/)
    expect(done.style.getPropertyValue('--matched-team-color')).toBe('rgba(255,255,255,0.4)')
    expect(done.querySelector('.memory-card-front .memotion-card-nowinner').textContent).toBe('–')
    expect(done.querySelector('.memory-card-front .memotion-card-winner')).toBeNull()
    expect(done.querySelector('.memotion-card-done-team')).toBeNull()
  })

  it('un état autre que DONE (QUESTION / REVEALED / absent) n\'est pas rendu comme joué', () => {
    const { container } = show({ cardStates: { c1: 'QUESTION', c2: 'REVEALED' } })
    expect(container.querySelector('.memory-card.matched')).toBeNull()
  })

  it('DONE en mode Secret / GRID : la face arrière reste en coordonnée seule', () => {
    const { container } = show({ secret: true, cardStates: { c1: 'DONE' }, cardTeams: { c1: 'Rouges' } })
    const done = tiles(container)[0]
    expect(done.querySelector('.memory-card-back .memotion-card-coord').textContent).toBe('A1')
    expect(done.querySelector('.memory-card-front .memotion-card-winner').textContent).toBe('Rouges')
  })
})

describe('NR MEMOTION /tv — card sélectionnée et zoom plein écran', () => {
  it.each(['SELECTED', 'QUESTION', 'REVEAL'])('%s : card sélectionnée masquée (visibility hidden), les autres visibles, grille atténuée', (subphase) => {
    const { container } = show({ subphase, selected: 'c2' })
    const t = tiles(container)
    expect(t[1].className).toMatch(/\bselected\b/)
    expect(t[1].style.visibility).toBe('hidden')
    expect(t.filter((_, i) => i !== 1).every(el => el.style.visibility === 'visible')).toBe(true)
    expect(container.querySelector('.memotion-grid-body').className).toMatch(/\bmemotion-grid-dimmed\b/)
    expect(container.querySelector('.memotion-tv-fullscreen')).not.toBeNull()
  })

  it('GRID avec une sélection résiduelle : la card sélectionnée reste visible, pas d\'overlay', () => {
    const { container } = show({ subphase: 'GRID', selected: 'c2' })
    expect(tiles(container)[1].style.visibility).toBe('visible')
    expect(container.querySelector('.memotion-tv-fullscreen')).toBeNull()
  })

  it('une card DONE n\'est jamais « selected » même si elle est l\'id sélectionné', () => {
    const { container } = show({ subphase: 'SELECTED', selected: 'c2', cardStates: { c2: 'DONE' }, cardTeams: { c2: 'Rouges' } })
    expect(tiles(container)[1].className).not.toMatch(/\bselected\b/)
  })

  it('SELECTED : overlay recto (thème, image ou texte, étoiles), classe memotion-tv-selected', () => {
    const { container } = show({ subphase: 'SELECTED', selected: 'c1' })
    const ov = container.querySelector('.memotion-tv-fullscreen.memotion-tv-selected')
    expect(ov.querySelector('.memotion-tv-fs-header .memotion-tv-fs-theme').textContent).toBe('Cinéma')
    expect(ov.querySelector('.memotion-tv-fs-body img.memotion-tv-fs-img').getAttribute('src')).toBe('/img/c1.jpg')
    expect(ov.querySelector('.memotion-tv-fs-footer .memotion-tv-fs-diff').textContent).toBe('★')
  })

  it('SELECTED sans image : le thème est répété en texte dans le body', () => {
    const { container } = show({ subphase: 'SELECTED', selected: 'c3' })
    const ov = container.querySelector('.memotion-tv-selected')
    expect(ov.querySelector('.memotion-tv-fs-img')).toBeNull()
    expect(ov.querySelector('.memotion-tv-fs-body .memotion-tv-fs-text').textContent).toBe('Histoire')
    expect(ov.querySelector('.memotion-tv-fs-diff').textContent).toBe('★★★')
  })

  it('QUESTION : texte de question dans le header, footer vide pour SPEEDY', () => {
    const { container } = show({ subphase: 'QUESTION', selected: 'c1' })
    const ov = container.querySelector('.memotion-tv-fullscreen')
    expect(ov.className).not.toMatch(/memotion-tv-selected|memotion-tv-reveal/)
    expect(ov.querySelector('.memotion-tv-fs-header .memotion-tv-fs-question-text').textContent).toBe('Q1 ?')
    expect(ov.querySelector('.memotion-tv-fs-footer').children).toHaveLength(0)
  })

  it('REVEAL : rappel de la question + réponse texte (sans image de réponse)', () => {
    const { container } = show({ subphase: 'REVEAL', selected: 'c1' })
    const ov = container.querySelector('.memotion-tv-fullscreen.memotion-tv-reveal')
    expect(ov.querySelector('.memotion-tv-fs-recall').textContent).toBe('Q1 ?')
    expect(ov.querySelector('.memotion-tv-fs-body .memotion-tv-answer-text').textContent).toBe('R1')
  })

  it('la grille reste montée derrière chaque zoom (memory-grid présent, mêmes tuiles)', () => {
    ;['SELECTED', 'QUESTION', 'REVEAL'].forEach((subphase) => {
      const { container, unmount } = show({ subphase, selected: 'c1' })
      expect(tiles(container)).toHaveLength(6)
      unmount()
    })
  })
})

describe('NR MEMOTION /tv — cartes imbriquées (zoom QUESTION / REVEAL)', () => {
  const QCM = { ID: 'q', RECTO_THEME: 'Capitales', DIFFICULTY: 2, TYPE: 'QCM', QUESTION_TEXT: 'Capitale de la Slovénie ?',
    QCM_ANSWERS: { RED: 'Bratislava', GREEN: 'Ljubljana', YELLOW: 'Zagreb', BLUE: 'Sarajevo' }, QCM_CORRECT: 'GREEN' }
  const MEM = { ID: 'm', RECTO_THEME: 'Paires', DIFFICULTY: 1, TYPE: 'MEMORY',
    MEMORY_PAIRS: [
      { ID: 'p1', CARD1: { TEXT: 'Chat' }, CARD2: { TEXT: 'Cat' } },
      { ID: 'p2', CARD1: { TEXT: 'Chien' }, CARD2: { TEXT: 'Dog' } },
    ] }
  const RAF = { ID: 'r', RECTO_THEME: 'Éclair', DIFFICULTY: 2, TYPE: 'RAFALE', RAFALE_CATEGORIES: ['HISTORY'], RAFALE_DIFFICULTIES: [2] }
  const cards = [CARDS[0], QCM, MEM, RAF]

  it('QCM : QUESTION → 4 réponses sans bonne réponse marquée ; REVEAL → bonne réponse « correct »', () => {
    const active = { CARD_ID: 'q', TYPE: 'QCM', STATE: { QCM_INVALIDATED: [] } }
    let r = show({ cards, subphase: 'QUESTION', selected: 'q', active })
    let zone = r.container.querySelector('.memotion-tv-fs-qcm-zone .memotion-tv-qcm-grid')
    expect(zone.querySelectorAll('.memotion-tv-qcm-item')).toHaveLength(4)
    expect(zone.querySelector('.correct')).toBeNull()
    expect(zone.textContent).toContain('Ljubljana')
    r.unmount()
    r = show({ cards, subphase: 'REVEAL', selected: 'q', active })
    zone = r.container.querySelector('.memotion-tv-fs-qcm-zone .memotion-tv-qcm-grid')
    expect(zone.querySelectorAll('.memotion-tv-qcm-item.correct')).toHaveLength(1)
    expect(zone.querySelector('.correct').textContent).toContain('Ljubljana')
  })

  it('QCM : une réponse invalidée est marquée « invalidated »', () => {
    const active = { CARD_ID: 'q', TYPE: 'QCM', STATE: { QCM_INVALIDATED: ['RED'] } }
    const { container } = show({ cards, subphase: 'QUESTION', selected: 'q', active })
    expect(container.querySelectorAll('.memotion-tv-qcm-item.invalidated')).toHaveLength(1)
  })

  it('MEMORY : grille de paires dans le body, faces cachées en QUESTION (lettres), révélées en REVEAL', () => {
    const active = { CARD_ID: 'm', TYPE: 'MEMORY', STATE: { MEMORY_FLIPPED_CARDS: [], MEMORY_MATCHED_PAIRS: [] } }
    let r = show({ cards, subphase: 'QUESTION', selected: 'm', active })
    let grid = r.container.querySelector('.memotion-tv-fs-body .memotion-tv-memory-grid')
    expect(grid.querySelectorAll('.memotion-tv-memory-card')).toHaveLength(4)
    expect(grid.querySelectorAll('.memotion-tv-memory-card.down').length).toBeGreaterThan(0)
    expect(grid.querySelector('.memotion-tv-memory-card-letter')).not.toBeNull()
    r.unmount()
    r = show({ cards, subphase: 'REVEAL', selected: 'm', active })
    grid = r.container.querySelector('.memotion-tv-fs-body .memotion-tv-memory-grid')
    expect(grid.querySelectorAll('.memotion-tv-memory-card.up')).toHaveLength(4)
    expect(grid.textContent).toContain('Chat')
  })

  it('MEMORY : les tuiles de paires sont inertes sur la TV publique (surface passive)', () => {
    const active = { CARD_ID: 'm', TYPE: 'MEMORY', STATE: {} }
    const { container } = show({ cards, subphase: 'QUESTION', selected: 'm', active })
    container.querySelectorAll('.memotion-tv-memory-card').forEach(b => expect(b.disabled).toBe(true))
  })

  it('RAFALE : question tirée dans le header, rang « 1ᵉ question » dans le footer, double chrono (zone-timer rafale)', () => {
    const active = { CARD_ID: 'r', TYPE: 'RAFALE', STATE: {
      RAFALE_SUBPHASE: 'QUESTION',
      RAFALE_CURRENT_QUESTION: { ID: 'r-1', QUESTION: 'Capitale de la Norvège ?', CATEGORY: 'HISTORY', DIFFICULTY: 2 },
      RAFALE_ASKED_COUNT: 1, RAFALE_CORRECT_COUNT: 0 } }
    const { container } = show({ cards, subphase: 'QUESTION', selected: 'r', active })
    expect(container.querySelector('.memotion-tv-fs-question-text').textContent).toBe('Capitale de la Norvège ?')
    expect(container.querySelector('.memotion-tv-fs-rafale-zone .memotion-tv-fs-rafale-chip').textContent).toBe('1ᵉ question')
    expect(container.querySelector('.memotion-tv-fs-rafale-meta')).not.toBeNull()
    expect(container.querySelector('.zone-timer.rafale-tv-zone-timer')).not.toBeNull()
  })

  it('une card non imbriquée (SPEEDY) n\'a ni grille QCM, ni grille MEMORY, ni zone RAFALE', () => {
    const { container } = show({ cards, subphase: 'QUESTION', selected: 'c1' })
    expect(container.querySelector('.memotion-tv-qcm-grid')).toBeNull()
    expect(container.querySelector('.memotion-tv-memory-grid')).toBeNull()
    expect(container.querySelector('.memotion-tv-fs-rafale-zone')).toBeNull()
    expect(container.querySelector('.zone-timer.rafale-tv-zone-timer')).toBeNull()
  })
})

describe('NR MEMOTION — aperçu admin (?admin=true) : clic sur une card', () => {
  const admin = () => window.history.pushState({}, '', '/tv?admin=true')

  it('GRID + UNPLAYED : curseur pointer et clic → selectMotionCard(id)', () => {
    admin()
    const { container, mock } = show()
    const t = tiles(container)
    expect(t[2].style.cursor).toBe('pointer')
    fireEvent.click(t[2])
    expect(mock.selectMotionCard).toHaveBeenCalledTimes(1)
    expect(mock.selectMotionCard).toHaveBeenCalledWith('c3')
  })

  it('card DONE : non cliquable (curseur par défaut, aucun appel)', () => {
    admin()
    const { container, mock } = show({ cardStates: { c1: 'DONE' }, cardTeams: { c1: 'Rouges' } })
    const t = tiles(container)
    expect(t[0].style.cursor).toBe('default')
    fireEvent.click(t[0])
    expect(mock.selectMotionCard).not.toHaveBeenCalled()
  })

  it.each(['MEMORIZE', 'SELECTED', 'QUESTION', 'REVEAL'])('sous-phase %s : aucune sélection possible', (subphase) => {
    admin()
    const { container, mock } = show({ subphase, selected: subphase === 'MEMORIZE' ? null : 'c2', secret: subphase === 'MEMORIZE' })
    fireEvent.click(tiles(container)[0])
    expect(mock.selectMotionCard).not.toHaveBeenCalled()
  })

  it('mode Secret / GRID : le clic fonctionne sur la card affichée en coordonnée', () => {
    admin()
    const { container, mock } = show({ secret: true })
    fireEvent.click(tiles(container)[4])
    expect(mock.selectMotionCard).toHaveBeenCalledWith('c5')
  })

  it('TV publique (sans ?admin=true) : aucun clic ne sélectionne, curseur par défaut', () => {
    const { container, mock } = show()
    const t = tiles(container)
    expect(t[0].style.cursor).toBe('default')
    fireEvent.click(t[0])
    expect(mock.selectMotionCard).not.toHaveBeenCalled()
  })
})
