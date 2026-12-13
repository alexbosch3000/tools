// Dispositors: the ruler of the sign each planet occupies, the chains this draws, their loops and the final dispositor.
import type { Chart } from '../astro/chart'
import { signRuler, type RulershipSystem } from '../astro/dignities'
import { PLANET_IDS, type PlanetId } from '../astro/zodiac'

export interface Dispositors {
  system: RulershipSystem
  /** Dispositor of each planet: the ruler of its sign. A planet in its own sign disposes of itself. */
  of: Record<PlanetId, PlanetId>
  /**
   * Loops every chain ends in, each starting with its member listed first in the planet order: one planet
   * in its own sign, two in mutual reception, or more.
   */
  cycles: PlanetId[][]
  /** The only planet every chain ends at, in its own sign; null when the chains end in several loops or in a longer one. */
  final: PlanetId | null
  /** Steps from each planet to the loop its chain ends in; 0 for the members of a loop. */
  depth: Record<PlanetId, number>
}

const order = (id: PlanetId) => PLANET_IDS.indexOf(id)

export function dispositorsOf(chart: Chart, system: RulershipSystem): Dispositors {
  const of = Object.fromEntries(PLANET_IDS.map((id) => [id, signRuler(chart.points[id].sign, system)])) as Record<PlanetId, PlanetId>
  const cycles: PlanetId[][] = []
  const inCycle = new Set<PlanetId>()
  for (const start of PLANET_IDS) {
    const path: PlanetId[] = []
    let current = start
    while (!path.includes(current)) {
      path.push(current)
      current = of[current]
    }
    const cycle = path.slice(path.indexOf(current))
    if (cycle.some((id) => inCycle.has(id))) continue
    const first = cycle.reduce((a, b) => (order(b) < order(a) ? b : a))
    const rotated = [...cycle.slice(cycle.indexOf(first)), ...cycle.slice(0, cycle.indexOf(first))]
    rotated.forEach((id) => inCycle.add(id))
    cycles.push(rotated)
  }
  cycles.sort((a, b) => order(a[0]) - order(b[0]))
  const depth = {} as Record<PlanetId, number>
  for (const id of PLANET_IDS) {
    let steps = 0
    for (let current = id; !inCycle.has(current); current = of[current]) steps++
    depth[id] = steps
  }
  const final = cycles.length === 1 && cycles[0].length === 1 ? cycles[0][0] : null
  return { system, of, cycles, final, depth }
}

/** Pairs of planets each in the other's sign. */
export const mutualReceptions = (d: Dispositors): PlanetId[][] => d.cycles.filter((c) => c.length === 2)
