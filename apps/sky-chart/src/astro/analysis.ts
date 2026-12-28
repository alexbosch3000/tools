// Chart synthesis: element and modality balance, hemispheres, dignities, rulerships, lunar phase, stelliums.
import { arc, signOf } from './angles'
import { isAboveHorizon, type Chart } from './chart'
import { houseOf } from './houses'
import {
  EXALTATIONS, PLANET_IDS, SIGNS, type BodyId, type Element, type Modality, type PlanetId,
} from './zodiac'

export interface Weighted<K extends string> {
  key: K
  /** Contributing points: planet ids, `asc` and `mc`. */
  members: string[]
}

/** Signs of the ten planets plus Ascendant and Midheaven, grouped by element and modality. */
export function balance(chart: Chart): { elements: Weighted<Element>[]; modalities: Weighted<Modality>[] } {
  const entries: [string, number][] = [
    ...PLANET_IDS.map((id): [string, number] => [id, chart.points[id].sign]),
    ['asc', signOf(chart.houses.asc)],
    ['mc', signOf(chart.houses.mc)],
  ]
  const elements = (['fire', 'earth', 'air', 'water'] as const).map((key) => ({
    key, members: entries.filter(([, s]) => SIGNS[s].element === key).map(([id]) => id),
  }))
  const modalities = (['cardinal', 'fixed', 'mutable'] as const).map((key) => ({
    key, members: entries.filter(([, s]) => SIGNS[s].modality === key).map(([id]) => id),
  }))
  return { elements, modalities }
}

/** Planets of a group, its Ascendant and Midheaven left out. */
export const planetCount = (group: Weighted<string>): number => group.members.filter((id) => id !== 'asc' && id !== 'mc').length

/** Planets that the first element or mode must have more than the next one to be a clear dominant. */
export const CLEAR_LEAD = 2

/** Group that clearly dominates the balance of the ten planets, null when none does. */
export function clearLeader<K extends string>(groups: readonly Weighted<K>[]): K | null {
  const [first, second] = [...groups].sort((a, b) => planetCount(b) - planetCount(a))
  return planetCount(first) - planetCount(second) >= CLEAR_LEAD ? first.key : null
}

/** A group with this number of planets or less is weak. */
const WEAK_COUNT = 1

export const weakGroups = <K extends string>(groups: readonly Weighted<K>[]): K[] =>
  groups.filter((group) => planetCount(group) <= WEAK_COUNT).map((group) => group.key)

/**
 * Planets on each side of the horizon and of the meridian, read on the ecliptic like the houses: a planet of
 * high latitude close to the horizon can have an altitude of the opposite sign.
 */
export interface Hemispheres {
  above: PlanetId[]
  below: PlanetId[]
  /** From the Midheaven to the Imum Coeli through the Ascendant. */
  east: PlanetId[]
  /** From the Imum Coeli to the Midheaven through the Descendant. */
  west: PlanetId[]
}

export function hemispheres(chart: Chart): Hemispheres {
  const result: Hemispheres = { above: [], below: [], east: [], west: [] }
  for (const id of PLANET_IDS) {
    const { lon } = chart.points[id]
    ;(isAboveHorizon(lon, chart.houses) ? result.above : result.below).push(id)
    ;(arc(chart.houses.mc, lon) < 180 ? result.east : result.west).push(id)
  }
  return result
}

export type Dignity = 'domicile' | 'exaltation' | 'exile' | 'fall'

/** Essential dignity of a planet in a sign; modern and traditional rulers both count as domicile. */
export function dignityOf(id: PlanetId, sign: number): Dignity | null {
  const rules = (s: number) => SIGNS[s].ruler === id || SIGNS[s].traditionalRuler === id
  if (rules(sign)) return 'domicile'
  const exaltation = EXALTATIONS[id]
  if (exaltation === sign) return 'exaltation'
  if (rules((sign + 6) % 12)) return 'exile'
  if (exaltation !== undefined && (exaltation + 6) % 12 === sign) return 'fall'
  return null
}

export interface HouseRuler {
  house: number
  cuspSign: number
  ruler: PlanetId
  /** House where the ruler stands. */
  rulerHouse: number
  rulerSign: number
}

/** Ruler of each house (modern ruler of the sign on its cusp) and where that ruler stands. */
export function houseRulers(chart: Chart): HouseRuler[] {
  return chart.houses.cusps.map((cusp, i) => {
    const cuspSign = signOf(cusp)
    const ruler = SIGNS[cuspSign].ruler
    return { house: i + 1, cuspSign, ruler, rulerHouse: chart.points[ruler].house, rulerSign: chart.points[ruler].sign }
  })
}

export interface MoonPhase {
  /** Moon minus Sun along the ecliptic, degrees in [0, 360). */
  elongation: number
  /** Illuminated fraction of the disc, 0 to 1. */
  illumination: number
  /** Index of the eight traditional phases, 0 = new Moon. */
  phase: number
  waxing: boolean
}

export function moonPhase(chart: Chart): MoonPhase {
  const elongation = arc(chart.points.sun.lon, chart.points.moon.lon)
  return {
    elongation,
    illumination: (1 - Math.cos((elongation * Math.PI) / 180)) / 2,
    phase: Math.floor(elongation / 45) % 8,
    waxing: elongation < 180,
  }
}

export interface Stellium {
  by: 'sign' | 'house'
  index: number
  members: PlanetId[]
}

/** Three planets or more in one sign or one house. */
export function stelliums(chart: Chart, minimum = 3): Stellium[] {
  const result: Stellium[] = []
  for (const by of ['sign', 'house'] as const) {
    const groups = new Map<number, PlanetId[]>()
    for (const id of PLANET_IDS) {
      const key = by === 'sign' ? chart.points[id].sign : chart.points[id].house
      groups.set(key, [...(groups.get(key) ?? []), id])
    }
    for (const [index, members] of groups) if (members.length >= minimum) result.push({ by, index, members })
  }
  return result
}

/** Planets whose house differs between two sets of cusps, e.g. when the birth time is uncertain. */
export function houseChanges(chart: Chart, cusps: readonly number[], ids: readonly BodyId[]): BodyId[] {
  return ids.filter((id) => houseOf(chart.points[id].lon, cusps) !== chart.points[id].house)
}
