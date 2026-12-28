// Checks chart assembly, aspects, patterns and synthesis on known configurations.
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS, isAboveHorizon, partOfFortune } from './chart'
import { findAspects, findPatterns, strengthOf, type AspectPoint } from './aspects'
import { balance, clearLeader, dignityOf, hemispheres, houseRulers, moonPhase, planetCount, stelliums } from './analysis'
import { ORB_SETS } from './orbs'
import { HOUSE_SYSTEMS, PLANET_IDS } from './zodiac'
import reference from './fixtures/swisseph.json'

const PARIS = { lat: 48.8566, lon: 2.3522 }
const MILLENNIUM = Date.parse('2000-01-01T12:00:00Z')

describe('computeChart', () => {
  const chart = computeChart(MILLENNIUM, PARIS, DEFAULT_SETTINGS)

  it('places the Sun in Capricorn in house 9, just before the Midheaven, at noon', () => {
    expect(chart.points.sun.sign).toBe(9)
    expect(chart.points.sun.house).toBe(9)
    expect(chart.points.sun.altitude).toBeGreaterThan(15)
    expect(chart.isDay).toBe(true)
  })

  it('places the Moon in Scorpio', () => {
    expect(chart.points.moon.sign).toBe(7)
  })

  it('marks no planet as retrograde except the ones moving backwards', () => {
    for (const id of PLANET_IDS) expect(chart.points[id].retrograde).toBe(chart.points[id].speed < 0)
  })

  it('keeps every aspect within its orb', () => {
    for (const a of chart.aspects) expect(a.orb).toBeLessThanOrEqual(a.maxOrb)
  })

  it('reads transits against given houses', () => {
    const later = computeChart(MILLENNIUM + 3 * 3600000, PARIS, DEFAULT_SETTINGS, chart.houses)
    expect(later.houses.cusps).toEqual(chart.houses.cusps)
  })

  it('summarises the chart', () => {
    const b = balance(chart)
    expect(b.elements.reduce((n, e) => n + e.members.length, 0)).toBe(12)
    expect(b.modalities.reduce((n, e) => n + e.members.length, 0)).toBe(12)
    const h = hemispheres(chart)
    expect(h.above.length + h.below.length).toBe(10)
    expect(houseRulers(chart)).toHaveLength(12)
    expect(moonPhase(chart).waxing).toBe(false)
  })
})

describe.each(reference)('horizon at $utc, latitude $lat', (ref) => {
  const chart = computeChart(Date.parse(ref.utc), ref, DEFAULT_SETTINGS)

  it('altitude of the Sun', () => {
    expect(Math.abs(chart.points.sun.altitude - ref.sunAltitude)).toBeLessThan(0.02)
  })

  it('sect and Part of Fortune follow the Sun, wherever the Midheaven is', () => {
    expect(chart.isDay).toBe(ref.sunAltitude > 0)
    const { sun, moon, fortune } = chart.points
    expect(fortune.lon).toBeCloseTo(partOfFortune(chart.houses.asc, sun.lon, moon.lon, ref.sunAltitude > 0), 9)
  })

  it('separates the planets by the horizon and the meridian, whatever the house system', () => {
    const expected = hemispheres(chart)
    // The Sun is on the ecliptic, so its altitude tells its side exactly.
    expect(expected.above.includes('sun')).toBe(ref.sunAltitude > 0)
    for (const houseSystem of HOUSE_SYSTEMS) {
      expect(hemispheres(computeChart(Date.parse(ref.utc), ref, { ...DEFAULT_SETTINGS, houseSystem })), houseSystem).toEqual(expected)
    }
  })
})

