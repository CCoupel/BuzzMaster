import { useMemo } from 'react'
import { getMotionGridCols } from '../utils/motionGrid'
import { getRgbColor } from '../utils/colorUtils'
import { buildMemotionCards, buildMemotionHud } from '../utils/memotionCardsView'
import './AnimMotionGrid.css'

/**
 * AnimMotionGrid — grille MEMOTION tactile de `/anim` (#160/F4).
 *
 * **N'est PAS une réutilisation de `AnimMemoryGrid`** (#159) : modèle de
 * données différent (`MOTION_CARDS` vs paires `MEMORY_PAIRS` mélangées),
 * formule de colonnes différente (`utils/motionGrid.js`, ⚠️ ≠
 * `utils/memoryGrid.js`), états de carte différents (pas de « retournée »
 * intermédiaire — une carte MEMOTION est soit `UNPLAYED`, soit `DONE`, le
 * jeu de la carte elle-même se joue en plein écran via `AnimMotionCard`).
 * La réutilisation porte sur le VOCABULAIRE VISUEL et les CONVENTIONS
 * d'interaction (cibles tactiles ≥ 62px, dégradé violet `#6366f1 →
 * #8b5cf6 → #a855f7`, identique à `/tv`), pas sur le composant — décision
 * de plan signalée au GATE 2.
 *
 * Colonnes et coordonnées **exclusivement** via `utils/motionGrid.js`
 * (#160/F0) — jamais recalculées ici, pour garantir la correspondance
 * positionnelle avec `/tv` (R1, le risque central du lot #160). Aucun
 * mélange local (contrairement à MEMORY) : les cartes sont rendues dans le
 * MÊME ordre que `question.MOTION_CARDS`.
 *
 * AUCUNE LOGIQUE DE JEU CÔTÉ CLIENT : `onSelect` ne fait qu'émettre
 * `MEMOTION_SELECT` (via le hook) — le serveur décide de tout le reste
 * (passage en `SELECTED`, etc.), qui arrive comme un UPDATE ordinaire.
 *
 * LOT-1 (#333) — paramétrée : accepte des cards normalisées (`cards`, `hud`,
 * `canSelect`) réutilisables par INTRUS ; sans `cards`, l'adaptateur MEMOTION
 * (`utils/memotionCardsView.js`) les dérive des props historiques ci-dessous.
 * Rendu et classes `.anim-motion-*` inchangés.
 *
 * @param {Object[]} [props.cards] - cards normalisées {id,title,footer,state,teamLabel,teamColor,coord}
 * @param {Object[]} [props.hud] - [{key,value,turn?}]
 * @param {boolean|Function} [props.canSelect] - bool ou (card) => bool (cards normalisées)
 * @param {Object} props
 * @param {Object|null} props.question - gameState.question (question MEMOTION)
 * @param {string} props.phase - gameState.phase
 * @param {string} props.subphase - gameState.MEMOTION_SUBPHASE
 * @param {Object} [props.cardStates] - gameState.MEMOTION_CARD_STATES ({cardID: 'UNPLAYED'|'QUESTION'|'REVEALED'|'DONE'})
 * @param {Object} [props.cardTeams] - gameState.MEMOTION_CARD_TEAMS ({cardID: teamName})
 * @param {string} [props.currentTeam] - gameState.MEMOTION_CURRENT_TEAM
 * @param {string} [props.selectedId] - gameState.MEMOTION_SELECTED
 * @param {Object} [props.teams] - teams (useGame()), pour la couleur de l'équipe gagnante
 * @param {(cardId: string) => void} props.onSelect - selectMotionCard (useGame())
 */
export default function AnimMotionGrid({
  question,
  phase,
  subphase,
  cardStates,
  cardTeams,
  currentTeam,
  selectedId,
  teams,
  onSelect,
  cards: cardsProp,
  hud: hudProp,
  canSelect: canSelectProp,
}) {
  const legacy = !cardsProp
  const cards = useMemo(() => cardsProp || buildMemotionCards({
    question,
    subphase,
    cardStates,
    cardTeams,
    getTeamColor: name => (teams?.[name]?.COLOR ? getRgbColor(teams[name].COLOR) : null),
  }), [cardsProp, question, subphase, cardStates, cardTeams, teams])
  const cols = useMemo(() => getMotionGridCols(cards.length), [cards.length])

  if (cards.length === 0) return null

  const hud = hudProp || buildMemotionHud({ cards, currentTeam, phase })
  const canClickFor = card => {
    if (card.state === 'DONE') return false
    if (typeof canSelectProp === 'function') return !!canSelectProp(card)
    if (canSelectProp !== undefined) return !!canSelectProp
    return legacy && subphase === 'GRID' && phase === 'STARTED'
  }

  return (
    <div className="anim-motion">
      {/* F4 — bandeau de compteurs : équipe au tour + cartes jouées/total. */}
      <div className="anim-motion-hud">
        {hud.map(chip => (
          <span key={chip.key} className={`anim-motion-hud-chip${chip.turn ? ' anim-motion-hud-turn' : ''}`}>
            <span className="anim-motion-hud-key">{chip.key}</span>
            <span className="anim-motion-hud-value">{chip.value}</span>
          </span>
        ))}
      </div>

      <div
        className="anim-motion-grid"
        style={{ '--anim-motion-cols': cols }}
      >
        {cards.map((card, index) => {
          // INTRUS (v14.0.0, #332) : `card.face` renseigné — états GOOD/WRONG = cards jouées (verdict visible)
          const isIntrus = !!card.face
          const isDone = card.state === 'DONE' || (isIntrus && (card.state === 'GOOD' || card.state === 'WRONG'))
          const canClick = canClickFor(card)
          const intrusClass = isIntrus ? ` anim-intrus anim-intrus-${card.face}` : ''
          const stateClass = isDone
            ? 'anim-motion-card-done'
            : (canClick ? 'anim-motion-card-active' : 'anim-motion-card-inert')
          const showCoordOnly = !isDone && !!card.coord

          return (
            <button
              key={card.id}
              type="button"
              className={`anim-motion-card ${stateClass}${intrusClass}`}
              disabled={!canClick}
              onClick={() => canClick && onSelect(card.id)}
              // Toujours renseignée sur DONE, même sans gagnant : repli sur
              // un neutre plutôt qu'une couleur d'équipe (aucune équipe à
              // colorer si personne n'a gagné).
              style={isDone ? { '--anim-motion-winner-color': card.teamColor || '#4b4368' } : undefined}
              aria-label={card.coord ? `Carte ${card.coord}` : (card.title || `Carte ${index + 1}`)}
            >
              {isIntrus ? (
                <>
                  <span className="anim-motion-card-title">
                    {card.isKey ? '✗ ' : ''}{card.face === 'wrong' || card.face === 'misswrong' ? '✗ ' : card.face === 'good' ? '✓ ' : ''}{card.title}
                  </span>
                  {card.footer && <span className="anim-motion-card-stars">{card.footer}</span>}
                  {card.face === 'back' && <span className="anim-intrus-back" title="Face cachée sur la TV">🂠</span>}
                </>
              ) : isDone ? (
                <>
                  <span className="anim-motion-card-title">{card.title}</span>
                  <span className="anim-motion-card-team">{card.teamLabel ? `${card.teamLabel} ✓` : 'PERSONNE –'}</span>
                </>
              ) : showCoordOnly ? (
                <span className="anim-motion-card-coord">{card.coord}</span>
              ) : (
                <>
                  <span className="anim-motion-card-title">{card.title}</span>
                  <span className="anim-motion-card-stars">{card.footer}</span>
                </>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
