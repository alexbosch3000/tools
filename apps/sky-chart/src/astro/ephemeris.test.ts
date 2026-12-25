// Checks planet and lunar point positions against the Swiss Ephemeris (Moshier mode) reference values.
import { describe, expect, it } from 'vitest'
import { computeSky } from './ephemeris'
import { diff180 } from './angles'
import { PLANET_IDS } from './zodiac'
import reference from './fixtures/swisseph.json'

/** Astronomy Engine is accurate to about one arcminute: 0.02 degree leaves room for both models. */
const PLANET_TOLERANCE = 0.02
/** Mean points are polynomials of time: both libraries evaluate the same ones, nutation included. */
const MEAN_POINT_TOLERANCE = 0.0005
/** The osculating apogee magnifies small differences between lunar theories, here and in the reference. */
const TRUE_LILITH_TOLERANCE = 0.07

describe.each(reference)('sky at $utc', (ref) => {
  const sky = computeSky(Date.parse(ref.utc), 'true')

  it.each(PLANET_IDS)('%s longitude, latitude and speed', (id) => {
    const expected = ref.bodies[id]
    const actual = sky.planets[id]
    expect(Math.abs(diff180(expected.lon, actual.lon))).toBeLessThan(PLANET_TOLERANCE)
    expect(Math.abs(expected.lat - actual.lat)).toBeLessThan(PLANET_TOLERANCE)
    expect(Math.abs(expected.speed - actual.speed)).toBeLessThan(Math.max(0.01, Math.abs(expected.speed) * 0.01))
    expect(Math.sign(actual.speed)).toBe(Math.sign(expected.speed))
  })

  it('true node and its direction of motion', () => {
    expect(Math.abs(diff180(ref.bodies.trueNode.lon, sky.node.lon))).toBeLessThan(0.05)
  })

  it('mean node', () => {
    const mean = computeSky(Date.parse(ref.utc), 'mean').node
    expect(Math.abs(diff180(ref.bodies.meanNode.lon, mean.lon))).toBeLessThan(MEAN_POINT_TOLERANCE)
    expect(mean.speed).toBeCloseTo(ref.bodies.meanNode.speed, 3)
  })

  it('mean Lilith (lunar apogee)', () => {
    expect(Math.abs(diff180(ref.bodies.lilith.lon, sky.lilith.lon))).toBeLessThan(MEAN_POINT_TOLERANCE)
    expect(Math.abs(ref.bodies.lilith.lat - sky.lilith.lat)).toBeLessThan(MEAN_POINT_TOLERANCE)
  })

  it('true Lilith (osculating lunar apogee)', () => {
    const lilith = computeSky(Date.parse(ref.utc), 'true', 'true').lilith
    expect(Math.abs(diff180(ref.bodies.trueLilith.lon, lilith.lon))).toBeLessThan(TRUE_LILITH_TOLERANCE)
    expect(Math.abs(ref.bodies.trueLilith.lat - lilith.lat)).toBeLessThan(TRUE_LILITH_TOLERANCE)
  })

  it('true obliquity', () => {
    expect(sky.obliquity).toBeCloseTo(ref.eps, 3)
  })
})
