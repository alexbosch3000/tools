// Facts that a reading rests on: aspects, figures, bodies near an angle, ranks and structural roles of the planets.
import { stelliums, type Stellium } from '../astro/analysis'
import { diff180, signOf } from '../astro/angles'
import { findAspects, findPatterns, READING_ASPECTS, strengthOf, type Aspect, type Pattern, type Strength } from '../astro/aspects'
import { aspectPoints, type Chart } from '../astro/chart'
import { signRuler } from '../astro/dignities'
import type { AngleName } from '../astro/houses'
import { ASPECTS, BODY_IDS, PLANET_IDS, type AspectNature, type BodyId, type PlanetId } from '../astro/zodiac'
import { ANGLE_NAMES, angleLongitudes } from '../dominance/angularity'
import { PRESETS, type DominanceConfig } from '../dominance/config'
import { dispositorsOf } from '../dominance/dispositors'
import { computeDominance, ranksOf } from '../dominance/engine'

export interface ReadingAspect extends Aspect {
  strength: Strength
  nature: AspectNature
  /** The signs of the two points are not at the distance that the aspect implies: it then weighs less. */
  outOfSign: boolean
}

export interface Figure extends Pattern {
  /** Aspects that draw the figure, tightest first. */
  aspects: ReadingAspect[]
  /** Widest orb of the figure: it sets its strength. */
  maxOrb: number
}

export interface NearAngle {
  body: BodyId
  angle: AngleName
  /** Degrees from the angle, negative before it in the order of the zodiac. */
  offset: number
}

export interface Standing {
  id: PlanetId
  rank: number
  /** Gap between the best and the worst rank, under the active profile and every shipped one. */
  spread: number
  /** First or second in more than half of the shipped profiles, whatever the active one: the tensions do not change with it. */
  dominant: boolean
}

export type Role =
  | { kind: 'chartRuler' | 'sectLight' | 'finalDispositor' }
  | { kind: 'dispositor'; of: 'sun' | 'moon' }
  | { kind: 'apex'; figure: Figure }
  | { kind: 'exactAspect'; aspect: ReadingAspect }
  | { kind: 'nearAngle'; near: NearAngle }

export interface Facts {
  chart: Chart
  /** Without a known birth time, nothing below depends on the angles or the houses. */
  timeKnown: boolean
  /** Conjunctions, oppositions, trines, squares, sextiles and quincunxes, tightest first. */
  aspects: ReadingAspect[]
  /** Figures between the ten planets, and the Ascendant and Midheaven when the birth time is known. */
  figures: Figure[]
  stelliums: Stellium[]
  nearAngles: NearAngle[]
  /** Traditional ruler of the Ascendant. */
  chartRuler: PlanetId | null
  /** The most dominant planet first; empty without a birth time, since the scores depend on the angles. */
  ranking: Standing[]
  /** What gives each planet a particular place in the chart. */
  roles: Record<PlanetId, Role[]>
}

export interface ReadingOptions {
  timeUnknown: boolean
  /** Dominance profile in use. */
  profile: DominanceConfig
}

/** A body this close to an angle, in degrees, stands out. */
export const NEAR_ANGLE = 8
/** Gap of ranks up to which a dominant is robust, and from which it depends on the profile. */
export const ROBUST_SPREAD = 2
export const DEPENDENT_SPREAD = 4
/** Ranks that make a planet dominant, in more than half of the shipped profiles. */
const TOP_RANKS = 2

const ANGLES: readonly string[] = ANGLE_NAMES
export const isAngle = (id: string): id is AngleName => ANGLES.includes(id)
export const isPlanet = (id: string): id is PlanetId => (PLANET_IDS as readonly string[]).includes(id)
/** Chiron and the calculated points: they complete a reading and never carry a conclusion alone. */
export const isSecondary = (id: string): boolean => !isAngle(id) && !isPlanet(id)
export const involves = (aspect: Aspect, id: string): boolean => aspect.a === id || aspect.b === id
export const otherEnd = (aspect: Aspect, id: string): string => (aspect.a === id ? aspect.b : aspect.a)

export function signIn(chart: Chart, id: string): number {
  return isAngle(id) ? signOf(angleLongitudes(chart)[id]) : chart.points[id as BodyId].sign
}

/** Signs from one sign to another by the shortest way, 0 to 6. */
export const signGap = (a: number, b: number): number => Math.min(Math.abs(a - b), 12 - Math.abs(a - b))

