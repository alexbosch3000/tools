// Checks birth time sensitivity segments and dated events against known astronomical dates.
import { describe, expect, it } from 'vitest'
import { birthTimeSensitivity, crossingPrecision, findEvents, sampleLongitudes, travelled } from './timeline'
import { computeChart, DEFAULT_SETTINGS } from './chart'
import { signOf } from './angles'
import type { PlanetId } from './zodiac'

const PARIS = { lat: 48.8566, lon: 2.3522 }
const MINUTE = 60000
const HOUR = 60 * MINUTE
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
    expect(Math.abs(ingress.utcMs - Date.parse('2000-03-20T07:35:00Z'))).toBeLessThan(1.5 * MINUTE)
  })

  // Reference instants: Swiss Ephemeris 2.10.3.2, longitude at a sign boundary or speed at zero.
  it.each<[PlanetId, 'ingress' | 'station', string, number]>([
    ['mars', 'ingress', '2025-06-17T08:36:00Z', 3],
    ['venus', 'ingress', '2025-02-04T07:57:00Z', 3],
    ['jupiter', 'ingress', '2025-06-09T21:02:00Z', 30],
    ['mercury', 'station', '2000-02-21T12:46:00Z', 15],
    ['mars', 'station', '2025-02-24T02:00:00Z', 15],
    ['jupiter', 'station', '2025-02-04T09:41:00Z', 15],
    ['saturn', 'station', '2025-07-13T04:07:00Z', 15],
  ])('dates the %s %s of %s within %i minutes', (body, kind, expected, minutes) => {
    const at = Date.parse(expected)
    const events = findEvents(at - 5 * DAY, at + 5 * DAY, { place: PARIS, system: 'placidus', bodies: [body], angles: false, aspects: [] })
    const found = events.filter((e) => e.kind === kind)
    expect(found).toHaveLength(1)
    expect(Math.abs(found[0].utcMs - at)).toBeLessThan(minutes * MINUTE)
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

describe('precision of the events', () => {
  it('follows the speed of the body', () => {
    expect(crossingPrecision('moon', 13)).toBe('minute')
    expect(crossingPrecision('mars', 0.52)).toBe('minute')
    expect(crossingPrecision('mars', -0.1)).toBe('hour')
    expect(crossingPrecision('jupiter', 0.2)).toBe('hour')
    expect(crossingPrecision('neptune', -0.02)).toBe('day')
    expect(crossingPrecision('venus', 0)).toBe('day')
  })

  it('is given with every event: Mars back in Gemini just before its station of February 1961', () => {
    const events = findEvents(Date.UTC(1961, 1, 3), Date.UTC(1961, 1, 9), {
      place: PARIS, system: 'placidus', bodies: ['moon', 'mars'], angles: false, aspects: [],
    })
    const of = (body: string, kind: string) => events.filter((e) => e.body === body && e.kind === kind).map((e) => e.precision)
    expect(of('mars', 'ingress')).toEqual(['day', 'day'])
    expect(of('mars', 'station')).toEqual(['hour'])
    expect(new Set(of('moon', 'ingress'))).toEqual(new Set(['minute']))
  })
})

describe('sampleLongitudes', () => {
  it('shows a retrograde loop as a back-and-forth', () => {
    const samples = sampleLongitudes('mercury', Date.parse('2000-02-10T00:00:00Z'), Date.parse('2000-03-20T00:00:00Z'), 60)
    expect(samples).toHaveLength(61)
    expect(Math.abs(travelled(samples))).toBeLessThan(30)
  })
})
