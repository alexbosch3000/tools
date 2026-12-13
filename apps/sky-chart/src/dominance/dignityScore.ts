// Dignity family: essential dignities of the sign and degree, accidental dignities of speed and distance to the Sun.
import { separation } from '../astro/angles'
import type { Chart } from '../astro/chart'
import { essentialDignities } from '../astro/dignities'
import { PLANET_IDS, type PlanetId } from '../astro/zodiac'
import type { DominanceConfig } from './config'
import type { Contribution, RuleId } from './contributions'

/**
 * Mean geocentric daily motion, degrees: 360° over the sidereal period for the Moon and the outer planets,
 * the Sun's for Mercury and Venus, which travel with it. These are the values of Lilly's table for the
 * seven traditional planets (Saturn 2'01", Jupiter 4'59", Mars 31'27", Sun, Venus and Mercury 59'08",
 * Moon 13°10'36").
 */
export const MEAN_MOTION: Readonly<Record<PlanetId, number>> = {
  sun: 0.985647, moon: 13.176358, mercury: 0.985647, venus: 0.985647, mars: 0.524033,
  jupiter: 0.083091, saturn: 0.03346, uranus: 0.011732, neptune: 0.005981, pluto: 0.003975,
}

/** Speed class of a planet: a station takes precedence, then the direction, then the comparison with the mean motion. */
export function motionOf(speed: number, mean: number, stationRatio: number): 'stationary' | 'retrograde' | 'fast' | 'slow' {
  if (Math.abs(speed) < stationRatio * mean) return 'stationary'
  if (speed < 0) return 'retrograde'
  return speed >= mean ? 'fast' : 'slow'
}

/** Relation to the Sun: within 17' (cazimi, in its heart), within the combustion orb, under its beams, or free. */
export function solarPhase(distance: number, rules: DominanceConfig['dignities']): 'cazimi' | 'combust' | 'underBeams' | null {
  if (distance <= rules.cazimiOrb) return 'cazimi'
  if (distance <= rules.combustOrb) return 'combust'
  if (distance <= rules.beamsOrb) return 'underBeams'
  return null
}

export function dignityContributions(chart: Chart, config: DominanceConfig): Contribution[] {
  const rules = config.dignities
  const result: Contribution[] = []
  const add = (planet: PlanetId, rule: RuleId, points: number, evidence: Contribution['evidence']) => {
    if (points !== 0) result.push({ planet, family: 'dignities', rule, points, evidence })
  }
  for (const planet of PLANET_IDS) {
    const p = chart.points[planet]
    const essential = essentialDignities(planet, p.lon, chart.isDay, config.rulershipSystem)
    const sign = { sign: p.sign }
    if (essential.domicile) add(planet, 'domicile', rules.domicile, sign)
    if (essential.exaltation) add(planet, 'exaltation', rules.exaltation, sign)
    if (essential.triplicity === 'sect') add(planet, 'triplicity', rules.triplicity, sign)
    if (essential.triplicity === 'participating') add(planet, 'triplicityParticipating', rules.triplicityParticipating, sign)
    if (essential.term) add(planet, 'term', rules.term, sign)
    if (essential.face) add(planet, 'face', rules.face, sign)
    if (essential.detriment) add(planet, 'detriment', rules.detriment, sign)
    if (essential.fall) add(planet, 'fall', rules.fall, sign)
    if (essential.peregrine) add(planet, 'peregrine', rules.peregrine, sign)

    const meanSpeed = MEAN_MOTION[planet]
    const motion = motionOf(p.speed, meanSpeed, rules.stationRatio)
    add(planet, motion, rules[motion], { speed: p.speed, meanSpeed })
    if (planet === 'sun') continue
    const distance = separation(p.lon, chart.points.sun.lon)
    const phase = solarPhase(distance, rules)
    if (phase) add(planet, phase, rules[phase], { distance })
  }
  return result
}
