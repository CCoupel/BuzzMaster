/**
 * Règles et (dé)sérialisation du formulaire INTRUS (contrat intrus.md §3, §3.1–3.3).
 * Pures, sans React : l'éditeur s'en sert pour le chargement, les contrôles
 * en amont (le serveur fait foi) et la construction du multipart.
 */
import { IMAGE_MAX_BYTES } from '../../utils/imageResize'

export const INTRUS_MIN_ITEMS = 4
export const INTRUS_MAX_ITEMS = 12
export const INTRUS_TEXT_MAX = 40
export const INTRUS_MEMORIZE_MIN = 3 // 0 = pas de mémorisation (cycle 3, A4) ; sinon 3 à 120
export const INTRUS_MEMORIZE_MAX = 120
export const INTRUS_MEMORIZE_DEFAULT = 10
export const INTRUS_TIME_MAX = 3600
export const INTRUS_PENALTY_MIN = -100

let keySeq = 0
/** Une ligne de proposition : image = null | url conservée (string) | File à envoyer. */
export function newIntrusItem(over = {}) {
  keySeq += 1
  return { key: `it${keySeq}`, id: '', text: '', image: null, wrong: false, ...over }
}

export function defaultIntrusFields() {
  return {
    intrusItems: [newIntrusItem(), newIntrusItem(), newIntrusItem(), newIntrusItem()],
    intrusMode: 'SOLO',
    intrusDisplay: 'VISIBLE',
    intrusMemorizeDuration: String(INTRUS_MEMORIZE_DEFAULT),
    intrusSuddenDeath: false,
    intrusReset: false,
    intrusWrongPenalty: '0',
  }
}

/** Champs du formulaire depuis une question enregistrée. */
export function loadIntrusFields(question) {
  const wrong = new Set(Array.isArray(question?.INTRUS_WRONG) ? question.INTRUS_WRONG : [])
  const items = Array.isArray(question?.INTRUS_ITEMS) ? question.INTRUS_ITEMS : []
  const mode = ['SOLO', 'CHACUN_SON_TOUR', 'TANT_QUE_JE_GAGNE'].includes(question?.INTRUS_MODE) ? question.INTRUS_MODE : 'SOLO'
  return {
    intrusItems: items.length
      ? items.map(it => newIntrusItem({ id: it.ID || '', text: it.TEXT || '', image: it.IMAGE || null, wrong: wrong.has(it.ID) }))
      : defaultIntrusFields().intrusItems,
    intrusMode: mode,
    intrusDisplay: question?.INTRUS_DISPLAY === 'HIDDEN' ? 'HIDDEN' : 'VISIBLE',
    // Durée 0 = pas de mémorisation (champ omis par le serveur) : en face cachée, absent se relit 0 ; en face visible, défaut 10
    intrusMemorizeDuration: String(question?.INTRUS_DISPLAY === 'HIDDEN' ? (question?.INTRUS_MEMORIZE_DURATION || 0) : (question?.INTRUS_MEMORIZE_DURATION || INTRUS_MEMORIZE_DEFAULT)),
    intrusSuddenDeath: question?.INTRUS_SUDDEN_DEATH === true,
    intrusReset: mode === 'TANT_QUE_JE_GAGNE' && question?.INTRUS_RESET === true,
    intrusWrongPenalty: String(question?.INTRUS_WRONG_PENALTY || 0),
  }
}

/** Comparaison sans casse ni accents, après trim (miroir du contrôle serveur, qui fait foi). */
export const foldText = (s) => String(s ?? '').trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Propositions saisies (texte non vide) — les lignes vides sont ignorées à l'enregistrement. */
export const filledItems = (values) => (values.intrusItems || []).filter(it => it.text.trim() !== '')

export function duplicateKeys(values) {
  const seen = new Map()
  const dup = new Set()
  filledItems(values).forEach(it => {
    const f = foldText(it.text)
    if (seen.has(f)) { dup.add(it.key); dup.add(seen.get(f)) } else seen.set(f, it.key)
  })
  return dup
}

export function intrusCounts(values) {
  const items = filledItems(values)
  const wrong = items.filter(i => i.wrong).length
  return {
    total: items.length,
    wrong,
    good: items.length - wrong,
    images: items.filter(i => i.image).length,
  }
}

