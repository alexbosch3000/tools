// Orb sets: how far from exactness an aspect still counts, by aspect type and kind of points.
import type { AspectId, AspectInfo } from './zodiac'

/** `minor` is Chiron, a small body; `point` is calculated: nodes, Lilith, Part of Fortune. */
export type PointKind = 'luminary' | 'planet' | 'minor' | 'point' | 'angle'

export const ORB_SET_IDS = ['skychart', 'astrotheme', 'astrodienst'] as const
export type OrbSetId = (typeof ORB_SET_IDS)[number]

export interface OrbSet {
  label: string
  /** Orb between two planets, degrees. */
  orbs: Readonly<Record<AspectId, number>>
  /** Orb of a pair from the orb between two planets. */
  adjust: (orb: number, info: AspectInfo, a: PointKind, b: PointKind) => number
  /** Pairs without aspects. */
  ignores: (a: PointKind, b: PointKind) => boolean
}

const isCalculated = (kind: PointKind) => kind === 'minor' || kind === 'point'
const isReduced = (kind: PointKind) => isCalculated(kind) || kind === 'angle'
/** Two points that are neither planets nor luminaries: their aspects would say nothing about a planet. */
const withoutPlanet = (a: PointKind, b: PointKind) => isReduced(a) && isReduced(b)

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
    ignores: withoutPlanet,
  },
  /**
   * Table published on https://www.astrotheme.com/astrology_aspects.php: 0.3° more for each luminary,
   * no reduction for the angles, 3° at most for the nodes and Lilith (here for every calculated point).
   * The site lists wider minor aspects than it publishes: semisextile 1.4 instead of 1, quintile and biquintile
   * 1.2 instead of 0.8, deduced from the 280 aspects of nine charts, which the table then reproduces exactly but
   * for the Ascendant of a polar chart (src/astro/fixtures/astrotheme.json).
   */
  astrotheme: {
    label: 'Astrothème',
    orbs: {
      conjunction: 10.5, opposition: 10, trine: 8.3, square: 7.8, sextile: 6.1,
      quincunx: 2.7, sesquiquadrate: 2.5, semisquare: 1.5, semisextile: 1.4, quintile: 1.2, biquintile: 1.2,
    },
    adjust: (orb, _info, a, b) => {
      const widened = orb + 0.3 * [a, b].filter((kind) => kind === 'luminary').length
      return isCalculated(a) || isCalculated(b) ? Math.min(widened, 3) : widened
    },
    ignores: withoutPlanet,
  },
  /**
   * Orbs of the data sheets of Astro.com, deduced from the 248 aspects of five charts, which they reproduce exactly
   * (src/astro/fixtures/astrodienst.json): half for the nodes and Lilith, full for Chiron and the angles.
   */
  astrodienst: {
    label: 'Astro.com',
    orbs: {
      conjunction: 10, opposition: 10, trine: 10, square: 10, sextile: 6,
      quincunx: 3, semisextile: 3, semisquare: 3, sesquiquadrate: 3, quintile: 2, biquintile: 2,
    },
    adjust: (orb, _info, a, b) => (a === 'point' || b === 'point' ? orb / 2 : orb),
    ignores: (a, b) => a === 'angle' && b === 'angle',
  },
}

/** Orb allowed for a pair of points; `factor` multiplies every orb of the set. */
export function orbFor(info: AspectInfo, a: PointKind, b: PointKind, set: OrbSetId, factor: number): number {
  const { orbs, adjust } = ORB_SETS[set]
  return adjust(orbs[info.id], info, a, b) * factor
}
