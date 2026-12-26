// Compares a chart with what Astrotheme or Astro.com displays: one set of tolerances and accepted differences for the code (`make test`) and for the published site (`make compare-site`).
import { diff180, separation } from '../angles'
import { DEFAULT_SETTINGS, type ChartSettings } from '../chart'
import { ASPECTS, MINOR_IDS, POINT_IDS } from '../zodiac'
import type astrodienst from './astrodienst.json'
import type astrotheme from './astrotheme.json'

/**
 * astrotheme.json was copied by hand from www.astrotheme.fr, whose settings were: tropical zodiac, Placidus,
 * true node, true Lilith, "sauts Astrotheme" on. Longitudes, cusps and orbs are in degrees, from values the site
 * rounds to the minute; `points` gives the longitude and the house. The four asteroids are kept with the rest of the
 * results, although SkyChart does not compute them. Coordinates are those the site displays, also rounded to the minute.
 */
export type AstrothemeChart = (typeof astrotheme)[number]
/**
 * astrodienst.json holds what the sheets "Carte natale (Feuille de données)" of www.astro.com show with the default
 * settings: tropical zodiac, Placidus, mean Lilith, both nodes. `points` gives the longitude, the house, the speed per
 * day, the latitude and the declination, in degrees, from values rounded to the arc second. An aspect gives its orb,
 * rounded to the minute, and whether it is applying (`a`) or separating (`s`); its node is the mean one.
 */
export type AstrodienstChart = (typeof astrodienst)[number]

/** What the comparison reads of a chart: the result of `computeChart` has it, and so does an export of the site. */
export interface ComparedChart {
  houses: { system: string; cusps: readonly number[]; asc: number; mc: number }
  points: Readonly<Record<string, { lon: number; lat: number; dec: number; speed: number; house: number; retrograde: boolean }>>
  aspects: readonly { a: string; b: string; type: string; orb: number; applying: boolean | null }[]
}

export type CheckGroup = 'birth' | 'positions' | 'motion' | 'angles' | 'houses' | 'orbs' | 'aspects' | 'phases'

export interface Check {
  group: CheckGroup
  item: string
  /** Distance to the value of the site in degrees, null when the values are equal or different. */
  gap: number | null
  /** What differs from the site beyond the tolerance, null when nothing does. */
  error: string | null
}

export interface Comparison {
  checks: Check[]
  /** Differences of convention met in this chart: known, explained in the README, and not errors. */
  accepted: string[]
}

const MINUTE = 1 / 60
const SECOND = 1 / 3600

const ASTROTHEME = {
  /** Half a minute of rounding on their side, up to 0.33' between the two ephemerides. */
  position: 0.85 * MINUTE,
  /** Rounded coordinates move the cusps by more than the rounding of the cusps themselves. */
  angle: 1.25 * MINUTE,
  /** An orb adds up the rounding of the orb itself and that of the coordinates. */
  orb: 1.5 * MINUTE,
  /** The osculating apogee magnifies small differences between lunar theories: 2.1' in 99 % of cases. */
  trueLilith: 2 * MINUTE,
}

const ASTRODIENST = {
  /** The two ephemerides differ by up to 0.33' in longitude; the true node by a little more. */
  position: 20 * SECOND,
  latitude: 25 * SECOND,
  speed: 4 * SECOND,
  angle: 1.5 * SECOND,
  orb: MINUTE,
}

/** Two lists of places do not put a city at the same point: up to 4.4' between ours and theirs. */
const PLACE_TOLERANCE = 0.1

/** Inside the polar circle Astrotheme takes the setting point for the Ascendant: angles, houses and lots differ. */
const REVERSED_ASCENDANT = 'tromso-1990'