export const validWrongPenalty = (v) => /^-?\d+$/.test(String(v ?? '').trim()) && Number(v) >= INTRUS_PENALTY_MIN && Number(v) <= 0
export const validIntrusTime = (v) => /^\d+$/.test(String(v ?? '').trim()) && Number(v) <= INTRUS_TIME_MAX
export const validMemorize = (v) => /^\d+$/.test(String(v ?? '').trim()) && (Number(v) === 0 || (Number(v) >= INTRUS_MEMORIZE_MIN && Number(v) <= INTRUS_MEMORIZE_MAX))

/**
 * Contrôles en amont (le serveur reste l'unique autorité, §3.1) : message du premier problème, null si prêt.
 * Préfixé `INTRUS_CLIENT` pour être routé vers l'éditeur comme un refus serveur (cycle 3, A3 : plus de refus muet).
 */
export function intrusProblem(values) {
  const c = intrusCounts(values)
  if (c.total < INTRUS_MIN_ITEMS || c.total > INTRUS_MAX_ITEMS) return `INTRUS_CLIENT: ${INTRUS_MIN_ITEMS} à ${INTRUS_MAX_ITEMS} propositions requises (${c.total} saisie${c.total > 1 ? 's' : ''}).`
  if (c.good < 1 || c.wrong < 1) return 'INTRUS_CLIENT: il faut au moins une bonne réponse et un intrus.'
  if (filledItems(values).some(i => i.text.trim().length > INTRUS_TEXT_MAX)) return `INTRUS_CLIENT: une proposition dépasse ${INTRUS_TEXT_MAX} caractères.`
  if (duplicateKeys(values).size > 0) return 'INTRUS_CLIENT: deux propositions identiques (sans tenir compte de la casse ni des accents).'
  if (values.intrusDisplay === 'HIDDEN' && !validMemorize(values.intrusMemorizeDuration)) return `INTRUS_CLIENT: durée de mémorisation : 0 (aucune) ou ${INTRUS_MEMORIZE_MIN} à ${INTRUS_MEMORIZE_MAX} secondes.`
  if (!validIntrusTime(values.time)) return `INTRUS_CLIENT: chronomètre : entier de 0 à ${INTRUS_TIME_MAX} secondes.`
  if (!values.intrusReset && !validWrongPenalty(values.intrusWrongPenalty)) return `INTRUS_CLIENT: pénalité : entier de ${INTRUS_PENALTY_MIN} à 0.`
  if (filledItems(values).some(i => i.image instanceof File && i.image.size > IMAGE_MAX_BYTES)) return 'INTRUS_CLIENT: une image dépasse 2 Mo.'
  return null
}

export const isIntrusReady = (values) => intrusProblem(values) === null

/** Ajoute les champs INTRUS au multipart de `POST /questions` (§3.2, §3.3). `TIME` et `points` restent les champs génériques. */
export function appendIntrusFormData(data, values) {
  const items = filledItems(values)
  data.append('intrus_items', JSON.stringify(items.map(it => {
    const o = { TEXT: it.text.trim() }
    if (it.id) o.ID = it.id
    if (typeof it.image === 'string' && it.image) o.IMAGE = it.image
    return o
  })))
  data.append('intrus_wrong', JSON.stringify(items.map((it, i) => (it.wrong ? i : -1)).filter(i => i >= 0)))
  data.append('intrus_mode', values.intrusMode)
  data.append('intrus_display', values.intrusDisplay)
  if (values.intrusDisplay === 'HIDDEN') data.append('intrus_memorize_duration', String(Number(values.intrusMemorizeDuration) || 0))
  data.append('intrus_sudden_death', values.intrusSuddenDeath ? 'true' : 'false')
  const reset = values.intrusMode === 'TANT_QUE_JE_GAGNE' && values.intrusReset === true
  data.append('intrus_reset', reset ? 'true' : 'false')
  data.append('intrus_wrong_penalty', reset ? '0' : String(Number(values.intrusWrongPenalty) || 0))
  items.forEach((it, i) => {
    if (it.image instanceof File) data.append(`intrus_item_image_${i}`, it.image)
  })
}

/** Ligne fautive d'après un refus serveur « CODE: message » (1-based dans le message), sinon null. */
export function refusalRow(error) {
  const m = /(?:ligne|proposition|item|#)\s*(\d+)/i.exec(String(error || ''))
  return m ? Number(m[1]) - 1 : null
}
