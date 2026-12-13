// Aspects drawn on the 3D sphere: one selection rule shared by the scene and the texts that count them.
import type { Chart } from '../astro/chart'
import { ASPECT_COLORS, ASPECTS, type AspectId, type BodyId } from '../astro/zodiac'

export interface SkyAspect {
  a: string
  b: string
  type: AspectId
  color: string
  major: boolean
  orb: number
  maxOrb: number
  /** Closeness to exactness: 0 at the edge of the orb, 1 when exact. */
  strength: number
}

/**
 * Aspects of a chart between the displayed bodies, plus the Ascendant and Midheaven when the angles
 * are shown. Conjunctions are left out: both points sit at the same place, so there is no chord to draw.
 */
export function skyAspects(chart: Chart, bodies: readonly BodyId[], withAngles: boolean): SkyAspect[] {
  const shown = new Set<string>(bodies)
  if (withAngles) {
    shown.add('asc')
    shown.add('mc')
  }
  return chart.aspects
    .filter((a) => a.type !== 'conjunction' && shown.has(a.a) && shown.has(a.b))
    .map((a) => {
      const info = ASPECTS.find((x) => x.id === a.type)!
      return {
        a: a.a, b: a.b, type: a.type, color: ASPECT_COLORS[info.nature], major: info.major,
        orb: a.orb, maxOrb: a.maxOrb, strength: Math.max(0, Math.min(1, 1 - a.orb / a.maxOrb)),
      }
    })
}
