// Orb sets: how far from exactness an aspect still counts, by aspect type and kind of points.
import type { AspectId, AspectInfo } from './zodiac'

export type PointKind = 'luminary' | 'planet' | 'point' | 'angle'

export const ORB_SET_IDS = ['skychart', 'astrotheme'] as const
export type OrbSetId = (typeof ORB_SET_IDS)[number]

export interface OrbSet {
  label: string
  /** Orb between two planets, degrees. */
  orbs: Readonly<Record<AspectId, number>>
  /** Orb of a pair from the orb between two planets. */
  adjust: (orb: number, info: AspectInfo, a: PointKind, b: PointKind) => number
}

const isReduced = (kind: PointKind) => kind === 'point' || kind === 'angle'

/** There is no reference table of orbs: each set is a convention. */
export const ORB_SETS: Readonly<Record<OrbSetId, OrbSet>> = {
  /** Wider around the Sun and Moon, narrower for calculated points and angles. */
  skychart: {
    label: 'SkyChart',
    orbs: {
      conjunction: 8, opposition: 8, trine: 7, square: 7, sextile: 5,
      quincunx: 3, semisextile: 2, semisquare: 2, sesquiquadrate: 2, quintile: 1.5, biquintile: 1.5,
    },
    adjust: (orb, info, a, b) => {
      const bonus = info.major && (a === 'luminary' || b === 'luminary') ? (info.id === 'sextile' ? 1 : 2) : 0
      return (orb + bonus) * (isReduced(a) || isReduced(b) ? 0.6 : 1)
    },
  },
  /**
   * Table published on https://www.astrotheme.com/astrology_aspects.php: 0.3° more for each luminary,
   * no reduction for the angles, 3° at most for the nodes and Lilith (here for every calculated point).
   */
  astrotheme: {
    label: 'Astrothème',
    orbs: {
      conjunction: 10.5, opposition: 10, trine: 8.3, square: 7.8, sextile: 6.1,
      quincunx: 2.7, sesquiquadrate: 2.5, semisquare: 1.5, semisextile: 1, quintile: 0.8, biquintile: 0.8,
    },
    adjust: (orb, _info, a, b) => {
      const widened = orb + 0.3 * [a, b].filter((kind) => kind === 'luminary').length
      return a === 'point' || b === 'point' ? Math.min(widened, 3) : widened
    },
  },
}

/** Orb allowed for a pair of points; `factor` multiplies every orb of the set. */
export function orbFor(info: AspectInfo, a: PointKind, b: PointKind, set: OrbSetId, factor: number): number {
  const { orbs, adjust } = ORB_SETS[set]
  return adjust(orbs[info.id], info, a, b) * factor
}
