// Aspect detection between chart points, with orbs that depend on the bodies involved, and aspect patterns.
import { diff180, separation } from './angles'
import { ORB_SETS, orbFor, type OrbSetId, type PointKind } from './orbs'
import { ASPECTS, type AspectId } from './zodiac'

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

/** How strong an aspect is, by its orb: upper limit of each grade in degrees, from the grid of the reading contract. */
export const STRENGTH_LIMITS = { veryStrong: 1, strong: 3, notable: 5, secondary: 8, loose: Infinity } as const
export type Strength = keyof typeof STRENGTH_LIMITS

export const strengthOf = (orb: number): Strength =>
  (Object.keys(STRENGTH_LIMITS) as Strength[]).find((strength) => orb < STRENGTH_LIMITS[strength])!

/** Aspects that figures and readings use, whatever aspects the settings tick. */
export const READING_ASPECTS: readonly AspectId[] = ['conjunction', 'opposition', 'trine', 'square', 'sextile', 'quincunx']

export interface AspectOptions {
  aspects: readonly AspectId[]
  orbSet: OrbSetId
  /** Multiplies every orb: 1 is the table of the set, below 1 is stricter. */
  orbFactor: number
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
    const maxOrb = orbFor(info, a.kind, b.kind, options.orbSet, options.orbFactor) * kindFactor
    const orb = Math.abs(distance - info.angle)
    if (orb <= maxOrb && (!best || orb < best.orb)) {
      best = { a: a.id, b: b.id, type: info.id, orb, maxOrb, applying: isApplying(a, b, info.angle) }
    }
  }
  return best
}

/** Aspects within one chart, but for the pairs that the orb set ignores. */
export function findAspects(points: readonly AspectPoint[], options: AspectOptions): Aspect[] {
  const result: Aspect[] = []
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (ORB_SETS[options.orbSet].ignores(points[i].kind, points[j].kind)) continue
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
      if (ORB_SETS[options.orbSet].ignores(m.kind, n.kind)) continue
      const aspect = aspectBetween(m, { ...n, speed: 0 }, options, TRANSIT_ORB_FACTOR)
      if (aspect) result.push(aspect)
    }
  }
  return result.sort((x, y) => x.orb - y.orb)
}

export type PatternId = 'grandTrine' | 'tSquare' | 'grandCross' | 'yod' | 'kite' | 'mysticRectangle'

export interface Pattern {
  type: PatternId
  /** Points of the figure; for a T-square, a Yod and a kite the apex comes first. */
  points: string[]
}

const linkedBy = (aspects: readonly Aspect[]) => (a: string, b: string, type: AspectId) =>
  aspects.some((x) => x.type === type && ((x.a === a && x.b === b) || (x.a === b && x.b === a)))

/** Pairs of oppositions that share no point. */
function oppositionPairs(ids: readonly string[], aspects: readonly Aspect[]): [Aspect, Aspect][] {
  const oppositions = aspects.filter((x) => x.type === 'opposition' && ids.includes(x.a) && ids.includes(x.b))
  return oppositions.flatMap((p, i) => oppositions.slice(i + 1)
    .filter((q) => new Set([p.a, p.b, q.a, q.b]).size === 4).map((q): [Aspect, Aspect] => [p, q]))
}

/**
 * The four figures that a dominance profile can reward: grand trine, T-square, grand cross and Yod
 * ("finger of God"). `aspects` must include quincunxes for the Yod to be found.
 */
export function findScoredPatterns(ids: readonly string[], aspects: readonly Aspect[]): Pattern[] {
  const has = linkedBy(aspects)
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
  const crosses = oppositionPairs(ids, aspects)
    .filter(([p, q]) => [p.a, p.b].every((x) => [q.a, q.b].every((y) => has(x, y, 'square'))))
    .map(([p, q]): Pattern => ({ type: 'grandCross', points: [p.a, p.b, q.a, q.b] }))
  const inCross = (p: Pattern) => crosses.some((c) => p.points.every((id) => c.points.includes(id)))
  return [...patterns.filter((p) => p.type !== 'tSquare' || !inCross(p)), ...crosses]
}

/**
 * Every figure read in a chart: the scored ones, the kite and the mystic rectangle. A kite is a grand trine
 * with a fourth point opposite one corner and in sextile with the other two: it replaces that grand trine.
 */
export function findPatterns(ids: readonly string[], aspects: readonly Aspect[]): Pattern[] {
  const has = linkedBy(aspects)
  const scored = findScoredPatterns(ids, aspects)
  const kites = scored.filter((p) => p.type === 'grandTrine').flatMap(({ points: [a, b, c] }) =>
    [[a, b, c], [b, a, c], [c, a, b]].flatMap(([facing, left, right]) => ids
      .filter((apex) => has(apex, facing, 'opposition') && has(apex, left, 'sextile') && has(apex, right, 'sextile'))
      .map((apex): Pattern => ({ type: 'kite', points: [apex, facing, left, right] }))))
  const rectangles = oppositionPairs(ids, aspects)
    .filter(([p, q]) => [[q.a, q.b], [q.b, q.a]].some(([x, y]) =>
      has(p.a, x, 'sextile') && has(p.b, y, 'sextile') && has(p.a, y, 'trine') && has(p.b, x, 'trine')))
    .map(([p, q]): Pattern => ({ type: 'mysticRectangle', points: [p.a, p.b, q.a, q.b] }))
  const inKite = (p: Pattern) => kites.some((kite) => p.points.every((id) => kite.points.includes(id)))
  return [...scored.filter((p) => p.type !== 'grandTrine' || !inKite(p)), ...kites, ...rectangles]
}
