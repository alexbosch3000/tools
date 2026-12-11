// Tests of the French display formats.
import { describe, expect, it } from 'vitest'
import { formatArc, formatNumber, formatPosition, roman } from './format'

describe('formatNumber', () => {
  it('uses the French decimal comma and an explicit sign on request', () => {
    expect(formatNumber(1.01949, 3, true)).toBe('+1,019')
    expect(formatNumber(-0.02, 3, true)).toBe('-0,020')
    expect(formatNumber(0, 1, true)).toBe('0,0')
    expect(formatNumber(0.5, 2)).toBe('0,50')
  })
})

describe('position formats', () => {
  it('formats a longitude in its sign', () => {
    expect(formatPosition(135.5)).toBe('15°30\' ♌︎ Lion')
  })
  it('formats arcs and house numbers', () => {
    expect(formatArc(2.125)).toBe('2°08\'')
    expect(roman(12)).toBe('XII')
  })
})
