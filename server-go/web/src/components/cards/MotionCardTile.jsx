import { motion } from 'framer-motion'
import './IntrusCardFaces.css'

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
  // INTRUS (v14.0.0, #332) — card à faces : `card.face` renseigné par utils/intrusCardsView.js.
  // Dos à coordonnées / face lisible / face de verdict, retournement sur place (jamais de zoom plein écran).
  if (card.face) {
    const verdict = ['good', 'wrong', 'missgood', 'misswrong'].includes(card.face)
    const target = card.face === 'back' ? 0 : 180
    const mark = { good: '✓ ', wrong: '✗ ', missgood: '', misswrong: '✗ ' }[card.face] || ''
    return (
      <motion.div
        ref={el => { if (cardRef) cardRef(el, card.id) }}
        className={`memory-card memotion-card memotion-card-variant-intrus${card.id === selectedId ? ' intrus-selected' : ''}`}
        style={{
          ...(card.teamColor ? { '--intrus-team-color': card.teamColor } : undefined),
          cursor: canSelect ? 'pointer' : 'default',
        }}
        initial={{ opacity: 0, scale: 1 }}
        animate={{ opacity: 1, scale: verdict ? 0.9 : 1 }}
        transition={{ delay: index * 0.05, duration: 0.3 }}
        onClick={() => canSelect && onSelect && onSelect(card.id)}
      >
        <motion.div
          className="memory-card-inner"
          initial={{ rotateY: target }}
          animate={{ rotateY: target }}
          transition={{ duration: 0.5 }}
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div className={`memory-card-front intrus-face intrus-face-${card.face}${card.image ? ' intrus-face-img' : ''}`}>
            {card.image && (
              <div className="intrus-face-media"><img src={card.image} alt="" /></div>
            )}
            <div className="intrus-face-label">
              <span className="intrus-face-text">{mark}{card.title}</span>
            </div>
            {card.footer && <span className="intrus-face-tag">{card.footer}</span>}
            {card.isKey && card.face === 'text' && <span className="intrus-face-key" aria-hidden="true">✗</span>}
          </div>
          <div className="memory-card-back intrus-dos">
            <span className="memotion-card-coord">{card.coord}</span>
            {card.isKey && <span className="intrus-face-key" aria-hidden="true">✗ {card.title}</span>}
          </div>
        </motion.div>
      </motion.div>
    )
  }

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