describe('aspects', () => {
  const p = (id: string, lon: number, speed = 1): AspectPoint => ({ id, lon, speed, kind: 'planet' })
  const options = { aspects: ['conjunction', 'opposition', 'trine', 'square', 'sextile', 'quincunx'] as const, orbSet: 'skychart' as const, orbFactor: 1 }

  it('detects an applying square across 0 Aries', () => {
    const [a] = findAspects([p('a', 355, 1), p('b', 87, 0)], options)
    expect(a.type).toBe('square')
    expect(a.orb).toBeCloseTo(2)
    expect(a.applying).toBe(true)
  })

  it('tells applying from separating trines', () => {
    const [a] = findAspects([p('a', 10, 1), p('b', 133, 0)], options)
    expect(a.type).toBe('trine')
    expect(a.applying).toBe(true)
    const [b] = findAspects([p('a', 16, 1), p('b', 133, 0)], options)
    expect(b.applying).toBe(false)
  })

  it('ignores pairs outside the orb', () => {
    expect(findAspects([p('a', 0), p('b', 100)], options)).toHaveLength(0)
  })

  it('finds a grand trine, a T-square, a grand cross and a yod', () => {
    const trine = findAspects([p('a', 0), p('b', 120), p('c', 240)], options)
    expect(findPatterns(['a', 'b', 'c'], trine).map((x) => x.type)).toEqual(['grandTrine'])

    const tSquare = findAspects([p('a', 0), p('b', 180), p('c', 90)], options)
    expect(findPatterns(['a', 'b', 'c'], tSquare)).toEqual([{ type: 'tSquare', points: ['c', 'a', 'b'] }])

    const cross = findAspects([p('a', 0), p('b', 90), p('c', 180), p('d', 270)], options)
    expect(findPatterns(['a', 'b', 'c', 'd'], cross).map((x) => x.type)).toEqual(['grandCross'])

    const yod = findAspects([p('a', 0), p('b', 60), p('c', 210)], options)
    expect(findPatterns(['a', 'b', 'c'], yod)).toEqual([{ type: 'yod', points: ['c', 'a', 'b'] }])
  })

  it('finds a kite, in place of the grand trine it contains, and a mystic rectangle', () => {
    const ids = ['a', 'b', 'c', 'd']
    const kite = findAspects([p('a', 0), p('b', 120), p('c', 240), p('d', 180)], options)
    expect(findPatterns(ids, kite)).toEqual([{ type: 'kite', points: ['d', 'a', 'b', 'c'] }])

    const rectangle = findAspects([p('a', 0), p('b', 60), p('c', 180), p('d', 240)], options)
    expect(findPatterns(ids, rectangle)).toEqual([{ type: 'mysticRectangle', points: ['a', 'c', 'b', 'd'] }])
  })

  it('grades an aspect by its orb', () => {
    expect([0, 0.99, 1, 3, 5, 8].map(strengthOf)).toEqual(['veryStrong', 'veryStrong', 'strong', 'notable', 'secondary', 'loose'])
  })
})

describe('dignities and points', () => {
  it('classifies essential dignities', () => {
    expect(dignityOf('mars', 0)).toBe('domicile')
    expect(dignityOf('mars', 7)).toBe('domicile')
    expect(dignityOf('sun', 0)).toBe('exaltation')
    expect(dignityOf('venus', 0)).toBe('exile')
    expect(dignityOf('saturn', 0)).toBe('fall')
    expect(dignityOf('jupiter', 4)).toBeNull()
  })

  it('computes the Part of Fortune by day and by night', () => {
    expect(partOfFortune(10, 100, 130, true)).toBe(40)
    expect(partOfFortune(10, 100, 130, false)).toBe(340)
  })

  it('tells whether a longitude is above the horizon, on the side of the Midheaven or opposite to it', () => {
    expect(isAboveHorizon(280, { asc: 10, mcAboveHorizon: true })).toBe(true)
    expect(isAboveHorizon(100, { asc: 10, mcAboveHorizon: true })).toBe(false)
    expect(isAboveHorizon(280, { asc: 10, mcAboveHorizon: false })).toBe(false)
    expect(isAboveHorizon(100, { asc: 10, mcAboveHorizon: false })).toBe(true)
  })

  it('finds a leader only with two planets more than the next group, the angles left out', () => {
    const group = (key: string, planets: number, angles: string[] = []) => ({ key, members: [...PLANET_IDS.slice(0, planets), ...angles] })
    expect(planetCount(group('fire', 3, ['asc', 'mc']))).toBe(3)
    expect(clearLeader([group('fire', 2), group('earth', 5), group('air', 3)])).toBe('earth')
    expect(clearLeader([group('fire', 4, ['asc', 'mc']), group('earth', 3), group('air', 3)])).toBeNull()
    expect(clearLeader([group('cardinal', 5), group('fixed', 0), group('mutable', 5)])).toBeNull()
  })

  it('finds stelliums', () => {
    const chart = computeChart(Date.parse('1962-02-04T12:00:00Z'), PARIS, DEFAULT_SETTINGS)
    expect(stelliums(chart).some((s) => s.by === 'sign' && s.index === 10 && s.members.length >= 5)).toBe(true)
  })
})

describe('Chiron in a chart', () => {
  const chart = computeChart(Date.UTC(1950, 6, 15, 6, 30), { lat: 40.7128, lon: -74.006 }, DEFAULT_SETTINGS)

  it('has a position, a house and a direction of motion', () => {
    const chiron = chart.points.chiron
    expect(chiron.sign).toBe(8)
    expect(chiron.retrograde).toBe(true)
    expect(chiron.house).toBe(7)
  })

  it('takes the reduced orbs of the calculated points in its aspects', () => {
    const withChiron = chart.aspects.filter((a) => a.a === 'chiron' || a.b === 'chiron')
    expect(withChiron.length).toBeGreaterThan(0)
    for (const a of withChiron) {
      const other = a.a === 'chiron' ? a.b : a.a
      const full = ORB_SETS.skychart.orbs[a.type] + (['sun', 'moon'].includes(other) && a.type !== 'sextile' ? 2 : ['sun', 'moon'].includes(other) ? 1 : 0)
      expect(a.maxOrb).toBeCloseTo(full * 0.6, 9)
    }
  })
})
