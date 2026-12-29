import { getMotionGridCols, getMotionGridRows } from '../../utils/motionGrid'
import MotionCardTile from './MotionCardTile'

/**
 * MotionCardGrid — grille de cards + zones (timer / bandeau / barre d'équipes)
 * extraite de PlayerDisplay (LOT-1 #333). DOM et classes identiques à l'ancien
 * `gridView` MEMOTION. Colonnes/lignes UNIQUEMENT via utils/motionGrid.js.
 *
 * Props : cards[{id,title,image,footer,state,teamColor,teamLabel,coord}],
 * selectedId, isFullscreen, canSelect(card)=>bool | bool, onSelect(id),
 * memorizing (classe memotion-memorize-active), timerSlot, banner, teamsBar,
 * cardRef(el, id), variant, flippable, isFlipped(card)=>bool.
 */
export default function MotionCardGrid({
  cards,
  selectedId,
  isFullscreen = false,
  canSelect = false,
  onSelect,
  memorizing = false,
  timerSlot,
  banner,
  teamsBar,
  cardRef,
  variant = 'memotion',
  flippable = false,
  isFlipped,
}) {
  const count = cards.length
  const cols = getMotionGridCols(count)
  const rows = getMotionGridRows(count)
  return (
    <div className={`game-content-zones memory-game memotion-game${memorizing ? ' memotion-memorize-active' : ''}`}>
      {timerSlot}
      <div className={`memotion-grid-body${isFullscreen ? ' memotion-grid-dimmed' : ''}`}>
        {banner}
        <div className="zone-media zone-memory-grid">
          <div
            className="memory-grid"
            style={{ '--memory-cols': cols, '--memory-rows': rows }}
          >
            {cards.map((card, index) => (
              <MotionCardTile
                key={card.id}
                card={card}
                index={index}
                selectedId={selectedId}
                isFullscreen={isFullscreen}
                canSelect={typeof canSelect === 'function' ? !!canSelect(card) : !!canSelect}
                onSelect={onSelect}
                cardRef={cardRef}
                variant={variant}
                flippable={flippable}
                flipped={isFlipped ? !!isFlipped(card) : false}
              />
            ))}
          </div>
        </div>
        {teamsBar}
      </div>
    </div>
  )
}
