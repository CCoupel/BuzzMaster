/**
 * IntrusEditor — section d'édition d'une question de type INTRUS (v14.0.0, #332,
 * maquette M2 retenue A « liste à bascule par ligne + aperçu de la grille »,
 * contrat intrus.md §3).
 *
 * Composant contrôlé : l'état vit dans le formulaire de QuestionsPage
 * (`values`, `onChange(champ, valeur)`). Les règles de validation n'existent
 * qu'à une seule implémentation, côté serveur : l'éditeur contrôle en amont
 * (bornes, doublons) pour guider la saisie et affiche le refus du serveur
 * (`error`, « CODE: message ») sur la ligne fautive, sans jamais faire foi.
 *
 * L'aperçu de la grille réutilise le système de cards de MEMOTION
 * (`MotionCardGrid`, colonnes via `utils/motionGrid.js`) : aucun composant de
 * grille propre à INTRUS.
 *
 * Props : values (formData : type, time, points, intrus*), onChange(field, value),
 * error (string | null), disabled.
 */
import { useEffect, useRef, useState } from 'react'
import MotionCardGrid from '../cards/MotionCardGrid'
import { resizeImage, IMAGE_ACCEPT, IMAGE_MAX_BYTES } from '../../utils/imageResize'
import {
  INTRUS_MIN_ITEMS, INTRUS_MAX_ITEMS, INTRUS_TEXT_MAX, INTRUS_MEMORIZE_MIN, INTRUS_MEMORIZE_MAX,
  INTRUS_TIME_MAX, INTRUS_PENALTY_MIN,
  newIntrusItem, filledItems, duplicateKeys, intrusCounts, refusalRow,
  validMemorize, validIntrusTime, validWrongPenalty,
} from './intrusForm'
import './IntrusEditor.css'

const MODES = [
  { value: 'SOLO', label: 'SOLO', desc: 'Une équipe joue seule' },
  { value: 'CHACUN_SON_TOUR', label: 'CHACUN SON TOUR', desc: 'La main passe après chaque proposition (bonne ou intrus)' },
  { value: 'TANT_QUE_JE_GAGNE', label: 'TANT QUE JE GAGNE', desc: 'Garde la main tant que la réponse est bonne' },
]
const DISPLAYS = [
  { value: 'VISIBLE', label: '👁 FACE VISIBLE', desc: 'Les propositions restent lisibles pendant toute la manche ; la card désignée révèle aussitôt sa nature.' },
  { value: 'HIDDEN', label: '🂠 FACE CACHÉE', desc: 'Les propositions sont montrées pendant la mémorisation, puis retournées (coordonnées au dos) ; une card se retourne quand on la désigne.' },
]

// Vignette d'une proposition : URL conservée ou aperçu local d'un fichier choisi.
function useThumbUrls(items) {
  const files = items.map(i => i.image).filter(img => img instanceof File)
  const cache = useRef(new Map()) // File → URL d'aperçu, créée une fois par fichier
  files.forEach(f => { if (!cache.current.has(f)) cache.current.set(f, URL.createObjectURL(f)) })
  // Libère les aperçus des fichiers retirés (à chaque rendu : pas de dépendances variables)
  useEffect(() => {
    cache.current.forEach((url, f) => { if (!files.includes(f)) { URL.revokeObjectURL(url); cache.current.delete(f) } })
  })
  useEffect(() => () => { cache.current.forEach(url => URL.revokeObjectURL(url)); cache.current.clear() }, [])
  return (img) => (img instanceof File ? cache.current.get(img) : (img || ''))
}

