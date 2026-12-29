import { getMotionGridCols, getMotionCardCoord, isMotionSecretMode } from './motionGrid'

/**
 * Adaptateur MEMOTION → cards normalisées (LOT-1 #333).
 *
 * Carte normalisée : { id, title, image, footer, state, teamColor, teamLabel, coord }
 *  - `coord` renseignée UNIQUEMENT quand la face dos ne montre que la
 *    coordonnée (mode Secret en GRID) ; sinon '' (face thème + image + pied).
 *  - `footer` : pied de card (étoiles de difficulté en MEMOTION).
 *  - `teamColor` : couleur CSS de l'équipe gagnante (DONE), sinon null.
 *  - `teamLabel` : nom de l'équipe gagnante (DONE), sinon ''.
 *
 * Colonnes et coordonnées : exclusivement via utils/motionGrid.js.
 */
export function buildMemotionCards({
  question,
  subphase,
  cardStates,
  cardTeams,
  getTeamColor,
}) {
  const motionCards = question?.MOTION_CARDS || []
  const cols = getMotionGridCols(motionCards.length)
  const showCoordOnly = isMotionSecretMode(question) && subphase === 'GRID'
  return motionCards.map((card, index) => {
    const state = cardStates?.[card.ID] || 'UNPLAYED'
    const isDone = state === 'DONE'
    const winnerTeam = isDone ? (cardTeams?.[card.ID] || null) : null
    return {
      id: card.ID,
      title: card.RECTO_THEME,
      image: card.RECTO_IMAGE,
      footer: '★'.repeat(card.DIFFICULTY || 1),
      state,
      teamColor: winnerTeam && getTeamColor ? getTeamColor(winnerTeam) : null,
      teamLabel: winnerTeam || '',
      coord: showCoordOnly ? getMotionCardCoord(index, cols) : '',
    }
  })
}

/** Bandeau HUD /anim MEMOTION : équipe au tour (STARTED) + cartes jouées/total. */
export function buildMemotionHud({ cards, currentTeam, phase }) {
  const hud = []
  if (currentTeam && phase === 'STARTED') hud.push({ key: 'au tour de', value: currentTeam, turn: true })
  hud.push({ key: 'cartes', value: `${cards.filter(c => c.state === 'DONE').length}/${cards.length}` })
  return hud
}