/** An aspect with its strength and its signs. An angle that is not a whole number of signs, such as 45° or 72°, implies no distance between signs. */
export function readAspect(chart: Chart, aspect: Aspect): ReadingAspect {
  const info = ASPECTS.find((x) => x.id === aspect.type)!
  const gap = signGap(signIn(chart, aspect.a), signIn(chart, aspect.b))
  return { ...aspect, strength: strengthOf(aspect.orb), nature: info.nature, outOfSign: info.angle % 30 === 0 && gap !== info.angle / 30 }
}

function readAspects(chart: Chart, timeKnown: boolean): ReadingAspect[] {
  const ids = BODY_IDS.filter((id) => timeKnown || id !== 'fortune')
  return findAspects(aspectPoints(chart, ids, timeKnown), { ...chart.settings, aspects: READING_ASPECTS }).map((aspect) => readAspect(chart, aspect))
}

/** Figures between the ten planets, and the Ascendant and Midheaven when the birth time is known. */
export function readFigures(chart: Chart, timeKnown: boolean, aspects = readAspects(chart, timeKnown)): Figure[] {
  // Every pair of points is linked in each kind of figure: its aspects are those between its points.
  return findPatterns([...PLANET_IDS, ...(timeKnown ? ['asc', 'mc'] : [])], aspects).map((pattern) => {
    const own = aspects.filter((x) => pattern.points.includes(x.a) && pattern.points.includes(x.b))
    return { ...pattern, aspects: own, maxOrb: Math.max(...own.map((x) => x.orb)) }
  })
}

function readNearAngles(chart: Chart): NearAngle[] {
  const angles = angleLongitudes(chart)
  return BODY_IDS.filter((id) => id !== 'fortune')
    .flatMap((body) => ANGLE_NAMES.map((angle) => ({ body, angle, offset: diff180(angles[angle], chart.points[body].lon) })))
    .filter((near) => Math.abs(near.offset) <= NEAR_ANGLE)
    .sort((a, b) => Math.abs(a.offset) - Math.abs(b.offset))
}

function readRanking(chart: Chart, profile: DominanceConfig): Standing[] {
  const shipped = PRESETS.map((preset) => ranksOf(computeDominance(chart, preset)))
  return computeDominance(chart, profile).planets.map(({ id, rank }) => {
    const others = shipped.map((ranks) => ranks[id])
    const all = [rank, ...others]
    return {
      id, rank, spread: Math.max(...all) - Math.min(...all),
      dominant: others.filter((other) => other <= TOP_RANKS).length * 2 > shipped.length,
    }
  })
}

const APEX_FIGURES: readonly Pattern['type'][] = ['tSquare', 'yod', 'kite']
export const apexOf = (figure: Pattern): string | null => (APEX_FIGURES.includes(figure.type) ? figure.points[0] : null)

function readRoles({ chart, chartRuler, timeKnown, nearAngles, figures, aspects }: Omit<Facts, 'roles'>): Facts['roles'] {
  const roles = Object.fromEntries(PLANET_IDS.map((id) => [id, []])) as unknown as Facts['roles']
  if (chartRuler) roles[chartRuler].push({ kind: 'chartRuler' })
  if (timeKnown) roles[chart.isDay ? 'sun' : 'moon'].push({ kind: 'sectLight' })
  const dispositors = dispositorsOf(chart, 'traditional')
  for (const of of ['sun', 'moon'] as const) roles[dispositors.of[of]].push({ kind: 'dispositor', of })
  if (dispositors.final) roles[dispositors.final].push({ kind: 'finalDispositor' })
  for (const near of nearAngles) if (isPlanet(near.body)) roles[near.body].push({ kind: 'nearAngle', near })
  for (const figure of figures) {
    const apex = apexOf(figure)
    if (apex && isPlanet(apex)) roles[apex].push({ kind: 'apex', figure })
  }
  for (const aspect of aspects) {
    if (aspect.strength !== 'veryStrong' || isSecondary(aspect.a) || isSecondary(aspect.b)) continue
    for (const id of [aspect.a, aspect.b]) if (isPlanet(id)) roles[id].push({ kind: 'exactAspect', aspect })
  }
  return roles
}

export function readFacts(chart: Chart, { timeUnknown, profile }: ReadingOptions): Facts {
  const timeKnown = !timeUnknown
  const aspects = readAspects(chart, timeKnown)
  const facts = {
    chart, timeKnown, aspects,
    figures: readFigures(chart, timeKnown, aspects),
    stelliums: stelliums(chart).filter((s) => timeKnown || s.by === 'sign'),
    nearAngles: timeKnown ? readNearAngles(chart) : [],
    chartRuler: timeKnown ? signRuler(signOf(chart.houses.asc), 'traditional') : null,
    ranking: timeKnown ? readRanking(chart, profile) : [],
  }
  return { ...facts, roles: readRoles(facts) }
}

