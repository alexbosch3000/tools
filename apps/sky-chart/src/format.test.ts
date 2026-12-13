// Tests of the French display formats.
import { describe, expect, it } from 'vitest'
import { zodiacPosition } from './astro/angles'
import { formatArc, formatNumber, formatPosition, formatPositionPrecise, pointName, roman } from './format'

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

describe('formatPositionPrecise', () => {
  it('writes the position to the second, truncated like the minutes', () => {
    expect(formatPositionPrecise(144.16133)).toBe(`24°09'40" ${'♌︎'} Lion`)
    expect(formatPositionPrecise(144.16133, false)).toBe(`24°09'40" ${'♌︎'}`)
  })

  it('never rounds into the next sign', () => {
    expect(zodiacPosition(29.99999999)).toEqual({ sign: 0, degree: 29, minute: 59, second: 59 })
    expect(formatPositionPrecise(359.9999999)).toMatch(/^29°59'59" .* Poissons$/)
  })

  it('keeps the minute of the truncated display', () => {
    for (const lon of [0, 12.3456, 199.894, 264.2756, 359.5]) {
      const { minute } = zodiacPosition(lon)
      expect(formatPosition(lon)).toContain(`°${String(minute).padStart(2, '0')}'`)
    }
  })
})

describe('pointName', () => {
  it('names the variant of the node and of Lilith chosen in the settings', () => {
    expect(pointName('node', { nodeType: 'true', lilithType: 'mean' })).toBe('Nœud Nord vrai')
    expect(pointName('node', { nodeType: 'mean', lilithType: 'mean' })).toBe('Nœud Nord moyen')
    expect(pointName('lilith', { nodeType: 'true', lilithType: 'mean' })).toBe('Lilith moyenne')
    expect(pointName('lilith', { nodeType: 'true', lilithType: 'true' })).toBe('Lilith vraie')
  })

  it('leaves the other bodies and the angles unchanged', () => {
    expect(pointName('mars', { nodeType: 'true', lilithType: 'mean' })).toBe('Mars')
    expect(pointName('asc', { nodeType: 'true', lilithType: 'mean' })).toBe('Ascendant')
  })
})
