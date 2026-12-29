// Aspects laid out as cards: the two points of each one with their signs and houses, and the choice of the points to look at.
import type { Chart } from '../astro/chart'
import { houseAcrossCusp } from '../astro/houses'
import type { BodyId } from '../astro/zodiac'
import { isAngle, readAspect, readFigures, signIn, type Figure, type ReadingAspect } from './facts'

export interface AspectEnd {
  id: string
  sign: number
  /** Null for an angle, and for every point when the birth time is unknown. */
  house: number | null
  /** House on the other side of a cusp less than 1° away; null away from the cusps. */
  houseAcross: number | null
}

export interface AspectCard {
  aspect: ReadingAspect
  ends: [AspectEnd, AspectEnd]
}

export interface AspectBoard {
  /** Points that can be picked: the displayed bodies, then the Ascendant and the Midheaven. */
  points: string[]
  /** Aspects between these points that the settings tick, tightest first. */
  cards: AspectCard[]
  /** Figures whose points can all be picked. */
  figures: Figure[]
}

function endOf(chart: Chart, id: string, timeKnown: boolean): AspectEnd {
  const point = timeKnown && !isAngle(id) ? chart.points[id as BodyId] : null
  return { id, sign: signIn(chart, id), house: point && point.house, houseAcross: point && houseAcrossCusp(point.lon, chart.houses.cusps) }
}

/** Without a birth time, the angles and the Part of Fortune are left out: they are those of noon. */
export function readAspectBoard(chart: Chart, bodies: readonly BodyId[], timeKnown: boolean): AspectBoard {
  const points = timeKnown ? [...bodies, 'asc', 'mc'] : bodies.filter((id) => id !== 'fortune')
  return {
    points,
    cards: chart.aspects.filter(({ a, b }) => points.includes(a) && points.includes(b)).map((aspect) => ({
      aspect: readAspect(chart, aspect), ends: [endOf(chart, aspect.a, timeKnown), endOf(chart, aspect.b, timeKnown)],
    })),
    figures: readFigures(chart, timeKnown).filter((figure) => figure.points.every((id) => points.includes(id))),
  }
}

/** Whether an aspect or a figure is shown: all of them without a pick, those of the point picked, or those that lie entirely between the points picked. */
export function isShown(members: readonly string[], picked: readonly string[]): boolean {
  if (picked.length === 0) return true
  return picked.length === 1 ? members.includes(picked[0]) : members.every((id) => picked.includes(id))
}
