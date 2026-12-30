import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import useIntrusVerdictHold from './useIntrusVerdictHold'

const R = (SEQ, ID = 'a') => ({ SEQ, ID, RESULT: 'GOOD', TEAM: 'Rouge', POINTS: 1 })

describe('useIntrusVerdictHold (§5.7, rév. 8)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('SEQ déjà présent au montage : rien à conserver', () => {
    const { result } = renderHook(({ l }) => useIntrusVerdictHold(l), { initialProps: { l: R(3) } })
    expect(result.current).toBeNull()
  })
  it('nouveau SEQ : verdict conservé 1,5 s puis relâché', () => {
    const { result, rerender } = renderHook(({ l }) => useIntrusVerdictHold(l), { initialProps: { l: R(0) } })
    rerender({ l: R(1) })
    expect(result.current?.SEQ).toBe(1)
    act(() => { vi.advanceTimersByTime(1400) })
    expect(result.current?.SEQ).toBe(1)
    act(() => { vi.advanceTimersByTime(200) })
    expect(result.current).toBeNull()
  })
  it('2 sélections de suite sans pause : le nouveau SEQ remplace le précédent et repart pour 1,5 s', () => {
    const { result, rerender } = renderHook(({ l }) => useIntrusVerdictHold(l), { initialProps: { l: R(0) } })
    rerender({ l: R(1, 'a') })
    act(() => { vi.advanceTimersByTime(500) })
    rerender({ l: R(2, 'b') })
    expect(result.current?.ID).toBe('b')
    act(() => { vi.advanceTimersByTime(1400) })
    expect(result.current?.ID).toBe('b')
    act(() => { vi.advanceTimersByTime(200) })
    expect(result.current).toBeNull()
  })
})
