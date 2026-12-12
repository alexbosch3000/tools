// Checks birth time sensitivity segments and dated events against known astronomical dates.
import { describe, expect, it } from 'vitest'
import { birthTimeSensitivity, findEvents, sampleLongitudes, travelled } from './timeline'
import { computeChart, DEFAULT_SETTINGS } from './chart'
import { signOf } from './angles'

const PARIS = { lat: 48.8566, lon: 2.3522 }
const HOUR = 3600000
const DAY = 24 * HOUR

describe('birthTimeSensitivity', () => {
  const birth = Date.parse('2000-01-01T12:00:00Z')
  const rows = birthTimeSensitivity(birth, PARIS, 'placidus', 2 * HOUR)

  it('covers the whole range with contiguous segments', () => {
    for (const row of rows) {
      expect(row.segments[0].fromMs).toBe(birth - 2 * HOUR)
      expect(row.segments.at(-1)!.toMs).toBe(birth + 2 * HOUR)
      for (let i = 1; i < row.segments.length; i++) expect(row.segments[i].fromMs).toBe(row.segments[i - 1].toMs)
    }
  })

  it('agrees with a chart recast at the segment boundaries', () => {
    const asc = rows.find((r) => r.id === 'asc')!
    expect(asc.segments.length).toBeGreaterThan(1)
    for (const s of asc.segments) {
      const mid = computeChart((s.fromMs + s.toMs) / 2, PARIS, DEFAULT_SETTINGS)
      expect(signOf(mid.houses.asc)).toBe(s.value)
    }
    const sunHouse = rows.find((r) => r.id === 'sun')!.segments.map((s) => s.value)
    expect(sunHouse).toEqual(expect.arrayContaining([9, 10]))
  })
})

describe('findEvents', () => {
  it('dates the March 2000 equinox to the minute', () => {
    const events = findEvents(Date.parse('2000-03-18T00:00:00Z'), Date.parse('2000-03-23T00:00:00Z'), {
      place: PARIS, system: 'placidus', bodies: ['sun'], angles: false, aspects: [],
    })
    const ingress = events.find((e) => e.kind === 'ingress' && e.body === 'sun')!
    expect(ingress.value).toBe(0)
    expect(Math.abs(ingress.utcMs - Date.parse('2000-03-20T07:35:00Z'))).toBeLessThan(10 * 60000)
  })

  it('finds the Mercury stations of early 2000', () => {
    const events = findEvents(Date.parse('2000-02-01T00:00:00Z'), Date.parse('2000-03-31T00:00:00Z'), {
      place: PARIS, system: 'placidus', bodies: ['mercury'], angles: false, aspects: [],
    })
    const stations = events.filter((e) => e.kind === 'station')
    expect(stations.map((e) => e.retrograde)).toEqual([true, false])
    expect(Math.abs(stations[0].utcMs - Date.parse('2000-02-21T12:00:00Z'))).toBeLessThan(1.5 * DAY)
  })

  it('finds transits to a natal chart and Ascendant changes', () => {
    const natal = computeChart(Date.parse('2000-01-01T12:00:00Z'), PARIS, DEFAULT_SETTINGS)
    const from = Date.parse('2000-01-01T12:00:00Z')
    const events = findEvents(from, from + 2 * DAY, {
      place: PARIS, system: 'placidus', bodies: ['moon'], angles: true, natal,
      aspects: ['conjunction', 'square'], natalTargets: ['sun', 'asc'],
    })
    expect(events.filter((e) => e.kind === 'angle' && e.body === 'asc').length).toBeGreaterThanOrEqual(20)
    expect(events.some((e) => e.kind === 'house')).toBe(true)
    for (let i = 1; i < events.length; i++) expect(events[i].utcMs).toBeGreaterThanOrEqual(events[i - 1].utcMs)
  })
})

describe('sampleLongitudes', () => {
  it('shows a retrograde loop as a back-and-forth', () => {
    const samples = sampleLongitudes('mercury', Date.parse('2000-02-10T00:00:00Z'), Date.parse('2000-03-20T00:00:00Z'), 60)
    expect(samples).toHaveLength(61)
    expect(Math.abs(travelled(samples))).toBeLessThan(30)
  })
})
