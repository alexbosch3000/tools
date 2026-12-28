// Angularity: closeness of each planet to the Ascendant, Midheaven, Descendant and Imum Coeli, and the kind of its house.
import { diff180, norm360 } from '../astro/angles'
import type { Chart } from '../astro/chart'
import { PLANET_IDS } from '../astro/zodiac'
import type { AngleName } from '../astro/houses'
import type { DominanceConfig } from './config'
import { decay, type Contribution, type RuleId } from './contributions'

export const ANGLE_NAMES: readonly AngleName[] = ['asc', 'mc', 'dsc', 'ic']

export function angleLongitudes(chart: Chart): Record<AngleName, number> {
  const { asc, mc } = chart.houses
  return { asc, mc, dsc: norm360(asc + 180), ic: norm360(mc + 180) }
}

/** Houses 1, 4, 7, 10 are angular, 2, 5, 8, 11 succedent, 3, 6, 9, 12 cadent. */
export function houseKind(house: number): 'angular' | 'succedent' | 'cadent' {
  return (['angular', 'succedent', 'cadent'] as const)[(house - 1) % 3]
}

const HOUSE_RULES: Record<ReturnType<typeof houseKind>, RuleId> = {
  angular: 'houseAngular', succedent: 'houseSuccedent', cadent: 'houseCadent',
}

/** Raw points of a planet exactly on an angle of weight 1 in an angular house: the top of the family's scale. */
export function angularityCap(config: DominanceConfig): number {
  const { proximityPoints, houseBonus } = config.angularity
  return proximityPoints + Math.max(houseBonus.angular, houseBonus.succedent, houseBonus.cadent, 0)
}

export function angularityContributions(chart: Chart, config: DominanceConfig): Contribution[] {
  const rules = config.angularity
  const angles = angleLongitudes(chart)
  const result: Contribution[] = []
  for (const planet of PLANET_IDS) {
    const p = chart.points[planet]
    let best: { angle: AngleName; offset: number; factor: number } | null = null
    for (const angle of ANGLE_NAMES) {
      const offset = diff180(angles[angle], p.lon)
      const factor = rules.angleWeights[angle] * decay(Math.abs(offset), rules.maxOrb, rules.decay)
      if (factor > 0 && (!best || factor > best.factor)) best = { angle, offset, factor }
    }
    if (best) {
      result.push({ planet, family: 'angularity', rule: 'angleProximity', points: rules.proximityPoints * best.factor, evidence: best })
    }
    const kind = houseKind(p.house)
    if (rules.houseBonus[kind] !== 0) {
      result.push({ planet, family: 'angularity', rule: HOUSE_RULES[kind], points: rules.houseBonus[kind], evidence: { house: p.house } })
    }
  }
  return result
}
