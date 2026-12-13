// Tests of Chiron: the interpolated table against JPL Horizons values taken between its rows, and its motion.
import { describe, expect, it } from 'vitest'
import { diff180 } from './angles'
import { CHIRON_RANGE, chironAt } from './chiron'
import { MAX_UTC_MS, MIN_UTC_MS } from './time'
import checks from './fixtures/horizons-chiron.json'

describe('chironAt', () => {
  it.each(checks)('matches JPL Horizons at $utc, between the table rows', (check) => {
    const chiron = chironAt(Date.parse(check.utc))
    // The table keeps 0.0001 degree; a cubic through rows 10 days apart adds less than a second of arc.
    expect(Math.abs(diff180(check.lon, chiron.lon))).toBeLessThan(0.0005)
    expect(Math.abs(check.lat - chiron.lat)).toBeLessThan(0.0005)
  })

  it('covers the whole supported range', () => {
    expect(CHIRON_RANGE.fromMs).toBeLessThanOrEqual(MIN_UTC_MS)
    expect(CHIRON_RANGE.toMs).toBeGreaterThanOrEqual(MAX_UTC_MS)
    expect(Number.isFinite(chironAt(MIN_UTC_MS).lon)).toBe(true)
    expect(Number.isFinite(chironAt(MAX_UTC_MS).lon)).toBe(true)
    expect(chironAt(CHIRON_RANGE.toMs + 86400000).lon).toBeNaN()
  })

  it('is retrograde on 3 September 1982 at 27°44\' Taurus, as Astrothème shows it', () => {
    const chiron = chironAt(Date.UTC(1982, 8, 3, 4, 3))
    expect(Math.abs(diff180(57.7281, chiron.lon))).toBeLessThan(0.001)
    expect(chiron.speed).toBeLessThan(0)
  })

  it('gives a speed consistent with the change of longitude', () => {
    const t = Date.UTC(2010, 5, 15)
    const day = 86400000
    const derivative = diff180(chironAt(t - day).lon, chironAt(t + day).lon) / 2
    expect(chironAt(t).speed).toBeCloseTo(derivative, 4)
  })

  it('stays continuous across 0 degrees of longitude', () => {
    // Chiron crossed 0° Aries (Pisces to Aries) in 2018 and 2019.
    let previous = chironAt(Date.UTC(2018, 0, 1)).lon
    for (let t = Date.UTC(2018, 0, 2); t < Date.UTC(2020, 0, 1); t += 86400000) {
      const lon = chironAt(t).lon
      expect(Math.abs(diff180(previous, lon))).toBeLessThan(0.2)
      previous = lon
    }
  })
})
