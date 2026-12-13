// Shape of the chart export: the data set written as JSON and rendered as Markdown.
import type { SkyEvent } from '../astro/timeline'

export const EXPORT_FORMAT = 'sky-chart-export'
export const EXPORT_VERSION = 1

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
  dignity: string | null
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
  nature: 'harmonious' | 'tense' | 'neutral'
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
  kind: SkyEvent['kind']
  description: string
}

export interface ChartExport {
  format: typeof EXPORT_FORMAT
  version: typeof EXPORT_VERSION
  generatedAt: string
  prompt?: string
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
    orbFactor: number
    aspects: string[]
    bodies: string[]
  }
  sky: { localSiderealTime: number; obliquity: number; sect: 'diurnal' | 'nocturnal' }
  angles: ExportPoint[]
  houses: {
    house: number
    cusp: ExportPosition
    ruler: string
    traditionalRuler: string
    rulerSign: string
    rulerHouse: number
  }[]
  points: ExportPoint[]
  aspects: ExportAspect[]
  patterns: { type: string; name: string; points: string[] }[]
  stelliums: { by: 'sign' | 'house'; where: string; members: string[] }[]
  balance: {
    elements: Record<string, { count: number; members: string[] }>
    modalities: Record<string, { count: number; members: string[] }>
    dominantElements: string[]
    dominantModalities: string[]
    hemispheres: { above: string[]; below: string[]; east: string[]; west: string[] }
  }
  moonPhase: { name: string; elongation: number; illumination: number; waxing: boolean }
  ascendantRuler: { sign: string; ruler: string; traditionalRuler: string; rulerSign: string; rulerHouse: number }
  moment?: ExportMoment
  events?: ExportEvent[]
  notes: string[]
}
