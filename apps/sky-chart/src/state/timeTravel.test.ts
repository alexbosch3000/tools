// Checks calendar-aware time steps, range clamping and the wording of offsets.
import { describe, expect, it } from 'vitest'
import { formatOffsetFromBirth, shiftTime } from './timeTravel'
import { MAX_UTC_MS, MIN_UTC_MS } from '../astro/time'

const at = (iso: string) => Date.parse(iso)
const iso = (ms: number) => new Date(ms).toISOString()

describe('shiftTime', () => {
  it('moves by fixed units', () => {
    expect(iso(shiftTime(at('2000-01-01T12:00:00Z'), 'tenMinutes', -3))).toBe('2000-01-01T11:30:00.000Z')
    expect(iso(shiftTime(at('2000-01-01T12:00:00Z'), 'week', 1))).toBe('2000-01-08T12:00:00.000Z')
  })

  it('follows the calendar for months and years', () => {
    expect(iso(shiftTime(at('2000-01-31T08:00:00Z'), 'month', 1))).toBe('2000-02-29T08:00:00.000Z')
    expect(iso(shiftTime(at('2000-02-29T08:00:00Z'), 'year', 1))).toBe('2001-02-28T08:00:00.000Z')
  })

  it('stays within the supported range', () => {
    expect(shiftTime(at('1900-06-01T00:00:00Z'), 'year', -5)).toBe(MIN_UTC_MS)
    expect(shiftTime(at('2030-06-01T00:00:00Z'), 'year', 5)).toBe(MAX_UTC_MS)
  })
})

describe('formatOffsetFromBirth', () => {
  it('describes offsets in French', () => {
    expect(formatOffsetFromBirth(0)).toBe('moment de naissance')
    expect(formatOffsetFromBirth(135 * 60000)).toBe('+2 h 15 min')
    expect(formatOffsetFromBirth(-(3 * 24 + 4) * 3600000)).toBe('−3 j 4 h')
    expect(formatOffsetFromBirth(430 * 24 * 3600000)).toBe('+1 an 2 mois')
  })
})