export default function IntrusEditor({ values, onChange, error = null, disabled = false }) {
  const items = values.intrusItems || []
  const [imageError, setImageError] = useState({}) // key → message
  const thumbUrl = useThumbUrls(items)
  const counts = intrusCounts(values)
  const dups = duplicateKeys(values)
  const filled = filledItems(values)
  const errRow = refusalRow(error)
  const errKey = errRow !== null && filled[errRow] ? filled[errRow].key : null
  const isTqjg = values.intrusMode === 'TANT_QUE_JE_GAGNE'
  const hidden = values.intrusDisplay === 'HIDDEN'
  const reset = isTqjg && values.intrusReset === true

  const setItems = (next) => onChange('intrusItems', next)
  const patch = (key, p) => setItems(items.map(it => (it.key === key ? { ...it, ...p } : it)))
  const addItem = () => { if (items.length < INTRUS_MAX_ITEMS) setItems([...items, newIntrusItem()]) }
  const removeItem = (key) => setItems(items.filter(it => it.key !== key))

  const setMode = (mode) => {
    onChange('intrusMode', mode)
    // P11bis : la RAZ n'existe qu'en « Tant que je gagne » — décochée si le mode change.
    if (mode !== 'TANT_QUE_JE_GAGNE' && values.intrusReset) onChange('intrusReset', false)
  }

  const pickImage = async (key, file) => {
    if (!file) return
    const out = await resizeImage(file)
    if (out.size > IMAGE_MAX_BYTES) {
      setImageError(prev => ({ ...prev, [key]: 'Image trop lourde (2 Mo au plus).' }))
      return
    }
    setImageError(prev => { const n = { ...prev }; delete n[key]; return n })
    patch(key, { image: out })
  }

  // Aperçu TV : mêmes cards et mêmes colonnes que la grille de jeu (propositions saisies, avant mélange).
  const previewCards = filled.map(it => ({
    id: it.key, title: it.text.trim(), image: thumbUrl(it.image), footer: it.wrong ? '✗' : '',
    state: 'UNPLAYED', teamColor: null, teamLabel: '', coord: '',
  }))

  const rowMessage = (it) => {
    if (imageError[it.key]) return imageError[it.key]
    if (it.key === errKey) return String(error)
    if (dups.has(it.key)) return 'Doublon : cette proposition existe déjà (sans tenir compte de la casse ni des accents).'
    return null
  }
  const generalError = error && errKey === null ? String(error).replace(/^INTRUS_CLIENT:\s*/, '') : null

  return (
    <div className="intrus-editor">
      {/* Refus (serveur ou contrôle en amont) non rattaché à une ligne : en tête, toujours visible */}
      {generalError && <p className="intrus-general-err" role="alert">⚠ {generalError}</p>}
      <div className="intrus-section">
        <h4>Propositions <small>(4 à 12 · au moins 1 bonne réponse et 1 intrus · {INTRUS_TEXT_MAX} caractères max · image facultative)</small></h4>
        <div className="intrus-items">
          {items.map((it, idx) => {
            const msg = rowMessage(it)
            const url = thumbUrl(it.image)
            return (
              <div key={it.key} className="intrus-item-wrap">
                <div className="intrus-item">
                  <span className="intrus-item-n">{idx + 1}</span>
                  {url ? (
                    <span className="intrus-thumb" title="Image de la proposition">
                      <img src={url} alt="" />
                      <button type="button" className="intrus-thumb-remove" aria-label={`Retirer l'image de la proposition ${idx + 1}`}
                        onClick={() => patch(it.key, { image: null })}>✕</button>
                    </span>
                  ) : (
                    <label className="intrus-addimg" title="Ajouter une image (facultatif)">
                      🖼 +
                      <input type="file" accept={IMAGE_ACCEPT} aria-label={`Image de la proposition ${idx + 1}`}
                        onChange={(e) => { pickImage(it.key, e.target.files?.[0]); e.target.value = '' }} />
                    </label>
                  )}
                  <input
                    type="text"
                    className={`intrus-item-text${msg ? ' err' : ''}`}
                    value={it.text}
                    maxLength={INTRUS_TEXT_MAX}
                    placeholder="Proposition"
                    aria-label={`Proposition ${idx + 1}`}
                    aria-invalid={!!msg}
                    disabled={disabled}
                    onChange={(e) => patch(it.key, { text: e.target.value })}
                  />
                  <span className="intrus-toggle" role="group" aria-label={`Nature de la proposition ${idx + 1}`}>
                    <button type="button" className={`good${!it.wrong ? ' on' : ''}`} aria-pressed={!it.wrong} onClick={() => patch(it.key, { wrong: false })}>✓ Bonne</button>
                    <button type="button" className={`wrong${it.wrong ? ' on' : ''}`} aria-pressed={it.wrong} onClick={() => patch(it.key, { wrong: true })}>✗ Intrus</button>
                  </span>
                  <button type="button" className="intrus-del" aria-label={`Supprimer la proposition ${idx + 1}`}
                    disabled={items.length <= 1} onClick={() => removeItem(it.key)}>🗑</button>
                </div>
                {msg && <p className="intrus-row-err" role="alert">{msg}</p>}
              </div>
            )
          })}
        </div>
        <button type="button" className="intrus-add" onClick={addItem} disabled={items.length >= INTRUS_MAX_ITEMS}>＋ Ajouter une proposition</button>

        <div className="intrus-counts" aria-live="polite">
          <span className="g">{counts.good} bonne{counts.good > 1 ? 's' : ''} réponse{counts.good > 1 ? 's' : ''}</span>
          <span className="w">{counts.wrong} intrus</span>
          <span className={counts.total < INTRUS_MIN_ITEMS || counts.total > INTRUS_MAX_ITEMS ? 'bad' : ''}>{counts.total} / {INTRUS_MAX_ITEMS} propositions</span>
          <span>{counts.images} image{counts.images > 1 ? 's' : ''}</span>
        </div>
        <p className="intrus-note">
          🖼 Image facultative par proposition (png, jpg, webp, gif, svg — réduite à 1280 px avant l'envoi, 2 Mo max). Le texte reste
          obligatoire : il s'affiche sous l'image. Les images sont publiques (TV, tablettes) : elles ne doivent pas trahir le verdict.
        </p>

        {previewCards.length > 0 && (
          <>
            <div className="intrus-preview-label">Aperçu de la grille TV (propositions saisies, avant mélange)</div>
            <div className="intrus-preview">
              <MotionCardGrid cards={previewCards} selectedId={null} canSelect={false} />
            </div>
          </>
        )}
      </div>

      <div className="intrus-section">
        <h4>Déroulé</h4>
        <div className="memory-mode-selector">
          <label>Mode de jeu</label>
          <div className="memory-mode-options">
            {MODES.map(mode => (
              <label key={mode.value} className="memory-mode-option">
                <input type="radio" name="intrusMode" value={mode.value} checked={values.intrusMode === mode.value}
                  onChange={() => setMode(mode.value)} />
                <span className="memory-mode-label"><strong>{mode.label}</strong><small>{mode.desc}</small></span>
              </label>
            ))}
          </div>
        </div>
        <div className="memory-mode-selector">
          <label>Affichage des propositions</label>
          <div className="memory-mode-options">
            {DISPLAYS.map(d => (
              <label key={d.value} className="memory-mode-option">
                <input type="radio" name="intrusDisplay" value={d.value} checked={values.intrusDisplay === d.value}
                  onChange={() => onChange('intrusDisplay', d.value)} />
                <span className="memory-mode-label"><strong>{d.label}</strong><small>{d.desc}</small></span>
              </label>
            ))}
          </div>
        </div>
        {hidden && (
          <div className="intrus-field">
            <label htmlFor="intrus-memorize">Durée de mémorisation (face cachée : 0 = aucune, ou {INTRUS_MEMORIZE_MIN} à {INTRUS_MEMORIZE_MAX} s)</label>
            <input id="intrus-memorize" type="number" min={0} max={INTRUS_MEMORIZE_MAX}
              value={values.intrusMemorizeDuration}
              aria-invalid={!validMemorize(values.intrusMemorizeDuration)}
              onChange={(e) => onChange('intrusMemorizeDuration', e.target.value)} />
            {!validMemorize(values.intrusMemorizeDuration) && <p className="intrus-row-err" role="alert">0 (aucune mémorisation) ou {INTRUS_MEMORIZE_MIN} à {INTRUS_MEMORIZE_MAX}.</p>}
          </div>
        )}

        <label className="intrus-opt">
          <input type="checkbox" checked={values.intrusSuddenDeath === true} onChange={(e) => onChange('intrusSuddenDeath', e.target.checked)} />
          <span><b>Mort subite</b><small>Un intrus élimine l'équipe (en SOLO : fin de la manche).</small></span>
        </label>
        <label className={`intrus-opt${isTqjg ? '' : ' dis'}`}>
          <input type="checkbox" checked={reset} disabled={!isTqjg} onChange={(e) => onChange('intrusReset', e.target.checked)} />
          <span>
            <b>RAZ — course à la série</b>
            <small>
              À chaque changement d'équipe, toute la grille est remise en jeu (face cachée : tout se referme). Chaque équipe joue pour sa
              meilleure série (MAX) ; celle qui sélectionne toutes les bonnes réponses gagne.
              {!isTqjg && ' Disponible seulement en mode « Tant que je gagne ».'}
            </small>
          </span>
        </label>

        <div className="intrus-row">
          <div className="intrus-field">
            <label htmlFor="intrus-points">Points par bonne réponse</label>
            <input id="intrus-points" type="number" min="1" max="100" value={values.points}
              onChange={(e) => onChange('points', e.target.value)} />
          </div>
          <div className="intrus-field">
            <label htmlFor="intrus-penalty">Pénalité par intrus ({INTRUS_PENALTY_MIN} à 0, 0 = aucune{reset ? ' ; ignorée avec la RAZ' : ''})</label>
            <input id="intrus-penalty" type="number" min={INTRUS_PENALTY_MIN} max="0" value={reset ? 0 : values.intrusWrongPenalty}
              disabled={reset}
              aria-invalid={!reset && !validWrongPenalty(values.intrusWrongPenalty)}
              onChange={(e) => onChange('intrusWrongPenalty', e.target.value)} />
          </div>
          <div className="intrus-field">
            <label htmlFor="intrus-time">Chronomètre de manche (secondes, 0 = sans)</label>
            <input id="intrus-time" type="number" min="0" max={INTRUS_TIME_MAX} value={values.time}
              aria-invalid={!validIntrusTime(values.time)}
              onChange={(e) => onChange('time', e.target.value)} />
          </div>
        </div>
        <p className="intrus-note">
          Le verdict est immédiat : une card désignée révèle aussitôt sa nature (points, pénalité, élimination), l'animateur appuie ensuite
          sur « Continuer ».
        </p>
      </div>
    </div>
  )
}
