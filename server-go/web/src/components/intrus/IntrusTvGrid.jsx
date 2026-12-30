/**
 * IntrusTvGrid — écran de jeu INTRUS pour la TV, les tablettes (VPlayer) et l'aperçu régie
 * (v14.0.0, #332, maquette M1 B « révélation sur place »).
 *
 * Aucun composant de grille propre : `MotionCardGrid` / `MotionCardTile` de MEMOTION, faces et
 * coordonnées dérivées par `utils/intrusCardsView.js`. Pas de zoom plein écran : la card désignée
 * prend sa face de verdict (ou se retourne) dans la grille, le message est dans le bandeau haut.
 * Statique (TV) : tout est en unités viewport / container, `overflow: hidden`, `min-height: 0`.
 * `INTRUS_WRONG` n'arrive jamais ici (TV et tablettes) : aucune clé.
 *
 * Props : gameState, teams, getTeamColor(name), isAdminPreview, playerTeam (équipe de la tablette liée),
 * onSelect(id) (le parent y joint SEQ = INTRUS_LAST_RESULT.SEQ), timerNode (Timer commun), readySlot (affichage READY, catégorie), showReady.
 */
import { motion } from 'framer-motion'
import useIntrusVerdictHold from '../../hooks/useIntrusVerdictHold'
import MotionCardGrid from '../cards/MotionCardGrid'
import { buildIntrusCards, canSelectIntrusCard, intrusBanner, intrusSeriesRows } from '../../utils/intrusCardsView'
import './IntrusTvGrid.css'

export default function IntrusTvGrid({
  gameState, teams, getTeamColor, isAdminPreview = false, playerTeam = '', onSelect, timerNode, readySlot, showReady = false,
}) {
  const question = gameState.question
  const held = useIntrusVerdictHold(gameState.INTRUS_LAST_RESULT)
  const participating = gameState.INTRUS_PARTICIPATING_TEAMS || []
  const eliminated = gameState.INTRUS_ELIMINATED_TEAMS || []
  const winners = gameState.INTRUS_WINNERS || []
  const current = gameState.INTRUS_CURRENT_TEAM
  const currentColor = Array.isArray(gameState.INTRUS_CURRENT_TEAM_COLOR) && gameState.INTRUS_CURRENT_TEAM_COLOR.length === 3
    ? `rgb(${gameState.INTRUS_CURRENT_TEAM_COLOR.join(',')})` : undefined
  const subphase = gameState.INTRUS_SUBPHASE
  const counts = gameState.INTRUS_COUNTS || {}
  const series = gameState.INTRUS_TEAM_SERIES || {}
  const withReset = Object.keys(series).length > 0
  const seriesRows = intrusSeriesRows(gameState)
  const roundPoints = gameState.INTRUS_ROUND_POINTS || {}

  const teamChips = (
    <div className="zone-answers">
      {participating.length > 0 && (
        <div className="memory-team-bar">
          {participating.map(name => {
            const color = teams?.[name]?.COLOR
              ? (Array.isArray(teams[name].COLOR) ? `rgb(${teams[name].COLOR.join(',')})` : teams[name].COLOR)
              : 'var(--gray-400)'
            const isActive = !showReady && name === current && gameState.phase !== 'REVEALED'
            const out = eliminated.includes(name)
            const win = winners.includes(name)
            const row = seriesRows.find(r => r.team === name)
            return (
              <div
                key={name}
                className={`memory-team-chip ${isActive ? 'active' : 'inactive'}${out ? ' intrus-out' : ''}${win ? ' intrus-win' : ''}`}
                style={{ backgroundColor: out ? '#4b5563' : color, '--team-color': color }}
              >
                {isActive && <span className="team-play-icon">🎮</span>}
                {win && <span className="team-play-icon">🏆</span>}
                <span className="team-name">{name}</span>
                <small className="intrus-chip-pts" data-testid={`intrus-pts-${name}`}>{roundPoints[name] ?? 0} pts</small>
                {withReset && row && <small className="intrus-chip-max">MAX {row.max}</small>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  if (showReady) {
    return (
      <div className="game-content-zones memory-game memotion-game">
        <div className="zone-timer">{timerNode}</div>
        <div className="zone-question"><div className="zone-question-placeholder" /></div>
        <div className="zone-media">
          <motion.div className="ready-state" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
            {readySlot}
          </motion.div>
        </div>
        {teamChips}
      </div>
    )
  }

  const cards = buildIntrusCards({ question, gameState, getTeamColor, held })
  const banner = intrusBanner(gameState, held)
  const bannerTone = gameState.phase === 'REVEALED' ? 'win'
    : subphase === 'MEMORIZE' ? 'memorize'
    : held ? (held.RESULT === 'GOOD' ? 'good' : 'wrong') : ''
  const cur = series[current] || {}

  return (
    <MotionCardGrid
      cards={cards}
      selectedId={held ? held.ID : null}
      isFullscreen={false}
      canSelect={card => canSelectIntrusCard(card, { gameState, isAdminPreview, playerTeam })}
      onSelect={onSelect}
      memorizing={subphase === 'MEMORIZE'}
      variant="intrus"
      timerSlot={<div className="zone-timer">{timerNode}</div>}
      banner={(
        <div className="zone-question intrus-zone-question">
          <span className="intrus-theme">{question?.QUESTION}</span>
          {banner ? (
            <motion.div
              key={banner}
              className={`intrus-banner intrus-banner-${bannerTone}`}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {banner}
            </motion.div>
          ) : current ? (
            <span className="memotion-current-team-label intrus-turn" style={{ color: currentColor, borderColor: currentColor }}>{current}</span>
          ) : null}
          <span className="intrus-counts">
            {withReset ? (
              current && <span className="intrus-count-chip">Série {current} <b>{cur.GOOD || 0}/{counts.GOOD_TOTAL || 0}</b> · {cur.POINTS || 0} pts</span>
            ) : (
              <>
                <span className="intrus-count-chip">Bonnes <b>{counts.GOOD_FOUND || 0}/{counts.GOOD_TOTAL || 0}</b></span>
                <span className="intrus-count-chip">Intrus <b>{counts.WRONG_FOUND || 0}/{counts.WRONG_TOTAL || 0}</b></span>
              </>
            )}
          </span>
        </div>
      )}
      teamsBar={teamChips}
    />
  )
}
