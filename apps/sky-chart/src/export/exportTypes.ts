// Shape of the chart export: the data set written as JSON and rendered as Markdown. The fields of levels 3 and 4 are optional: a lower level leaves them out.
import type { OrbSetId } from '../astro/orbs'
import type { EventPrecision, SkyEvent } from '../astro/timeline'
import type { DataLevel } from '../content/levels'
import type { DominanceConfig, Family } from '../dominance/config'
import type { Evidence, RuleId } from '../dominance/contributions'
import type { KeyRole, StructuralTension } from '../reading/tensions'

export const EXPORT_FORMAT = 'sky-chart-export'
export const EXPORT_VERSION = 1

/** Highest level of an export: levels 0 to 2 are the chart itself and always there. */
export type ExportLevel = Extract<DataLevel, 2 | 3 | 4>

export interface ExportLevels {
  max: ExportLevel
  scale: { level: DataLevel; name: string; definition: string }[]
  /** Level by path, without the indexes of the lists: a field has the level of the longest path that its own path begins with. */
  fields: Record<string, DataLevel>
}

export interface ExportPosition {
  /** Ecliptic longitude, degrees, 0 to 360. */
  longitude: number
  sign: string
  signName: string
  degree: number
  minute: number
  second: number
  /** `10°30' Capricorne`: truncated to the minute. */
  text: string
  /** `10°30'15" Capricorne`: truncated to the second. */
  textSeconds: string
}

export interface ExportPoint {
  id: string
  name: string
  kind: 'planet' | 'minor' | 'point' | 'angle'
  position: ExportPosition
  house: number | null
  retrograde: boolean | null
  /** Degrees per day; negative when retrograde. */
  speed: number | null
  latitude: number | null
  declination: number | null
  rightAscension: number | null
  /** Geocentric distance in astronomical units. */
  distanceAu: number | null
  /** Geometric altitude above the local horizon, degrees. */
  altitude: number | null
  dignity?: string | null
  /** Set when the body is less than 1 degree from a cusp: that cusp's house and the signed distance in degrees (negative before it). */
  nearCusp: { house: number; distance: number } | null
}

export interface ExportAspect {
  a: string
  b: string
  aspect: string
  aspectName: string
  angle: number
  orb: number
  maxOrb: number
  applying: 'applying' | 'separating' | null
  nature?: 'harmonious' | 'tense' | 'neutral'
}

export interface ExportMoment {
  utc: string
  local: string
  /** Planets and points at that instant, with the houses of the birth chart. */
  points: ExportPoint[]
  /** Aspects of these planets to the natal points (orbs reduced to 30 %). */
  aspectsToNatal: ExportAspect[]
}

export interface ExportEvent {
  utc: string
  local: string
  /** How finely the time is known; `local` is written accordingly, `utc` keeps the calculated instant. */
  precision: EventPrecision
  kind: SkyEvent['kind']
  description: string
}

export interface ExportContribution {
  family: Family
  rule: RuleId
  /** Points added to the family's raw score; negative for a debility. */
  points: number
  /** The data the rule used: angle and distance, aspect and orb, sign, speed... */
  evidence: Evidence
  /** The same contribution in words. */
  text: string
}

export type ExportFamilies = Record<Family, { raw: number; normalized: number; weighted: number }>

export interface ExportDispositors {
  system: 'traditional' | 'modern'
  /** Ruler of the sign of each planet. */
  of: Record<string, string>
  cycles: string[][]
  final: string | null
  /** The graph in sentences. */
  text: string[]
}

/** A shipped profile applied to the chart: its scores and conventions, without the detail of the contributions. */
export interface ExportProfile {
  id: string
  label: string
  version: string
  fingerprint: string
  config: DominanceConfig
  /** Ranked, the most dominant first. */
  planets: { id: string; rank: number; total: number; families: ExportFamilies }[]
  dispositors: ExportDispositors
}

export interface ExportDominance {
  methodology: { id: string; label: string; version: string; fingerprint: string }
  /** Every parameter of the profile, enough to compute the scores again. */
  config: DominanceConfig
  /** Profiles shipped with the application, in the order of `presetRanks`. */
  presets: { id: string; label: string; fingerprint: string }[]
  /** Ranked, the most dominant first. */
  planets: {
    id: string
    name: string
    rank: number
    /** Out of 100. */
    total: number
    families: ExportFamilies
    /** Rank of the planet under each shipped profile, by profile id. */
    presetRanks: Record<string, number>
    contributions: ExportContribution[]
  }[]
  /** Every shipped profile, in the order of `presets`, whatever the active one: what explains `presetRanks`. */
  profiles: ExportProfile[]
  dispositors: ExportDispositors
  warnings: string[]
}

