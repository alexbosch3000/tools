// Life themes of the reading contract: the factors each one reads, then the aspects that agree or disagree with them.
import { dignityOf, type Dignity } from '../astro/analysis'
import { signOf } from '../astro/angles'
import { signRuler } from '../astro/dignities'
import { BODY_IDS, PLANET_IDS, SIGNS, type BodyId, type Element, type PlanetId } from '../astro/zodiac'
import { involves, isPlanet, isSecondary, signIn, type Facts, type ReadingAspect } from './facts'
import { isHarmonious, isTense } from './tensions'

export type ThemeId =
  | 'identity' | 'emotions' | 'thought' | 'love' | 'action' | 'vocation' | 'money' | 'family' | 'friends' | 'innerLife' | 'evolution'

type AngleFactor = 'asc' | 'mc' | 'ic'

interface ThemeSpec {
  id: ThemeId
  bodies: readonly BodyId[]
  angles?: readonly AngleFactor[]
  /** The ruler of the Ascendant is a factor. */
  chartRuler?: boolean
  /** Houses read with their sign, rulers and occupants. */
  houses?: readonly number[]
  /** Houses of which only the occupants count. */
  occupied?: readonly number[]
  element?: Element
  /** The Moon is a factor when it stands in one of the houses of relationships. */
  moonInRelation?: boolean
  /** The dominant element and mode are factors. */
  balance?: boolean
}

/** In the order of the contract, whose twelfth theme is the list of the tensions. */
export const THEMES: readonly ThemeSpec[] = [
  { id: 'identity', bodies: ['sun'], angles: ['asc'], chartRuler: true, balance: true },
  { id: 'emotions', bodies: ['moon'], houses: [4], element: 'water' },
  { id: 'thought', bodies: ['mercury'], houses: [3], element: 'air' },
  { id: 'love', bodies: ['venus'], houses: [7, 5], moonInRelation: true },
  { id: 'action', bodies: ['mars'], element: 'fire' },
  { id: 'vocation', bodies: ['saturn'], angles: ['mc'], houses: [10] },
  { id: 'money', bodies: ['venus', 'fortune'], houses: [2, 8] },
  { id: 'family', bodies: ['moon'], angles: ['ic'], houses: [4] },
  { id: 'friends', bodies: ['uranus', 'jupiter'], houses: [11] },
  { id: 'innerLife', bodies: ['neptune'], houses: [12], occupied: [4, 8, 12] },
  { id: 'evolution', bodies: ['node', 'chiron', 'saturn'] },
]

/** Houses of exchange, partnership and groups. */
const RELATION_HOUSES = [3, 7, 11]

export interface Placement {
  id: BodyId
  sign: number
  /** Null without a birth time. */
  house: number | null
  dignity: Dignity | null
}

export type Factor =
  | { kind: 'body'; place: Placement }
  | { kind: 'angle'; angle: AngleFactor; sign: number }
  | { kind: 'chartRuler'; place: Placement }
  | { kind: 'house'; house: number; sign: number; rulers: Placement[]; occupants: BodyId[] }
  | { kind: 'occupied'; houses: readonly number[]; occupants: BodyId[] }
  | { kind: 'element'; element: Element; members: PlanetId[] }
  | { kind: 'balance' }

/** What a theme leaves out without a birth time. */
export type Unread = AngleFactor | 'chartRuler' | 'houses' | 'fortune'

export interface ThemeReading {
  id: ThemeId
  factors: Factor[]
  /** Conjunctions, trines and sextiles of the planets and angles of the theme, tightest first. */
  agreeing: ReadingAspect[]
  /** Oppositions, squares and quincunxes of the same points. */
  disagreeing: ReadingAspect[]
  unread: Unread[]
}

/** Aspects wider than this say little about a theme. */
const NOTABLE = ['veryStrong', 'strong', 'notable']
const MAX_ASPECTS = 4

export function placementOf(id: BodyId, { chart, timeKnown }: Facts): Placement {
  const { sign, house } = chart.points[id]
  return { id, sign, house: timeKnown ? house : null, dignity: isPlanet(id) ? dignityOf(id, sign) : null }
}

/** Traditional ruler of a sign, then the modern one when it differs. */
export const rulersOf = (sign: number): PlanetId[] => [...new Set([signRuler(sign, 'traditional'), signRuler(sign, 'modern')])]

/** Planets and points of some houses; the Part of Fortune is read where a theme names it. */
const occupantsOf = (houses: readonly number[], { chart }: Facts) =>
  BODY_IDS.filter((id) => id !== 'fortune' && houses.includes(chart.points[id].house))

function readTheme(spec: ThemeSpec, facts: Facts): ThemeReading {
  const { chart, timeKnown, chartRuler } = facts
  const angles = spec.angles ?? []
  const houses = spec.houses ?? []
  const bodies: BodyId[] = spec.bodies.filter((id) => timeKnown || id !== 'fortune')
  if (spec.moonInRelation && timeKnown && RELATION_HOUSES.includes(chart.points.moon.house)) bodies.push('moon')

  const factors: Factor[] = bodies.map((id) => ({ kind: 'body', place: placementOf(id, facts) }))
  if (timeKnown) {
    factors.push(...angles.map((angle): Factor => ({ kind: 'angle', angle, sign: signIn(chart, angle) })))
    if (spec.chartRuler && chartRuler) factors.push({ kind: 'chartRuler', place: placementOf(chartRuler, facts) })
    factors.push(...houses.map((house): Factor => {
      const sign = signOf(chart.houses.cusps[house - 1])
      return { kind: 'house', house, sign, rulers: rulersOf(sign).map((id) => placementOf(id, facts)), occupants: occupantsOf([house], facts) }
    }))
    if (spec.occupied) factors.push({ kind: 'occupied', houses: spec.occupied, occupants: occupantsOf(spec.occupied, facts) })
  }
  if (spec.element) factors.push({ kind: 'element', element: spec.element, members: PLANET_IDS.filter((id) => SIGNS[chart.points[id].sign].element === spec.element) })
  if (spec.balance) factors.push({ kind: 'balance' })

  const subjects: string[] = [...bodies.filter(isPlanet), ...angles, ...(spec.chartRuler && chartRuler ? [chartRuler] : [])]
  const own = facts.aspects.filter((x) => NOTABLE.includes(x.strength) && !isSecondary(x.a) && !isSecondary(x.b) && subjects.some((id) => involves(x, id)))
  return {
    id: spec.id, factors,
    agreeing: own.filter((x) => isHarmonious(x) || x.type === 'conjunction').slice(0, MAX_ASPECTS),
    disagreeing: own.filter(isTense).slice(0, MAX_ASPECTS),
    unread: timeKnown ? [] : [
      ...angles, ...(spec.chartRuler ? ['chartRuler' as const] : []), ...(spec.bodies.includes('fortune') ? ['fortune' as const] : []), 'houses',
    ],
  }
}

export const readThemes = (facts: Facts): ThemeReading[] => THEMES.map((spec) => readTheme(spec, facts))
