import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AIGenerateModal from './AIGenerateModal'
import { GENERABLE_TYPES, QUESTION_TYPES } from '../utils/questionTypeMeta'

// #334 (LOT-3, v14.0.0) — génération IA des questions INTRUS, côté modale. Source : contracts/intrus.md §11.1 / §11.6.
// Complète AIGenerateModal.test.jsx (existant, non modifié ici) : ce fichier ne couvre que ce que l'INTRUS ajoute.

const CATEGORIES = [{ key: 'ENTERTAINMENT', name: 'Divertissement', color: '#ec4899' }]

function renderModal() {
  return render(
    <MemoryRouter>
      <AIGenerateModal
        onClose={vi.fn()} apiKeyConfigured provider="anthropic" categories={CATEGORIES}
        quizTheme="Capitales" quizPopulations={['Adulte (18-64 ans)']} quizDifficulties={['Moyen']}
        quizLanguage="Français" quizObjectives="" hasUnsavedQuizChanges={false} questions={{}} aiJob={null}
        onCancelGeneration={vi.fn()} onGenerated={vi.fn()} onNavigateToQuizSettings={vi.fn()}
      />
    </MemoryRouter>
  )
}

const percents = c => Array.from(c.querySelectorAll('.ai-distribution-pct')).map(e => e.textContent)
const sliders = c => Array.from(c.querySelectorAll('input[type="range"]'))
const submitBody = async () => {
  fireEvent.click(screen.getByText('Divertissement'))
  fireEvent.click(screen.getByText('✨ Générer'))
  await waitFor(() => expect(global.fetch).toHaveBeenCalled())
  return JSON.parse(global.fetch.mock.calls[0][1].body)
}

describe('#334 — GENERABLE_TYPES et libellé', () => {
  it('contient INTRUS, et toujours pas RAFALE, ENTRACTE, ROUE, PICTO, RAFALE_PICTO', () => {
    const keys = GENERABLE_TYPES.map(t => t.key)
    expect(keys).toContain('INTRUS')
    for (const k of ['RAFALE', 'ENTRACTE', 'ROUE', 'PICTO', 'RAFALE_PICTO']) expect(keys).not.toContain(k)
  })
  it('reprend le libellé et l\'icône de QUESTION_TYPES', () => {
    const g = GENERABLE_TYPES.find(t => t.key === 'INTRUS')
    const q = QUESTION_TYPES.find(t => t.key === 'INTRUS')
    expect(g.label).toBe('Intrus')
    expect(g.icon).toBe('🕵️')
    expect(g).toEqual(q)
  })
  it('MEMOTION_PLUS ne fuit toujours pas dans QUESTION_TYPES', () => {
    expect(QUESTION_TYPES.some(t => t.key === 'MEMOTION_PLUS')).toBe(false)
  })
})

describe('#334 — ligne « Intrus » de la répartition', () => {
  afterEach(() => vi.clearAllMocks())

  it('est affichée, décochée, à 0 %, curseur désactivé', () => {
    const { container } = renderModal()
    expect(screen.getByText(/Intrus/)).toBeTruthy()
    expect(screen.getByLabelText('Activer Intrus').checked).toBe(false)
    expect(percents(container).at(-1)).toBe('0%')
    expect(sliders(container).at(-1)).toBeDisabled()
  })

  it('ne modifie pas la répartition par défaut des autres types (40/40/20)', () => {
    const { container } = renderModal()
    expect(percents(container).slice(0, 3)).toEqual(['40%', '40%', '20%'])
  })

  it('cocher la ligne l\'active à 20 % et rééquilibre les autres types', () => {
    const { container } = renderModal()
    fireEvent.click(screen.getByLabelText('Activer Intrus'))
    expect(screen.getByLabelText('Activer Intrus').checked).toBe(true)
    expect(percents(container).at(-1)).toBe('20%')
    expect(sliders(container).at(-1)).not.toBeDisabled()
    const total = percents(container).reduce((s, p) => s + parseInt(p, 10), 0)
    expect(total).toBe(100)
  })

  it('décocher la ligne redonne sa part aux autres et la remet à 0 %', () => {
    const { container } = renderModal()
    fireEvent.click(screen.getByLabelText('Activer Intrus'))
    fireEvent.click(screen.getByLabelText('Activer Intrus'))
    expect(percents(container).at(-1)).toBe('0%')
    expect(percents(container).reduce((s, p) => s + parseInt(p, 10), 0)).toBe(100)
  })
})

describe('#334 — payload de soumission', () => {
  afterEach(() => vi.clearAllMocks())

  it('envoie INTRUS: 0 par défaut (un job existant n\'en génère pas)', async () => {
    global.fetch = vi.fn(() => new Promise(() => {}))
    renderModal()
    const body = await submitBody()
    expect(body.distribution.INTRUS).toBe(0)
  })

  it('envoie INTRUS > 0 une fois la ligne cochée', async () => {
    global.fetch = vi.fn(() => new Promise(() => {}))
    renderModal()
    fireEvent.click(screen.getByLabelText('Activer Intrus'))
    const body = await submitBody()
    expect(body.distribution.INTRUS).toBe(20)
    expect(Object.values(body.distribution).reduce((a, b) => a + b, 0)).toBe(100)
  })
})