export interface ExportFigure {
  type: string
  /** The apex comes first in a T-square, a yod and a kite. */
  points: string[]
  /** Widest orb between two points of the figure. */
  maxOrb: number
}

/** An aspect that the reading uses, whatever aspects the settings tick. */
export interface ExportReadingAspect {
  a: string
  b: string
  aspect: string
  aspectName: string
  orb: number
  /** The signs are not at the distance that the aspect implies. */
  outOfSign: boolean
  /** The aspect, its orb and its strength in words. */
  text?: string
}

/** What the application derives from the chart with the rules of the reading contract. */
export interface ExportReading {
  quincunxes: ExportReadingAspect[]
  /** Best supported first. `quality` is the planet that names the trait, or `sign0` to `sign11` for a stellium. */
  traits?: { name: string; quality: string; areas: string; resource: string; excess: string; strength: string; supports: string[] }[]
  traitLinks?: { kind: 'contradiction' | 'reinforcement'; traits: [string, string]; aspects: ExportReadingAspect[]; figure: ExportFigure | null; text: string }[]
  /** Aspects between Sun, Moon, Mercury, Venus, Mars, the Ascendant and its ruler: what can link two traits. */
  factorAspects?: ExportReadingAspect[]
  /** Tense aspects between planets or with an angle, the heaviest first. */
  tensions?: (ExportReadingAspect & {
    score: number
    /** What the two ends stand for, in everyday words. */
    poles?: string
    roles: Record<string, KeyRole[]>
    rolesText: string
    figures: ExportFigure[]
    /** Bodies in trine or sextile with both ends. */
    mediators: string[]
    /** Strong trines and sextiles of one end. */
    supports: ExportReadingAspect[]
    counterweights: string
  })[]
  /** Tense aspects of Chiron or a calculated point. */
  secondaryTensions?: ExportReadingAspect[]
  structuralTensions?: { kind: StructuralTension['kind']; text: string }[]
}

export interface ChartExport {
  format: typeof EXPORT_FORMAT
  version: typeof EXPORT_VERSION
  generatedAt: string
  prompt?: string
  levels: ExportLevels
  birth: {
    name: string
    localDate: string
    localTime: string
    timeKnown: boolean
    utc: string
    utcOffset: string
    timeZone: string
    place: { label: string; latitude: number; longitude: number }
    warnings: string[]
  }
  settings: {
    houseSystem: string
    housesUsed: string
    nodeType: string
    lilithType: string
    /** Table of orbs, before the factor. */
    orbSet: OrbSetId
    orbFactor: number
    aspects: string[]
    bodies: string[]
  }
  sky: { localSiderealTime: number; obliquity: number; sect: 'diurnal' | 'nocturnal' }
  angles: ExportPoint[]
  houses: {
    house: number
    cusp: ExportPosition
    ruler?: string
    traditionalRuler?: string
    rulerSign?: string
    rulerHouse?: number
  }[]
  points: ExportPoint[]
  aspects: ExportAspect[]
  /** Figures between the planets, and the Ascendant and Midheaven when the birth time is known. */
  patterns: (ExportFigure & { name: string })[]
  stelliums: { by: 'sign' | 'house'; where: string; members: string[] }[]
  balance: {
    /** Members and counts include the Ascendant and the Midheaven (`asc`, `mc`). */
    elements?: Record<string, { count: number; members: string[] }>
    modalities?: Record<string, { count: number; members: string[] }>
    /** Element that leads by two planets or more among the ten planets; empty when none does. */
    dominantElements?: string[]
    /** Same rule for the mode. */
    dominantModalities?: string[]
    hemispheres: { above: string[]; below: string[]; east: string[]; west: string[] }
  }
  moonPhase: { name: string; elongation: number; illumination: number; waxing: boolean }
  ascendantRuler?: { sign: string; ruler: string; traditionalRuler: string; rulerSign: string; rulerHouse: number }
  reading: ExportReading
  dominance?: ExportDominance
  moment?: ExportMoment
  events?: ExportEvent[]
  notes: string[]
}
