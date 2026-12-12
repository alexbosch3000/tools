// Chart wheel geometry: longitude to screen angle, and spreading of glyphs that would overlap.
import { diff180, norm360 } from '../astro/angles'

/**
 * Screen position of a longitude on a wheel of radius `r` centred on (0, 0): `reference` (the
 * Ascendant, or 0 Aries) sits at 9 o'clock and longitudes increase counter-clockwise. SVG y points down.
 */
export function polar(lon: number, r: number, reference: number): [number, number] {
  const theta = ((180 + lon - reference) * Math.PI) / 180
  return [r * Math.cos(theta), -r * Math.sin(theta)]
}

interface Cluster {
  /** Indexes into the input, in increasing unwrapped longitude. */
  members: number[]
  /** Sum of the unwrapped longitudes of the members. */
  sum: number
}

/**
 * Display longitudes for glyphs at the given longitudes, at least `minGap` degrees apart, each glyph
 * moved as little as possible and the zodiac order kept. The circle is cut at the widest empty arc;
 * glyphs are then taken in order and overlapping groups are fanned out around their mean, merging
 * with the previous group until nothing overlaps.
 */
export function spreadLongitudes(lons: readonly number[], minGap: number): number[] {
  const n = lons.length
  if (n === 0) return []
  const gap = Math.min(minGap, 360 / n)
  const order = lons.map((lon, i) => ({ lon: norm360(lon), i })).sort((a, b) => a.lon - b.lon)

  // Start right after the widest empty arc, so that no group straddles the cut.
  let first = 0
  let widest = -1
  for (let k = 0; k < n; k++) {
    const empty = norm360(order[k].lon - order[(k + n - 1) % n].lon) || (n === 1 ? 360 : 0)
    if (empty > widest) {
      widest = empty
      first = k
    }
  }
  const x = new Map<number, number>()
  let previous = -Infinity
  for (let k = 0; k < n; k++) {
    const o = order[(first + k) % n]
    let value = o.lon
    while (value < previous) value += 360
    x.set(o.i, value)
    previous = value
  }

  const span = (c: Cluster) => (c.members.length - 1) * gap
  const start = (c: Cluster) => c.sum / c.members.length - span(c) / 2
  const end = (c: Cluster) => start(c) + span(c)
  const clusters: Cluster[] = []
  for (let k = 0; k < n; k++) {
    const i = order[(first + k) % n].i
    clusters.push({ members: [i], sum: x.get(i)! })
    while (clusters.length > 1) {
      const last = clusters[clusters.length - 1]
      const before = clusters[clusters.length - 2]
      if (start(last) - end(before) >= gap - 1e-9) break
      clusters.splice(clusters.length - 2, 2, { members: [...before.members, ...last.members], sum: before.sum + last.sum })
    }
  }

  const result = new Array<number>(n)
  for (const c of clusters) {
    c.members.forEach((i, j) => {
      result[i] = norm360(start(c) + j * gap)
    })
  }
  return result
}

/** Smallest circular distance between any two display longitudes, to check a layout. */
export function minimumGap(values: readonly number[]): number {
  let min = 360
  for (let i = 0; i < values.length; i++) {
    for (let j = i + 1; j < values.length; j++) min = Math.min(min, Math.abs(diff180(values[i], values[j])))
  }
  return min
}
