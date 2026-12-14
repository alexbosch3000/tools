// Comparison of two dominance results of one chart: rank and score of each planet under both profiles.
import type { PlanetId } from '../astro/zodiac'
import type { DominanceResult } from './engine'

export interface ComparisonRow {
  id: PlanetId
  rank: number
  total: number
  otherRank: number
  otherTotal: number
  /** Places gained under the other profile: positive when the planet ranks higher there. */
  shift: number
}

/** One row per planet, in the order of the first result. */
export function compareResults(result: DominanceResult, other: DominanceResult): ComparisonRow[] {
  const others = new Map(other.planets.map((p) => [p.id, p]))
  return result.planets.map((p) => {
    const o = others.get(p.id)!
    return { id: p.id, rank: p.rank, total: p.total, otherRank: o.rank, otherTotal: o.total, shift: p.rank - o.rank }
  })
}