const EVERY_ASPECT = ASPECTS.map((a) => a.id)
/** Settings of SkyChart that follow each site. The sheets of Astro.com show both nodes: each one needs its chart. */
export const SITE_SETTINGS = {
  astrotheme: { ...DEFAULT_SETTINGS, lilithType: 'true', orbSet: 'astrotheme', aspects: EVERY_ASPECT },
  astrodienst: { ...DEFAULT_SETTINGS, nodeType: 'mean', orbSet: 'astrodienst', aspects: EVERY_ASPECT },
  astrodienstTrueNode: { ...DEFAULT_SETTINGS, orbSet: 'astrodienst', aspects: EVERY_ASPECT },
} satisfies Record<string, ChartSettings>

const inMinutes = (degrees: number) => `${(degrees * 60).toFixed(2)}'`

function near(group: CheckGroup, item: string, actual: number, expected: number, tolerance: number): Check {
  const gap = Math.abs(diff180(actual, expected))
  return { group, item, gap, error: gap < tolerance ? null : `${item}: ${inMinutes(gap)} away, ${inMinutes(tolerance)} allowed` }
}

function same(group: CheckGroup, item: string, actual: string | number, expected: string | number): Check {
  return { group, item, gap: null, error: actual === expected ? null : `${item}: ${actual} instead of ${expected}` }
}

const nameOf = (x: { a: string; type: string; b: string }) => `${x.a} ${x.type} ${x.b}`

/** One check per aspect found on either side. */
function sameAspects(actual: readonly string[], expected: readonly string[]): Check[] {
  return [...new Set([...expected, ...actual])].map((item) => ({
    group: 'aspects', item, gap: null,
    error: !actual.includes(item) ? `${item}: missing` : !expected.includes(item) ? `${item}: not listed by the site` : null,
  }))
}

/**
 * House where Astrotheme counts a body: the next one when its cusp is less than 1° ahead, or 2° for the Ascendant
 * and the Midheaven (https://www.astrotheme.com/astrology_houses.php), a convention SkyChart does not follow.
 */
function houseWithJump(lon: number, house: number, cusps: readonly number[]): number {
  const next = (house % 12) + 1
  return diff180(lon, cusps[next - 1]) < (next === 1 || next === 10 ? 2 : 1) ? next : house
}

/** `chart` is computed with `SITE_SETTINGS.astrotheme`. */
export function compareWithAstrotheme(ref: AstrothemeChart, chart: ComparedChart): Comparison {
  const { houses, points } = chart
  const reversed = ref.id === REVERSED_ASCENDANT
  const listed = (ref.aspects as [string, string, string, number][]).map(([a, type, b, orb]) => ({ a, type, b, orb }))
  const bodies = Object.entries(ref.points) as [string, [lon: number, house: number]][]
  const isPoint = (id: string) => (POINT_IDS as readonly string[]).includes(id)
  const longitudeOf = (id: string) => (id === 'asc' ? houses.asc : id === 'mc' ? houses.mc : points[id].lon)
  /** The site lists the aspects of Chiron and of the calculated points apart, SkyChart gives them narrower orbs. */
  const isListed = ({ a, b }: { a: string; b: string }) =>
    [a, b].every((id) => !(MINOR_IDS as readonly string[]).includes(id) && !isPoint(id) && !(reversed && id === 'asc'))

  const checks: Check[] = [
    ...bodies.filter(([id]) => id !== 'fortune').map(([id, [lon]]) =>
      near('positions', id, points[id].lon, lon, id === 'lilith' ? ASTROTHEME.trueLilith : ASTROTHEME.position)),
    ...bodies.filter(([id]) => !isPoint(id)).map(([id]) =>
      same('motion', `${id} motion`, points[id].retrograde ? 'retrograde' : 'direct', (ref.retrograde as string[]).includes(id) ? 'retrograde' : 'direct')),
    near('angles', 'Midheaven', houses.mc, ref.cusps[9], ASTROTHEME.angle),
    ...listed.filter((x) => !(reversed && x.b === 'asc')).map((x) => {
      const { angle } = ASPECTS.find((aspect) => aspect.id === x.type)!
      return near('orbs', `orb of ${nameOf(x)}`, Math.abs(separation(longitudeOf(x.a), longitudeOf(x.b)) - angle), x.orb, ASTROTHEME.orb)
    }),
    ...sameAspects(chart.aspects.filter(isListed).map(nameOf), listed.filter(isListed).map(nameOf)),
  ]

  if (reversed) {
    checks.push(near('angles', 'Descendant', houses.asc + 180, ref.cusps[0], ASTROTHEME.angle))
    return { checks, accepted: ['Astrotheme takes the setting point for the Ascendant: houses, Part of Fortune and aspects of the Ascendant left out'] }
  }

  const jumps: string[] = []
  checks.push(
    ...ref.cusps.map((cusp, i) => near('angles', `cusp ${i + 1}`, houses.cusps[i], cusp, ASTROTHEME.angle)),
    near('angles', 'Part of Fortune', points.fortune.lon, ref.points.fortune[0], ASTROTHEME.angle),
    ...bodies.map(([id, [, house]]) => {
      const own = points[id].house
      const theirs = houseWithJump(points[id].lon, own, houses.cusps)
      if (theirs !== own) jumps.push(`${id} ${own} -> ${theirs}`)
      return same('houses', `house of ${id}`, theirs, house)
    }),
  )
  return { checks, accepted: jumps.length ? [`"sauts Astrotheme", next house for a body just before its cusp: ${jumps.join(', ')}`] : [] }
}

