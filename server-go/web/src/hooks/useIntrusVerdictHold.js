import { useEffect, useRef, useState } from 'react'

export const INTRUS_VERDICT_HOLD_MS = 1500

/**
 * Affichage minimal du verdict (contrat intrus.md §5.7, rév. 8) : purement visuel, ne bloque aucune saisie.
 * Renvoie `INTRUS_LAST_RESULT` pendant 1,5 s après l'arrivée d'un nouveau `SEQ` (null sinon) ; un nouveau
 * `SEQ` interrompt le précédent. Un `SEQ` déjà présent au montage n'est pas rejoué.
 */
export default function useIntrusVerdictHold(last, ms = INTRUS_VERDICT_HOLD_MS) {
  const seq = last?.SEQ || 0
  const seen = useRef(seq)
  const [held, setHeld] = useState(null)
  if (seq !== seen.current) {
    seen.current = seq
    setHeld(seq > 0 ? last : null) // pendant le rendu : pas d'image intermédiaire sans verdict
  }
  useEffect(() => {
    if (!held) return undefined
    const t = setTimeout(() => setHeld(null), ms)
    return () => clearTimeout(t)
  }, [held, ms])
  return held
}
