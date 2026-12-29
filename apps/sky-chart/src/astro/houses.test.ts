// Checks angles and house cusps of every system against the Swiss Ephemeris reference values.
import { describe, expect, it } from 'vitest'
import { computeHouses, CUSP_PROXIMITY, houseAcrossCusp, houseOf, isPolar, localSiderealDegrees, nearestCusp } from './houses'
import { computeSky } from './ephemeris'
import { diff180 } from './angles'
import type { HouseSystem } from './zodiac'
import reference from './fixtures/swisseph.json'

const SYSTEM_CODES: Record<string, HouseSystem> = {
  P: 'placidus', K: 'koch', O: 'porphyry', R: 'regiomontanus', C: 'campanus', E: 'equal', W: 'wholeSign',
}

/** Sidereal time and obliquity differ by fractions of an arcsecond between the two libraries. */
const TOLERANCE = 0.01

describe.each(reference)('houses at $utc, latitude $lat', (ref) => {
  const sky = computeSky(Date.parse(ref.utc))
  const armc = localSiderealDegrees(sky.gast, ref.lon)

  it('local sidereal time, Ascendant and Midheaven', () => {
    expect(Math.abs(diff180(ref.armc, armc))).toBeLessThan(TOLERANCE)
    const houses = computeHouses('porphyry', armc, ref.lat, sky.obliquity)
    expect(Math.abs(diff180(ref.asc, houses.asc))).toBeLessThan(TOLERANCE)
    expect(Math.abs(diff180(ref.mc, houses.mc))).toBeLessThan(TOLERANCE)
  })

  const polar = isPolar(ref.lat, ref.eps)
  for (const [code, system] of Object.entries(SYSTEM_CODES)) {
    const expected = ref.houses[code as keyof typeof ref.houses]
    if (typeof expected === 'string' || (polar && (code === 'R' || code === 'C'))) continue
    it(`${system} cusps`, () => {
      const houses = computeHouses(system, armc, ref.lat, sky.obliquity)
      expect(houses.system).toBe(system)
      houses.cusps.forEach((cusp, i) => expect(Math.abs(diff180(expected[i], cusp))).toBeLessThan(TOLERANCE))
    })
  }
})

describe('polar latitudes', () => {
  it('falls back from Placidus to Porphyry inside the polar circle', () => {
    const houses = computeHouses('placidus', 120, 69.65, 23.44)
    expect(houses.system).toBe('porphyry')
    expect(houses.requested).toBe('placidus')
  })
})

describe('houseOf', () => {
  const cusps = [350, 20, 50, 80, 110, 140, 170, 200, 230, 260, 290, 320]

  it('finds the house across the 0 Aries boundary', () => {
    expect(houseOf(355, cusps)).toBe(1)
    expect(houseOf(5, cusps)).toBe(1)
    expect(houseOf(20, cusps)).toBe(2)
    expect(houseOf(349.99, cusps)).toBe(12)
  })
})

describe('nearestCusp', () => {
  const cusps = [150, 175, 200, 230, 260, 295, 330, 355, 20, 50, 80, 115]

  it('measures a body just before a cusp with a negative distance', () => {
    const near = nearestCusp(229.7, cusps)
    expect(near.house).toBe(4)
    expect(near.distance).toBeCloseTo(-0.3, 9)
    expect(houseOf(229.7, cusps)).toBe(3)
  })

  it('measures a body just after a cusp with a positive distance, across 0 degrees', () => {
    const near = nearestCusp(20.14, cusps)
    expect(near).toEqual({ house: 9, distance: expect.closeTo(0.14, 9) as number })
    expect(nearestCusp(359.5, [0.2, ...cusps.slice(1)])).toEqual({ house: 1, distance: expect.closeTo(-0.7, 9) as number })
  })

  it('reports bodies within one degree only through the proximity threshold', () => {
    expect(CUSP_PROXIMITY).toBe(1)
    expect(Math.abs(nearestCusp(160, cusps).distance)).toBeGreaterThan(CUSP_PROXIMITY)
  })

  it('names the house on the other side of a close cusp, from both sides', () => {
    const equal = Array.from({ length: 12 }, (_, i) => i * 30)
    expect([29.5, 30.5, 359.5, 0.5].map((lon) => houseAcrossCusp(lon, equal))).toEqual([2, 1, 1, 12])
    expect([28.9, 31].map((lon) => houseAcrossCusp(lon, equal))).toEqual([null, null])
  })
})
