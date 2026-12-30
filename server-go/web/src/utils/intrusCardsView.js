/**
 * Adaptateur INTRUS → cards normalisées (v14.0.0, #332, contrat intrus.md §4 et §5.7).
 *
 * Réutilise le système de cards de MEMOTION (`MotionCardGrid` / `MotionCardTile`) :
 * ce module ne fait que dériver, depuis le `GameState`, la face de chaque card.
 * Colonnes et coordonnées : exclusivement `utils/motionGrid.js` (même position
 * partout, D7). `INTRUS_WRONG` n'arrive jamais à la TV ni aux tablettes : la clé
 * (`wrongIds`) n'est fournie que par l'admin et l'anim.
 *
 * Carte normalisée : { id, title, image, footer, state, teamColor, teamLabel,
 * coord, face, flipped, isKey }.
 *   face : 'text' | 'back' | 'good' | 'wrong' | 'missgood' | 'misswrong'
 *   state : 'UNPLAYED' | 'GOOD' | 'WRONG'
 */
import { getMotionGridCols, getMotionCardCoord } from './motionGrid'

/** Propositions dans l'ordre d'affichage (INTRUS_ORDER, mélangé au START) ; ordre de la question avant. */
export function intrusOrderedItems(question, gameState) {
  const items = question?.INTRUS_ITEMS || []
  const order = gameState?.INTRUS_ORDER || []
  if (order.length === 0) return items
  const byId = new Map(items.map(it => [it.ID, it]))
  const out = []
  order.forEach(id => { if (byId.has(id)) { out.push(byId.get(id)); byId.delete(id) } })
  items.forEach(it => { if (byId.has(it.ID)) out.push(it) })
  return out
}

const money = (n) => (n < 0 ? `−${Math.abs(n)}` : `+${n}`)

export function buildIntrusCards({ question, gameState, getTeamColor, wrongIds = null, held = null }) {
  const items = intrusOrderedItems(question, gameState)
  const cols = getMotionGridCols(items.length)
  const states = gameState?.INTRUS_CARD_STATES || {}
  const teams = gameState?.INTRUS_CARD_TEAMS || {}
  const subphase = gameState?.INTRUS_SUBPHASE || ''
  const revealed = gameState?.phase === 'REVEALED'
  const hidden = question?.INTRUS_DISPLAY === 'HIDDEN'
  const wrongSet = Array.isArray(wrongIds) ? new Set(wrongIds) : null

  return items.map((it, index) => {
    const state = states[it.ID] || 'UNPLAYED'
    // Verdict conservé 1,5 s (§5.7) : card remise à UNPLAYED par la RAZ mais qui vient d'être désignée
    const isHeld = !!held && held.ID === it.ID && (held.RESULT === 'GOOD' || held.RESULT === 'WRONG')
    const holdOnly = isHeld && state === 'UNPLAYED'
    const team = holdOnly ? (held.TEAM || '') : (teams[it.ID] || '')
    const played = state === 'GOOD' || state === 'WRONG' || holdOnly
    const verdict = holdOnly ? held.RESULT : state
    let face
    let footer = ''
    if (played && team) {
      face = verdict === 'GOOD' ? 'good' : 'wrong'
      const amount = isHeld && (held.POINTS || 0) !== 0 ? ` ${money(held.POINTS)}` : ''
      footer = verdict === 'GOOD' ? `${team}${amount}` : `INTRUS · ${team}${amount}`
    } else if (played) {
      // Dévoilée en fin de manche sans avoir été désignée (équipe vide, §5.4)
      face = verdict === 'GOOD' ? 'missgood' : 'misswrong'
      footer = verdict === 'GOOD' ? 'non trouvée' : 'intrus non trouvé'
    } else if (hidden && !revealed && subphase !== 'MEMORIZE') {
      face = 'back'
    } else {
      face = 'text'
    }
    return {
      id: it.ID,
      title: it.TEXT,
      image: it.IMAGE || '',
      footer,
      state: holdOnly ? 'UNPLAYED' : state,
      teamColor: team && getTeamColor ? getTeamColor(team) : null,
      teamLabel: team,
      coord: face === 'back' ? getMotionCardCoord(index, cols) : '',
      face,
      flipped: face !== 'back',
      isKey: !!(wrongSet && wrongSet.has(it.ID)),
    }
  })
}