/** `chart` is computed with `SITE_SETTINGS.astrodienst`, `withTrueNode` with `SITE_SETTINGS.astrodienstTrueNode`. */
export function compareWithAstrodienst(ref: AstrodienstChart, chart: ComparedChart, withTrueNode: ComparedChart): Comparison {
  const bodies = Object.entries(ref.points) as unknown as [string, [lon: number, house: number, speed: number, lat: number, dec: number]][]
  const listed = (ref.aspects as [string, string, string, number, string][]).map(([a, type, b, orb, phase]) => ({ a, type, b, orb, phase }))
  // The sheet has no Part of Fortune.
  const found = chart.aspects.filter((x) => x.a !== 'fortune' && x.b !== 'fortune')

  const checks: Check[] = [
    ...bodies.flatMap(([id, [lon, house, speed, lat, dec]]) => {
      const point = id === 'trueNode' ? withTrueNode.points.node : chart.points[id === 'meanNode' ? 'node' : id]
      return [
        near('positions', id, point.lon, lon, ASTRODIENST.position),
        near('positions', `${id} latitude`, point.lat, lat, ASTRODIENST.latitude),
        near('positions', `${id} declination`, point.dec, dec, ASTRODIENST.latitude),
        near('motion', `${id} speed`, point.speed, speed, ASTRODIENST.speed),
        same('houses', `house of ${id}`, point.house, house),
      ]
    }),
    same('angles', 'house system', chart.houses.system, ref.houseSystem),
    ...ref.cusps.map((cusp, i) => near('angles', `cusp ${i + 1}`, chart.houses.cusps[i], cusp, ASTRODIENST.angle)),
    ...sameAspects(found.map(nameOf), listed.map(nameOf)),
    ...listed.flatMap((x) => {
      const aspect = found.find((y) => nameOf(y) === nameOf(x))
      if (!aspect) return []
      const orb = near('orbs', `orb of ${nameOf(x)}`, aspect.orb, x.orb, ASTRODIENST.orb)
      // SkyChart gives no phase to the aspects of the angles, whose speed depends on the place.
      return aspect.applying === null ? [orb] : [orb, same('phases', `phase of ${nameOf(x)}`, aspect.applying ? 'a' : 's', x.phase)]
    }),
  ]
  return { checks, accepted: [] }
}

/** Compares the instant and the place SkyChart retains with those the site shows. */
export function compareBirth(ref: { utc: string; lat: number; lon: number }, birth: { utc: string; lat: number; lon: number }): Check[] {
  return [
    same('birth', 'UTC instant', birth.utc, ref.utc),
    near('birth', 'latitude', birth.lat, ref.lat, PLACE_TOLERANCE),
    near('birth', 'longitude', birth.lon, ref.lon, PLACE_TOLERANCE),
  ]
}
