// Checks local time conversion with historical zones, daylight saving edges and manual offsets.
import { describe, expect, it } from 'vitest'
import {
  formatOffset, parseLocalDateTime, parseOffset, resolveLocalTime, toLocalStrings, zonedToUtc,
} from './time'

const local = (date: string, time: string) => {
  const value = parseLocalDateTime(date, time)
  if (!value) throw new Error(`invalid ${date} ${time}`)
  return value
}

describe('zonedToUtc', () => {
  it('applies winter time in Paris', () => {
    const r = zonedToUtc(local('2000-01-01', '12:00'), 'Europe/Paris')
    expect(new Date(r.utcMs).toISOString()).toBe('2000-01-01T11:00:00.000Z')
    expect(r.offsetMinutes).toBe(60)
  })

  it('applies Paris mean time before 1911', () => {
    const r = zonedToUtc(local('1905-06-01', '12:00'), 'Europe/Paris')
    expect(new Date(r.utcMs).toISOString()).toBe('1905-06-01T11:50:39.000Z')
    expect(formatOffset(r.offsetMinutes)).toBe('UTC+00:09:21')
  })

  it('applies daylight saving time in New York in 1950', () => {
    const r = zonedToUtc(local('1950-07-15', '02:30'), 'America/New_York')
    expect(new Date(r.utcMs).toISOString()).toBe('1950-07-15T06:30:00.000Z')
  })

  it('flags a wall-clock time skipped by the spring change', () => {
    const r = zonedToUtc(local('2021-03-28', '02:30'), 'Europe/Paris')
    expect(r.skipped).toBe(true)
    expect(new Date(r.utcMs).toISOString()).toBe('2021-03-28T01:30:00.000Z')
  })

  it('flags an ambiguous wall-clock time and keeps the earlier instant', () => {
    const r = zonedToUtc(local('2021-10-31', '02:30'), 'Europe/Paris')
    expect(r.ambiguous).toBe(true)
    expect(new Date(r.utcMs).toISOString()).toBe('2021-10-31T00:30:00.000Z')
  })

  it('handles the southern hemisphere', () => {
    const r = zonedToUtc(local('1905-03-22', '09:10'), 'Australia/Sydney')
    expect(new Date(r.utcMs).toISOString()).toBe('1905-03-21T23:10:00.000Z')
  })
})

describe('resolveLocalTime', () => {
  it('uses a manual offset', () => {
    const r = resolveLocalTime(local('1944-08-25', '15:00'), { kind: 'offset', minutes: 120 }, 2.35)
    expect(new Date(r.utcMs).toISOString()).toBe('1944-08-25T13:00:00.000Z')
  })

  it('uses local mean time from the longitude', () => {
    const r = resolveLocalTime(local('1900-01-01', '12:00'), { kind: 'lmt' }, -15)
    expect(r.offsetMinutes).toBe(-60)
    expect(new Date(r.utcMs).toISOString()).toBe('1900-01-01T13:00:00.000Z')
  })
})

describe('parsing and formatting', () => {
  it('rejects impossible dates', () => {
    expect(parseLocalDateTime('1999-02-29', '12:00')).toBeNull()
    expect(parseLocalDateTime('2000-02-29', '25:00')).toBeNull()
    expect(parseLocalDateTime('2000-02-29', '23:59')).not.toBeNull()
  })

  it('parses offsets', () => {
    expect(parseOffset('+2')).toBe(120)
    expect(parseOffset('-3:30')).toBe(-210)
    expect(parseOffset('+0545')).toBe(345)
    expect(parseOffset('+15')).toBeNull()
    expect(parseOffset('abc')).toBeNull()
  })

  it('formats a shifted instant', () => {
    expect(toLocalStrings(Date.UTC(2000, 0, 1, 23, 30), 60)).toEqual({ date: '2000-01-02', time: '00:30' })
    expect(formatOffset(-210)).toBe('UTC-03:30')
  })
})