/**
 * Clic de désignation (§5.3) : seulement en STARTED / GRID, sur une card encore
 * `UNPLAYED`, par l'aperçu régie (`isAdminPreview`) ou par la tablette liée à
 * l'équipe qui a la main (non éliminée). Sans `playerTeam` (TV, tablette non liée) : jamais.
 */
export function canSelectIntrusCard(card, { gameState, isAdminPreview = false, playerTeam = '' } = {}) {
  if (gameState?.phase !== 'STARTED' || gameState?.INTRUS_SUBPHASE !== 'GRID') return false
  if (card?.state !== 'UNPLAYED') return false
  if (isAdminPreview) return true
  if (!playerTeam || playerTeam !== gameState?.INTRUS_CURRENT_TEAM) return false
  return !(gameState?.INTRUS_ELIMINATED_TEAMS || []).includes(playerTeam)
}

const joinTeams = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}` : names[0])

/** Message du bandeau haut (verdict immédiat, mémorisation, gagnante(s)). '' si rien à dire. */
export function intrusBanner(gameState, held = null) {
  if (!gameState) return ''
  const subphase = gameState.INTRUS_SUBPHASE
  if (gameState.phase === 'REVEALED') {
    const winners = gameState.INTRUS_WINNERS || []
    if (winners.length > 0) return winners.length > 1 ? `${joinTeams(winners)} gagnent !` : `${winners[0]} gagne !`
    return ''
  }
  if (subphase === 'MEMORIZE') return 'Mémorisez !'
  if (held && (held.RESULT === 'GOOD' || held.RESULT === 'WRONG')) {
    const last = held
    const item = (gameState.question?.INTRUS_ITEMS || []).find(i => i.ID === last.ID)
    const name = item?.TEXT || ''
    const pts = last.POINTS ? ` ${money(last.POINTS)}` : ''
    if (last.RESULT === 'GOOD') return `✓ ${name} — ${last.TEAM}${pts}`
    if (last.RESULT === 'WRONG') return `✗ ${name} — INTRUS · ${last.TEAM}${pts}${last.SERIES_LOST ? ' · série perdue' : ''}`
  }
  return ''
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Puces du HUD /anim : équipe au tour, compteurs, temps restant, série (RAZ). */
export function intrusHud(gameState, cards = []) {
  const hud = []
  const counts = gameState?.INTRUS_COUNTS || {}
  const cur = gameState?.INTRUS_CURRENT_TEAM
  if (cur && gameState?.phase === 'STARTED') hud.push({ key: 'au tour de', value: cur, turn: true })
  hud.push({ key: 'bonnes', value: `${counts.GOOD_FOUND || 0}/${counts.GOOD_TOTAL || 0}` })
  hud.push({ key: 'intrus', value: `${counts.WRONG_FOUND || 0}/${counts.WRONG_TOTAL || 0}` })
  if ((gameState?.totalTime || 0) > 0) hud.push({ key: 'temps', value: mmss(Math.max(0, gameState.timer || 0)) })
  const series = gameState?.INTRUS_TEAM_SERIES || {}
  if (cur && Object.keys(series).length > 0) {
    const s = series[cur] || {}
    hud.push({ key: 'série', value: `${s.GOOD || 0}/${counts.GOOD_TOTAL || 0} · ${s.POINTS || 0} pts` })
  }
  return hud
}

/** Série en cours (équipe qui a la main) et MAX de chaque équipe — RAZ seulement, vide sinon. */
export function intrusSeriesRows(gameState) {
  const series = gameState?.INTRUS_TEAM_SERIES || {}
  return (gameState?.INTRUS_PARTICIPATING_TEAMS || [])
    .filter(t => series[t])
    .map(t => ({ team: t, good: series[t].GOOD || 0, points: series[t].POINTS || 0, max: series[t].MAX || 0 }))
}
