import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import IntrusEditor from './IntrusEditor'
import { newIntrusItem } from './intrusForm'

// #332 — éditeur INTRUS (maquette M2 = A, contrat intrus.md §3, §3.1).
vi.mock('./IntrusEditor.css', () => ({}))

const item = (text, wrong = false, over = {}) => newIntrusItem({ text, wrong, ...over })
const base = (over = {}) => ({
  intrusItems: [item('Paris'), item('Berlin'), item('Madrid'), item('Sydney', true)],
  intrusMode: 'SOLO', intrusDisplay: 'VISIBLE', intrusMemorizeDuration: '10',
  intrusSuddenDeath: false, intrusReset: false, intrusWrongPenalty: '0', time: '120', points: '2', ...over,
})
const setup = (values, extra = {}) => {
  const onChange = vi.fn()
  const r = render(<IntrusEditor values={values} onChange={onChange} {...extra} />)
  return { onChange, ...r }
}

describe('IntrusEditor — compteurs', () => {
  it('bonnes réponses, intrus, total / 12, images', () => {
    const { container } = setup(base({ intrusItems: [item('A', false, { image: '/x.jpg' }), item('B'), item('C', true), item('D', true), item('  ')] }))
    const t = container.querySelector('.intrus-counts').textContent
    expect(t).toContain('2 bonnes réponses')
    expect(t).toContain('2 intrus')
    expect(t).toContain('4 / 12 propositions')
    expect(t).toContain('1 image')
    expect(t).not.toContain('1 images')
  })
  it('singulier : 1 bonne réponse', () => {
    const { container } = setup(base({ intrusItems: [item('A'), item('B', true)] }))
    expect(container.querySelector('.intrus-counts').textContent).toContain('1 bonne réponse')
  })
  it('total hors bornes marqué « bad »', () => {
    const { container } = setup(base({ intrusItems: [item('A'), item('B', true)] }))
    expect(container.querySelector('.intrus-counts .bad').textContent).toContain('2 / 12')
  })
})

