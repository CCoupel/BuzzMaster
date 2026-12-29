/**
 * imageResize — réduction côté navigateur des images de propositions INTRUS
 * avant l'envoi (contrat intrus.md §3.3 **[planner]**) : png / jpg / webp
 * ramenés à 1280 px au plus grand côté, ré-encodés (WebP pour png/webp afin de
 * garder la transparence, JPEG sinon) à la qualité 0,85. SVG et GIF sont
 * envoyés tels quels. Une image déjà petite n'est pas ré-encodée.
 */
export const IMAGE_MAX_SIDE = 1280
export const IMAGE_QUALITY = 0.85
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024
export const IMAGE_ACCEPT = '.png,.jpg,.jpeg,.gif,.webp,.svg,image/png,image/jpeg,image/gif,image/webp,image/svg+xml'

const RESIZABLE = ['image/png', 'image/jpeg', 'image/webp']

/** Dimensions cibles (plus grand côté ≤ max), ratio conservé. */
export function fitWithin(width, height, max = IMAGE_MAX_SIDE) {
  const side = Math.max(width, height)
  if (side <= max) return { width, height, scaled: false }
  const k = max / side
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)), scaled: true }
}

function loadBitmap(file) {
  if (typeof createImageBitmap === 'function') return createImageBitmap(file)
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e) }
    img.src = url
  })
}

/**
 * @param {File} file
 * @returns {Promise<File>} le fichier à envoyer (l'original si rien à faire ou en cas d'échec)
 */
export async function resizeImage(file) {
  if (!file || !RESIZABLE.includes(file.type)) return file
  try {
    const bmp = await loadBitmap(file)
    const w = bmp.width || bmp.naturalWidth
    const h = bmp.height || bmp.naturalHeight
    const { width, height, scaled } = fitWithin(w, h)
    if (!scaled && file.size <= IMAGE_MAX_BYTES) return file
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d').drawImage(bmp, 0, 0, width, height)
    if (typeof bmp.close === 'function') bmp.close()
    const outType = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp'
    const blob = await new Promise(resolve => canvas.toBlob(resolve, outType, IMAGE_QUALITY))
    if (!blob || blob.type !== outType) return file
    if (blob.size >= file.size && !scaled) return file
    const ext = outType === 'image/jpeg' ? 'jpg' : 'webp'
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.' + ext, { type: outType })
  } catch {
    return file
  }
}
