import { motion } from 'framer-motion'

/**
 * MotionCardTile — une card de la grille (extrait de PlayerDisplay, LOT-1 #333).
 * Aucune classe CSS renommée : DOM identique à l'ancien rendu MEMOTION.
 *
 * Props : card {id,title,image,footer,state,teamColor,teamLabel,coord},
 * index, selectedId, isFullscreen, canSelect, onSelect, cardRef(el),
 * `variant` (faces extensibles, 'memotion' par défaut — pas de classe ajoutée),
 * `flipped` (retournement sur place dos → face, effectif seulement si
 * `flippable` : inutilisé par MEMOTION, réservé à INTRUS).
 */
export default function MotionCardTile({
  card,
  index = 0,
  selectedId,
  isFullscreen = false,
  canSelect = false,
  onSelect,
  cardRef,
  variant = 'memotion',
  flippable = false,
  flipped = false,
}) {
  const isDone = card.state === 'DONE'
  const isActiveCard = !isDone && card.id === selectedId
  const winnerTeam = isDone ? (card.teamLabel || null) : null
  const matchedColor = winnerTeam ? card.teamColor : 'rgba(255,255,255,0.4)'
  const variantClass = variant && variant !== 'memotion' ? ` memotion-card-variant-${variant}` : ''
  return (
    <motion.div
      ref={el => { if (cardRef) cardRef(el, card.id) }}
      className={`memory-card memotion-card${isDone ? ' matched' : ''}${isActiveCard ? ' selected' : ''}${variantClass}`}
      style={{
        ...(isDone ? { '--matched-team-color': matchedColor } : undefined),
        visibility: isActiveCard && isFullscreen ? 'hidden' : 'visible',
        cursor: canSelect ? 'pointer' : 'default',
      }}
      initial={{ opacity: 0, scale: 1 }}
      animate={{ opacity: 1, scale: isDone ? 0.8 : 1 }}
      transition={{ delay: index * 0.05, duration: isDone ? 0.4 : 0.3 }}
      onClick={() => canSelect && onSelect && onSelect(card.id)}
    >
      {/* framer-motion pilote le flip 3D (la classe CSS .flipped n'est pas utilisée) */}
      <motion.div
        className="memory-card-inner"
        animate={{ rotateY: flippable && flipped ? 180 : 0 }}
        transition={{ duration: flippable ? 0.5 : 0 }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div className="memory-card-front">
          <span className="memotion-card-check">✓</span>
          {winnerTeam ? (
            <span className="memotion-card-winner">{winnerTeam}</span>
          ) : (
            <span className="memotion-card-nowinner">–</span>
          )}
        </div>
        <div className="memory-card-back">
          {card.coord ? (
            <>
              <div className="memotion-card-header" />
              <div className="memotion-card-body">
                <span className="memotion-card-coord">{card.coord}</span>
              </div>
              <div className="memotion-card-footer" />
            </>
          ) : (
            <>
              <div className="memotion-card-header">
                <span className="memotion-card-title">{card.title}</span>
              </div>
              <div className="memotion-card-body">
                {card.image && (
                  <img src={card.image} alt="" className="memotion-card-img" />
                )}
              </div>
              <div className="memotion-card-footer">
                <span className="memotion-card-stars">{card.footer}</span>
                {isDone && winnerTeam && (
                  <span className="memotion-card-done-team">{winnerTeam}</span>
                )}
              </div>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