describe('IntrusEditor — lignes', () => {
  it('une ligne par proposition : champ texte limité à 40, bascule Bonne / Intrus (aria-pressed)', () => {
    setup(base())
    const input = screen.getByLabelText('Proposition 1')
    expect(input.getAttribute('maxlength')).toBe('40')
    expect(input.value).toBe('Paris')
    const g4 = within(screen.getByRole('group', { name: 'Nature de la proposition 4' }))
    expect(g4.getByRole('button', { name: '✗ Intrus' }).getAttribute('aria-pressed')).toBe('true')
    expect(g4.getByRole('button', { name: '✓ Bonne' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('saisie, bascule, suppression et ajout appellent onChange(intrusItems, …)', () => {
    const { onChange } = setup(base())
    fireEvent.change(screen.getByLabelText('Proposition 2'), { target: { value: 'Rome' } })
    expect(onChange.mock.calls.at(-1)[0]).toBe('intrusItems')
    expect(onChange.mock.calls.at(-1)[1][1].text).toBe('Rome')
    fireEvent.click(within(screen.getByRole('group', { name: 'Nature de la proposition 1' })).getByRole('button', { name: '✗ Intrus' }))
    expect(onChange.mock.calls.at(-1)[1][0].wrong).toBe(true)
    fireEvent.click(screen.getByLabelText('Supprimer la proposition 3'))
    expect(onChange.mock.calls.at(-1)[1].map(i => i.text)).toEqual(['Paris', 'Berlin', 'Sydney'])
    fireEvent.click(screen.getByRole('button', { name: /Ajouter une proposition/ }))
    expect(onChange.mock.calls.at(-1)[1]).toHaveLength(5)
  })

  it('« Ajouter » désactivé à 12 propositions', () => {
    const items = Array.from({ length: 12 }, (_, i) => item(`P${i}`, i === 0))
    setup(base({ intrusItems: items }))
    expect(screen.getByRole('button', { name: /Ajouter une proposition/ }).disabled).toBe(true)
  })

  it('image conservée : vignette + bouton Retirer qui remet image à null ; sans image : sélecteur de fichier', () => {
    const { onChange } = setup(base({ intrusItems: [item('A', false, { image: '/question/q/a.jpg' }), item('B', true), item('C'), item('D')] }))
    fireEvent.click(screen.getByLabelText("Retirer l'image de la proposition 1"))
    expect(onChange.mock.calls.at(-1)[1][0].image).toBeNull()
    expect(screen.getByLabelText('Image de la proposition 2').type).toBe('file')
    expect(screen.queryByLabelText('Image de la proposition 1')).toBeNull()
  })
})

describe('IntrusEditor — refus du serveur sur la ligne', () => {
  it('« ligne N » : message sous la ligne fautive, champ aria-invalid, aucun message général', () => {
    const { container } = setup(base(), { error: 'INTRUS_ITEM_LENGTH: ligne 2 trop longue' })
    const alerts = screen.getAllByRole('alert')
    expect(alerts).toHaveLength(1)
    expect(alerts[0].textContent).toContain('INTRUS_ITEM_LENGTH')
    expect(alerts[0].closest('.intrus-item-wrap').querySelector('input.intrus-item-text').getAttribute('aria-label')).toBe('Proposition 2')
    expect(screen.getByLabelText('Proposition 2').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Proposition 1').getAttribute('aria-invalid')).toBe('false')
    expect(container.querySelector('.intrus-counts + .intrus-row-err')).toBeNull()
  })
  it('la numérotation des lignes ignore les lignes vides (comme le serveur)', () => {
    setup(base({ intrusItems: [item('A'), item(''), item('C'), item('D', true)] }), { error: 'INTRUS_IMAGE_INVALID: proposition 2' })
    expect(screen.getByRole('alert').closest('.intrus-item-wrap').querySelector('input.intrus-item-text').getAttribute('aria-label')).toBe('Proposition 3') // 2ᵉ proposition remplie = ligne 3
  })
  it('refus sans numéro : message général visible en tête de l\'éditeur (cycle 3, A3)', () => {
    const { container } = setup(base(), { error: 'INTRUS_WRONG_COUNT: au moins un intrus' })
    const m = container.querySelector('.intrus-general-err')
    expect(m.getAttribute('role')).toBe('alert')
    expect(m.textContent).toContain('INTRUS_WRONG_COUNT')
  })
  it('refus du contrôle en amont (préfixe INTRUS_CLIENT) : message affiché sans le préfixe', () => {
    const { container } = setup(base(), { error: 'INTRUS_CLIENT: il faut au moins une bonne réponse et un intrus.' })
    expect(container.querySelector('.intrus-general-err').textContent).toBe('⚠ il faut au moins une bonne réponse et un intrus.')
  })
  it('doublon local : message « Doublon » sur les deux lignes', () => {
    setup(base({ intrusItems: [item('Paris'), item('PARIS'), item('C'), item('D', true)] }))
    const al = screen.getAllByRole('alert')
    expect(al).toHaveLength(2)
    al.forEach(a => expect(a.textContent).toMatch(/^Doublon/))
  })
})

describe('IntrusEditor — options', () => {
  it('modes et affichages : radios nommées, valeur cochée selon values, changement notifié', () => {
    const { onChange, container } = setup(base({ intrusMode: 'CHACUN_SON_TOUR' }))
    const modes = Array.from(container.querySelectorAll('input[name="intrusMode"]'))
    expect(modes.map(r => r.value)).toEqual(['SOLO', 'CHACUN_SON_TOUR', 'TANT_QUE_JE_GAGNE'])
    expect(modes.find(r => r.checked).value).toBe('CHACUN_SON_TOUR')
    const disp = Array.from(container.querySelectorAll('input[name="intrusDisplay"]'))
    expect(disp.map(r => r.value)).toEqual(['VISIBLE', 'HIDDEN'])
    fireEvent.click(disp[1])
    expect(onChange).toHaveBeenCalledWith('intrusDisplay', 'HIDDEN')
  })

  it('mémorisation : champ visible seulement en face cachée, signalé invalide hors 3–120', () => {
    expect(setup(base()).container.querySelector('#intrus-memorize')).toBeNull()
    const { container } = setup(base({ intrusDisplay: 'HIDDEN', intrusMemorizeDuration: '2' }))
    const m = container.querySelector('#intrus-memorize')
    expect(m.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText(/0 \(aucune mémorisation\) ou 3 à 120/)).toBeTruthy()
  })
  it('mémorisation 0 acceptée (pas de mémorisation, A4) ; 1-2 et 121 refusées', () => {
    const { container, unmount } = setup(base({ intrusDisplay: 'HIDDEN', intrusMemorizeDuration: '0' }))
    expect(container.querySelector('#intrus-memorize').getAttribute('aria-invalid')).not.toBe('true')
    unmount()
    for (const v of ['1', '2', '121']) {
      const r = setup(base({ intrusDisplay: 'HIDDEN', intrusMemorizeDuration: v }))
      expect(r.container.querySelector('#intrus-memorize').getAttribute('aria-invalid')).toBe('true')
      r.unmount()
    }
  })

  it('RAZ grisée hors « Tant que je gagne » ; active et cochable en Tant que je gagne', () => {
    for (const mode of ['SOLO', 'CHACUN_SON_TOUR']) {
      const { unmount } = setup(base({ intrusMode: mode }))
      expect(screen.getByLabelText(/RAZ — course à la série/).disabled).toBe(true)
      unmount()
    }
    const { onChange } = setup(base({ intrusMode: 'TANT_QUE_JE_GAGNE' }))
    const raz = screen.getByLabelText(/RAZ — course à la série/)
    expect(raz.disabled).toBe(false)
    fireEvent.click(raz)
    expect(onChange).toHaveBeenCalledWith('intrusReset', true)
  })

  it('changer de mode alors que la RAZ est cochée la décoche (P11bis) ; sans RAZ cochée, aucun appel superflu', () => {
    let r = setup(base({ intrusMode: 'TANT_QUE_JE_GAGNE', intrusReset: true }))
    fireEvent.click(r.container.querySelector('input[name="intrusMode"][value="SOLO"]'))
    expect(r.onChange).toHaveBeenCalledWith('intrusMode', 'SOLO')
    expect(r.onChange).toHaveBeenCalledWith('intrusReset', false)
    r.unmount()
    r = setup(base({ intrusMode: 'SOLO' }))
    fireEvent.click(r.container.querySelector('input[name="intrusMode"][value="CHACUN_SON_TOUR"]'))
    expect(r.onChange).not.toHaveBeenCalledWith('intrusReset', false)
  })

  it('pénalité grisée et affichée 0 avec la RAZ (P12), saisissable sinon ; valeur invalide signalée', () => {
    let r = setup(base({ intrusMode: 'TANT_QUE_JE_GAGNE', intrusReset: true, intrusWrongPenalty: '-5' }))
    let p = r.container.querySelector('#intrus-penalty')
    expect(p.disabled).toBe(true)
    expect(p.value).toBe('0')
    r.unmount()
    r = setup(base({ intrusWrongPenalty: '-5' }))
    p = r.container.querySelector('#intrus-penalty')
    expect(p.disabled).toBe(false)
    expect(p.value).toBe('-5')
    fireEvent.change(p, { target: { value: '-7' } })
    expect(r.onChange).toHaveBeenCalledWith('intrusWrongPenalty', '-7')
    r.unmount()
    r = setup(base({ intrusWrongPenalty: '3' }))
    expect(r.container.querySelector('#intrus-penalty').getAttribute('aria-invalid')).toBe('true')
  })

  it('mort subite, points et chronomètre notifient leur champ ; chrono hors 0–3600 invalide', () => {
    const { onChange, container } = setup(base({ time: '4000' }))
    fireEvent.click(screen.getByLabelText(/Mort subite/))
    expect(onChange).toHaveBeenCalledWith('intrusSuddenDeath', true)
    fireEvent.change(container.querySelector('#intrus-points'), { target: { value: '3' } })
    expect(onChange).toHaveBeenCalledWith('points', '3')
    expect(container.querySelector('#intrus-time').getAttribute('aria-invalid')).toBe('true')
  })
})

describe('IntrusEditor — aperçu de la grille', () => {
  it('une card par proposition saisie (lignes vides écartées), via MotionCardGrid, intrus marqués ✗', () => {
    const { container } = setup(base({ intrusItems: [item('Paris'), item(''), item('Berlin'), item('Madrid'), item('Sydney', true)] }))
    const tiles = container.querySelectorAll('.intrus-preview .memory-grid .memory-card')
    expect(tiles).toHaveLength(4)
    expect(Array.from(tiles).map(t => t.querySelector('.memotion-card-title').textContent)).toEqual(['Paris', 'Berlin', 'Madrid', 'Sydney'])
    expect(tiles[3].querySelector('.memotion-card-stars').textContent).toBe('✗')
    expect(tiles[0].querySelector('.memotion-card-stars').textContent).toBe('')
  })
  it('aucune proposition saisie : pas d\'aperçu', () => {
    const { container } = setup(base({ intrusItems: [item(''), item('')] }))
    expect(container.querySelector('.intrus-preview')).toBeNull()
  })
})
