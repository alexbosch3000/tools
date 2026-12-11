// Aspect detection between chart points, with orbs that depend on the bodies involved, and aspect patterns.
import { diff180, separation } from './angles'
import { ASPECTS, type AspectId, type AspectInfo } from './zodiac'

export type PointKind = 'luminary' | 'planet' | 'point' | 'angle'

export interface AspectPoint {
  id: string
  lon: number
  /** Degrees per day; NaN when meaningless (angles), which leaves the aspect neither applying nor separating. */
  speed: number
  kind: PointKind
}

export interface Aspect {
  a: string
  b: string
  type: AspectId
  /** Distance from exactness, degrees, always positive. */
  orb: number
  /** Allowed orb for this pair, degrees. */
  maxOrb: number
  /** True when the aspect is getting closer to exact, false when separating, null when unknown. */
  applying: boolean | null
}

export interface AspectOptions {
  aspects: readonly AspectId[]
  /** Multiplies every orb: 1 is the default table, below 1 is stricter. */
  orbFactor: number
}

/** Orb for a pair: wider around the Sun and Moon, narrower for calculated points and angles. */
export function orbFor(info: AspectInfo, a: PointKind, b: PointKind, factor: number): number {
  let orb = info.orb
  if (info.major && (a === 'luminary' || b === 'luminary')) orb += info.id === 'sextile' ? 1 : 2
  if (a === 'point' || b === 'point' || a === 'angle' || b === 'angle') orb *= 0.6
  return orb * factor
}

function isApplying(a: AspectPoint, b: AspectPoint, angle: number): boolean | null {
  if (!Number.isFinite(a.speed) || !Number.isFinite(b.speed)) return null
  const signed = diff180(a.lon, b.lon)
  const distance = Math.abs(signed)
  // Rate of change of the separation, then of the gap between separation and exact angle.
  const separationRate = Math.sign(signed || 1) * (b.speed - a.speed)
  const gap = distance - angle
  if (Math.abs(separationRate) < 1e-9) return null
  return gap === 0 ? false : Math.sign(gap) * separationRate < 0
}

function aspectBetween(a: AspectPoint, b: AspectPoint, options: AspectOptions, kindFactor = 1): Aspect | null {
  const distance = separation(a.lon, b.lon)
  let best: Aspect | null = null
  for (const info of ASPECTS) {
    if (!options.aspects.includes(info.id)) continue
    const maxOrb = orbFor(info, a.kind, b.kind, options.orbFactor) * kindFactor
    const orb = Math.abs(distance - info.angle)
    if (orb <= maxOrb && (!best || orb < best.orb)) {
      best = { a: a.id, b: b.id, type: info.id, orb, maxOrb, applying: isApplying(a, b, info.angle) }
    }
  }
  return best
}

const skipPair = (a: AspectPoint, b: AspectPoint) =>
  (a.kind === 'angle' || a.kind === 'point') && (b.kind === 'angle' || b.kind === 'point')

/** Aspects within one chart. Point-to-point and angle-to-angle pairs are ignored. */
export function findAspects(points: readonly AspectPoint[], options: AspectOptions): Aspect[] {
  const result: Aspect[] = []
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (skipPair(points[i], points[j])) continue
      const aspect = aspectBetween(points[i], points[j], options)
      if (aspect) result.push(aspect)
    }
  }
  return result.sort((x, y) => x.orb - y.orb)
}

/** Orbs of transits are a fraction of natal orbs: a transit lasts, only its exact phase is significant. */
export const TRANSIT_ORB_FACTOR = 0.3

/** Aspects from moving points (transits) to natal points. */
export function findCrossAspects(moving: readonly AspectPoint[], natal: readonly AspectPoint[], options: AspectOptions): Aspect[] {
  const result: Aspect[] = []
  for (const m of moving) {
    for (const n of natal) {
      if (skipPair(m, n)) continue
      const aspect = aspectBetween(m, { ...n, speed: 0 }, options, TRANSIT_ORB_FACTOR)
      if (aspect) result.push(aspect)
    }
  }
  return result.sort((x, y) => x.orb - y.orb)
}

export type PatternId = 'grandTrine' | 'tSquare' | 'grandCross' | 'yod'

export interface Pattern {
  type: PatternId
  /** Points of the figure; for a T-square and a Yod the apex comes first. */
  points: string[]
}

/**
 * Classical aspect figures among the given points: grand trine, T-square, grand cross and Yod
 * ("finger of God"). `aspects` must include quincunxes for the Yod to be found.
 */
export function findPatterns(ids: readonly string[], aspects: readonly Aspect[]): Pattern[] {
  const has = (a: string, b: string, type: AspectId) =>
    aspects.some((x) => x.type === type && ((x.a === a && x.b === b) || (x.a === b && x.b === a)))
  const patterns: Pattern[] = []
  const n = ids.length
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        const [a, b, c] = [ids[i], ids[j], ids[k]]
        if (has(a, b, 'trine') && has(b, c, 'trine') && has(a, c, 'trine')) patterns.push({ type: 'grandTrine', points: [a, b, c] })
      }
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const [a, b] = [ids[i], ids[j]]
      const apexes = ids.filter((c) => c !== a && c !== b)
      if (has(a, b, 'opposition')) {
        for (const c of apexes) {
          if (has(a, c, 'square') && has(b, c, 'square')) patterns.push({ type: 'tSquare', points: [c, a, b] })
        }
      }
      if (has(a, b, 'sextile')) {
        for (const c of apexes) {
          if (has(a, c, 'quincunx') && has(b, c, 'quincunx')) patterns.push({ type: 'yod', points: [c, a, b] })
        }
      }
    }
  }
  // Two oppositions squaring each other form a grand cross, which contains four T-squares: report
  // the cross instead of them.
  const oppositions = aspects.filter((x) => x.type === 'opposition' && ids.includes(x.a) && ids.includes(x.b))
  const crosses: Pattern[] = []
  for (let i = 0; i < oppositions.length; i++) {
    for (let j = i + 1; j < oppositions.length; j++) {
      const [p, q] = [oppositions[i], oppositions[j]]
      const members = [p.a, p.b, q.a, q.b]
      if (new Set(members).size < 4) continue
      if ([p.a, p.b].every((x) => [q.a, q.b].every((y) => has(x, y, 'square')))) {
        crosses.push({ type: 'grandCross', points: members })
      }
    }
  }
  const inCross = (p: Pattern) => crosses.some((c) => p.points.every((id) => c.points.includes(id)))
  return [...patterns.filter((p) => p.type !== 'tSquare' || !inCross(p)), ...crosses]
}
