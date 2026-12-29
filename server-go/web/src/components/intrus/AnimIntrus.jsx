/**
 * AnimIntrus — zone centrale de /anim pour une question INTRUS (v14.0.0, #332, maquette M1 B).
 *
 * `AnimMotionGrid` paramétrée (cards normalisées + HUD) : textes et clé toujours visibles (✗ discret,
 * `INTRUS_WRONG` n'arrive qu'à l'admin et à l'anim), cards encore retournées sur la TV marquées 🂠,
 * verdict affiché sur la card et en bandeau, temps restant dans le HUD, séries et MAX par équipe (RAZ),
 * un seul bouton « Continuer ». Désigner une card = INTRUS_SELECT (l'anim peut désigner pour l'équipe qui a la main).
 */
import { useGame } from '../../hooks/GameContext'
import AnimMotionGrid from '../AnimMotionGrid'
import { getRgbColor } from '../../utils/colorUtils'
import { buildIntrusCards, canSelectIntrusCard, intrusBanner, intrusHud, intrusSeriesRows } from '../../utils/intrusCardsView'
import './AnimIntrus.css'

export default function AnimIntrus() {
  const { gameState, teams, intrusSelect, intrusContinue } = useGame()
  const question = gameState.question
  const teamColor = (name) => {
    const t = Object.values(teams || {}).find(x => x.NAME === name)
    return t?.COLOR ? getRgbColor(t.COLOR) : null
  }
  const cards = buildIntrusCards({ question, gameState, getTeamColor: teamColor, wrongIds: question?.INTRUS_WRONG || [] })
  const banner = intrusBanner(gameState)
  const rows = intrusSeriesRows(gameState)
  const canContinue = gameState.phase === 'STARTED' && gameState.INTRUS_SUBPHASE === 'REVEAL'
  const last = gameState.INTRUS_LAST_RESULT?.RESULT
  return (
    <div className="anim-intrus-zone" data-testid="anim-intrus">
      {banner && <div className={`anim-intrus-banner ${gameState.INTRUS_SUBPHASE === 'REVEAL' ? (last === 'GOOD' ? 'good' : 'wrong') : 'info'}`} role="status">{banner}</div>}
      <AnimMotionGrid
        cards={cards}
        hud={intrusHud(gameState, cards)}
        canSelect={card => canSelectIntrusCard(card, { gameState, isAdminPreview: true })}
        onSelect={intrusSelect}
      />
      {rows.length > 0 && (
        <div className="anim-intrus-series" data-testid="anim-intrus-series">
          {rows.map(r => (
            <span key={r.team}>{r.team} : série <b>{r.good}</b> · {r.points} pts · MAX <b>{r.max}</b></span>
          ))}
        </div>
      )}
      <button type="button" className="anim-intrus-continue" data-testid="anim-intrus-continue" disabled={!canContinue} onClick={() => intrusContinue()}>
        Continuer
      </button>
    </div>
  )
}
