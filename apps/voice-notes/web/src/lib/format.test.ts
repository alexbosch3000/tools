// French display of capture dates and recording durations.
import { describe, expect, it } from 'vitest'
import { formatCapturedAt, formatDuration } from './format.ts'

describe('formatCapturedAt', () => {
  const now = new Date('2026-11-03T09:00:00Z')

  it('names today and yesterday', () => {
    expect(formatCapturedAt('2026-11-03T07:15:00Z', now)).toBe('aujourd’hui 08:15')
    expect(formatCapturedAt('2026-11-02T17:30:00Z', now)).toBe('hier 18:30')
  })

  it('gives the day and month of older notes', () => {
    expect(formatCapturedAt('2026-10-27T09:00:00Z', now)).toBe('mar. 27 oct., 10:00')
  })
})

describe('formatDuration', () => {
  it('writes minutes and seconds', () => {
    expect(formatDuration(7.6)).toBe('0:07')
    expect(formatDuration(299)).toBe('4:59')
    expect(formatDuration(-1)).toBe('0:00')
  })
})
