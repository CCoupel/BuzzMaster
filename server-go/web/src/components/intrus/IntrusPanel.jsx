/**
 * IntrusPanel — panneau central de la régie pour une question INTRUS (v14.0.0, #332, maquette M1 B).
 *
 * Affiche la clé (propositions avec coordonnées dans la grille TV, ✗ pour les intrus d'après
 * `question.INTRUS_WRONG`, que seuls l'admin et l'anim reçoivent), l'état de chaque proposition,
 * le mode d'affichage, les séries / MAX par équipe (RAZ) et le bouton « Terminer la manche » (plus d'étape « Continuer », rév. 8). Ce panneau ne rend aucune grille de cards.
 * La grille (aperçu TV) est celle de `QuestionPreview` : une iframe de la TV en mode `?admin=true`, rendue par
 * `PlayerDisplay` → `IntrusTvGrid` → `MotionCardGrid`, où la désignation se fait (INTRUS_SELECT). La clé
 * ci-dessous est en lecture seule (INTRUS_SELECT n'est pas ouvert au client admin).
 *
 * Props : gameState, onEnd().
 */
import { getMotionGridCols, getMotionCardCoord } from '../../utils/motionGrid'
import { intrusOrderedItems, intrusBanner, intrusSeriesRows } from '../../utils/intrusCardsView'
import './IntrusPanel.css'

const STATE_LABEL = { UNPLAYED: 'à jouer', GOOD: 'bonne trouvée', WRONG: 'intrus désigné' }

export default function IntrusPanel({ gameState, onEnd }) {
  const question = gameState.question
  const items = intrusOrderedItems(question, gameState)
  const cols = getMotionGridCols(items.length)
  const wrong = new Set(question?.INTRUS_WRONG || [])
  const states = gameState.INTRUS_CARD_STATES || {}
  const teams = gameState.INTRUS_CARD_TEAMS || {}
  const counts = gameState.INTRUS_COUNTS || {}
  const rows = intrusSeriesRows(gameState)
  const roundPoints = gameState.INTRUS_ROUND_POINTS || {}
  const counterTeams = gameState.INTRUS_PARTICIPATING_TEAMS || []
  const hidden = question?.INTRUS_DISPLAY === 'HIDDEN'
  const playing = gameState.phase === 'STARTED'
  const canEnd = playing || gameState.phase === 'PAUSED'
  const banner = intrusBanner(gameState)
  const reasonText = { ALL_GOOD_FOUND: 'toutes les bonnes réponses trouvées', ALL_WRONG_FOUND: 'tous les intrus trouvés', TEAM_COMPLETED: 'série complète', ALL_ELIMINATED: 'toutes les équipes éliminées', TIME_UP: 'temps écoulé', ADMIN: 'terminée par la régie' }[gameState.INTRUS_END_REASON]

  return (
    <div className="intrus-panel" data-testid="intrus-panel">
      <div className="intrus-panel-head">
        <b>🕵️ INTRUS</b>
        <span>{hidden ? '🂠 face cachée' : '👁 face visible'}</span>
        <span>Bonnes {counts.GOOD_FOUND || 0}/{counts.GOOD_TOTAL || 0}</span>
        <span>Intrus {counts.WRONG_FOUND || 0}/{counts.WRONG_TOTAL || 0}</span>
        {gameState.INTRUS_CURRENT_TEAM && playing && <span>Main : <b>{gameState.INTRUS_CURRENT_TEAM}</b></span>}
      </div>
      {banner && <div className="intrus-panel-banner" role="status">{banner}</div>}
      {gameState.phase === 'REVEALED' && reasonText && <div className="intrus-panel-banner" role="status">Fin : {reasonText}</div>}

      <div className="intrus-panel-keylist" data-testid="intrus-key">
        {items.map((it, index) => {
          const state = states[it.ID] || 'UNPLAYED'
          return (
            <div
              key={it.ID}
              className={`intrus-panel-key-row ${wrong.has(it.ID) ? 'wrong' : 'good'} ${state.toLowerCase()}`}
            >
              <span className="coord">{getMotionCardCoord(index, cols)}</span>
              <span className="mark">{wrong.has(it.ID) ? '✗' : '✓'}</span>
              <span className="txt">{it.TEXT}</span>
              <span className="st">{STATE_LABEL[state]}{teams[it.ID] ? ` · ${teams[it.ID]}` : ''}</span>
            </div>
          )
        })}
      </div>

      {counterTeams.length > 0 && (
        <div className="intrus-panel-series" data-testid="intrus-round">
          {counterTeams.map(t => <span key={t}>{t} : <b>{roundPoints[t] ?? 0}</b> pts (manche)</span>)}
        </div>
      )}
      {rows.length > 0 && (
        <div className="intrus-panel-series" data-testid="intrus-series">
          {rows.map(r => (
            <span key={r.team}>{r.team} : série <b>{r.good}</b> · {r.points} pts · MAX <b>{r.max}</b></span>
          ))}
        </div>
      )}

      <div className="intrus-panel-actions">
        <button type="button" data-testid="intrus-end" disabled={!canEnd} onClick={() => onEnd && onEnd()}>Terminer la manche</button>
      </div>
    </div>
  )
}
