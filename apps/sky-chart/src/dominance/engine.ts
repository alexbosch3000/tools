// Planetary dominance: adds up the contributions of each family, scales them by the profile and ranks the planets.
import type { Chart } from '../astro/chart'
import { CUSP_PROXIMITY, nearestCusp } from '../astro/houses'
import { PLANET_IDS, type PlanetId } from '../astro/zodiac'
import { angularityCap, angularityContributions } from './angularity'
import { aspectContributions } from './aspectScore'
import { configFingerprint, FAMILIES, mixesDoctrines, type DominanceConfig, type Family } from './config'
import type { Contribution } from './contributions'
import { dignityContributions } from './dignityScore'
import { dispositorsOf, type Dispositors } from './dispositors'
import { rulershipContributions } from './rulerships'

export interface FamilyScore {
  /** Sum of the family's points. */
  raw: number
  /** Raw points placed between the family's floor (0) and cap (1). */
  normalized: number
  /** Share of the total score, out of 100: normalized times the family's share of the weights. */
  weighted: number
}

export interface PlanetDominance {
  id: PlanetId
  rank: number
  /** Out of 100: the sum of the weighted family scores. */
  total: number
  families: Record<Family, FamilyScore>
  contributions: Contribution[]
}

export type WarningCode = 'timeUnknown' | 'polarHouses' | 'nearCusp' | 'noWeight' | 'mixedDoctrines'

export interface DominanceWarning {
  code: WarningCode
  planets?: PlanetId[]
}

export interface DominanceResult {
  methodology: { id: string; label: string; version: string; fingerprint: string }
  config: DominanceConfig
  /** Ranked, the most dominant first. */
  planets: PlanetDominance[]
  dispositors: Dispositors
  warnings: DominanceWarning[]
}

/** Raw points mapped to 0 and to 1 for a family. */
export function familyBounds(config: DominanceConfig, family: Family): { floor: number; cap: number } {
  switch (family) {
    case 'angularity':
      return { floor: 0, cap: angularityCap(config) }
    case 'aspects':
      return { floor: 0, cap: config.aspects.cap }
    case 'rulerships':
      return { floor: 0, cap: config.rulerships.cap }
    case 'dignities':
      return { floor: config.dignities.floor, cap: config.dignities.cap }
  }
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

function warningsFor(chart: Chart, timeUnknown: boolean, weightSum: number, config: DominanceConfig): DominanceWarning[] {
  const warnings: DominanceWarning[] = []
  if (timeUnknown) warnings.push({ code: 'timeUnknown' })
  if (chart.houses.system !== chart.houses.requested) warnings.push({ code: 'polarHouses' })
  const nearCusp = PLANET_IDS.filter((id) => Math.abs(nearestCusp(chart.points[id].lon, chart.houses.cusps).distance) < CUSP_PROXIMITY)
  if (nearCusp.length) warnings.push({ code: 'nearCusp', planets: nearCusp })
  if (weightSum <= 0) warnings.push({ code: 'noWeight' })
  if (mixesDoctrines(config)) warnings.push({ code: 'mixedDoctrines' })
  return warnings
}

/**
 * Scores the ten planets of a chart with a profile. A pure function of the chart and the profile: the same
 * inputs always give the same result, to the last digit.
 */
export function computeDominance(chart: Chart, config: DominanceConfig, options: { timeUnknown?: boolean } = {}): DominanceResult {
  const dispositors = dispositorsOf(chart, config.rulershipSystem)
  const contributions = [
    ...angularityContributions(chart, config),
    ...aspectContributions(chart, config),
    ...rulershipContributions(chart, config, dispositors),
    ...dignityContributions(chart, config),
  ]
  const weightSum = FAMILIES.reduce((sum, f) => sum + config.weights[f], 0)
  const scored = PLANET_IDS.map((id) => {
    const own = contributions.filter((c) => c.planet === id)
    const families = Object.fromEntries(FAMILIES.map((family) => {
      const raw = own.filter((c) => c.family === family).reduce((sum, c) => sum + c.points, 0)
      const { floor, cap } = familyBounds(config, family)
      const normalized = cap > floor ? clamp01((raw - floor) / (cap - floor)) : 0
      const weighted = weightSum > 0 ? (100 * config.weights[family] * normalized) / weightSum : 0
      return [family, { raw, normalized, weighted }]
    })) as Record<Family, FamilyScore>
    const total = FAMILIES.reduce((sum, f) => sum + families[f].weighted, 0)
    const sorted = [...own].sort((a, b) => FAMILIES.indexOf(a.family) - FAMILIES.indexOf(b.family) || b.points - a.points)
    return { id, total, families, contributions: sorted }
  })
  const ranked = [...scored].sort((a, b) => b.total - a.total || PLANET_IDS.indexOf(a.id) - PLANET_IDS.indexOf(b.id))
  return {
    methodology: { id: config.id, label: config.label, version: config.version, fingerprint: configFingerprint(config) },
    config,
    planets: ranked.map((p, i) => ({ ...p, rank: i + 1 })),
    dispositors,
    warnings: warningsFor(chart, options.timeUnknown ?? false, weightSum, config),
  }
}

/** Rank of each planet, by id. */
export const ranksOf = (result: DominanceResult): Record<PlanetId, number> =>
  Object.fromEntries(result.planets.map((p) => [p.id, p.rank])) as Record<PlanetId, number>

/** Rounds every number of a JSON-like value, to write results that do not depend on the last floating-point digit. */
export function roundNumbers<T>(value: T, digits: number): T {
  if (typeof value === 'number') return (Number.isFinite(value) ? Number(value.toFixed(digits)) : value) as T
  if (Array.isArray(value)) return value.map((v) => roundNumbers(v, digits)) as T
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, roundNumbers(v, digits)])) as T
  }
  return value
}
