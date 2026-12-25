// Tests of the French display formats.
import { describe, expect, it } from 'vitest'
import { zodiacPosition } from './astro/angles'
import { formatArc, formatLocalEvent, formatNumber, formatPosition, formatPositionPrecise, pointName, roman } from './format'

describe('formatNumber', () => {
  it('uses the French decimal comma and an explicit sign on request', () => {
    expect(formatNumber(1.01949, 3, true)).toBe('+1,019')
    expect(formatNumber(-0.02, 3, true)).toBe('-0,020')
    expect(formatNumber(0, 1, true)).toBe('0,0')
    expect(formatNumber(0.5, 2)).toBe('0,50')
  })
})

describe('formatLocalEvent', () => {
  const at = Date.UTC(2025, 5, 9, 21, 42)

  it('writes no more than the precision of the event', () => {
    expect(formatLocalEvent(at, 60, 'minute')).toBe('lun. 9 juin 2025, 22:42')
    expect(formatLocalEvent(at, 60, 'hour')).toBe('lun. 9 juin 2025, vers 23 h')
    expect(formatLocalEvent(at, 60, 'day')).toBe('lun. 9 juin 2025')
  })

  it('moves to the next day when the hour rounds to midnight', () => {
    expect(formatLocalEvent(at, 120, 'hour')).toBe('mar. 10 juin 2025, vers 0 h')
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
    expect(formatPositionPrecise(131.5345)).toBe(`11°32'04" ${'♌︎'} Lion`)
    expect(formatPositionPrecise(131.5345, false)).toBe(`11°32'04" ${'♌︎'}`)
  })

  it('never rounds into the next sign', () => {
    expect(zodiacPosition(29.99999999)).toEqual({ sign: 0, degree: 29, minute: 59, second: 59 })
    expect(formatPositionPrecise(359.9999999)).toMatch(/^29°59'59" .* Poissons$/)
  })

  it('keeps the minute of the truncated display', () => {
    for (const lon of [0, 12.3456, 203.3317, 264.2756, 359.5]) {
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
