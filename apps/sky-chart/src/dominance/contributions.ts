// Shape of a dominance contribution: which rule gave how many points to which planet, and the data it used.
import type { PatternId } from '../astro/aspects'
import type { AspectId, PlanetId } from '../astro/zodiac'
import type { AngleName } from '../astro/houses'
import type { Decay, Family } from './config'

export type RuleId =
  | 'angleProximity' | 'houseAngular' | 'houseSuccedent' | 'houseCadent'
  | 'aspect' | 'patternMember' | 'patternApex'
  | 'ascendantRuler' | 'midheavenRuler' | 'sunRuler' | 'moonRuler' | 'planetDispositor' | 'finalDispositor' | 'mutualReception'
  | 'domicile' | 'exaltation' | 'triplicity' | 'triplicityParticipating' | 'term' | 'face' | 'detriment' | 'fall' | 'peregrine'
  | 'retrograde' | 'stationary' | 'fast' | 'slow' | 'combust' | 'underBeams' | 'cazimi'

/** The data a rule read, enough to explain the points without recomputing them. */
export interface Evidence {
  angle?: AngleName
  /** Signed distance from the angle, degrees: negative when the planet has not reached it yet in longitude. */
  offset?: number
  house?: number
  /** Other planet or angle involved: aspect partner, planet disposed of, partner in mutual reception. */
  partner?: string
  aspect?: AspectId
  /** Distance from exactness of an aspect, degrees. */
  orb?: number
  pattern?: PatternId
  /** Sign concerned (index 0 = Aries): of the angle or luminary ruled, of the planet disposed of, of the dignity. */
  sign?: number
  /** Degrees per day. */
  speed?: number
  meanSpeed?: number
  /** Distance to the Sun, degrees. */
  distance?: number
  /** Share of the full points kept by the distance (decay), 0 to 1. */
  factor?: number
}

export interface Contribution {
  planet: PlanetId
  family: Family
  rule: RuleId
  points: number
  evidence: Evidence
}

/** Share of the points kept at `orb` degrees from exactness when the rule stops at `maxOrb`. */
export function decay(orb: number, maxOrb: number, kind: Decay): number {
  if (maxOrb <= 0 || orb > maxOrb) return 0
  return kind === 'step' ? 1 : 1 - orb / maxOrb
}
