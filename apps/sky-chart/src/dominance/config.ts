// Dominance profiles: the conventions, orbs, points and weights of a scoring method, its presets and its validation.
import type { AngleName } from '../astro/houses'
import { RULERSHIP_SYSTEMS, type RulershipSystem } from '../astro/dignities'
import { ASPECTS, type AspectId } from '../astro/zodiac'

export const CONFIG_FORMAT = 'sky-chart-dominance-config'
export const CONFIG_FORMAT_VERSION = 1

export type Family = 'angularity' | 'aspects' | 'rulerships' | 'dignities'
export const FAMILIES: readonly Family[] = ['angularity', 'aspects', 'rulerships', 'dignities']

/** How a contribution fades with the distance to exactness: in a straight line to zero at the orb, or all-or-nothing. */
export type Decay = 'linear' | 'step'
export const DECAYS: readonly Decay[] = ['linear', 'step']

export interface AspectRule {
  /** Largest distance from exactness counted, degrees. */
  orb: number
  /** Points of an exact aspect of this type. */
  weight: number
}

export interface DominanceConfig {
  /** Short identifier of the method, kebab-case. */
  id: string
  label: string
  /** Version of the method, semver: change it when a convention changes. */
  version: string
  rulershipSystem: RulershipSystem
  /** Relative weight of each family; they need not add up to 100. */
  weights: Record<Family, number>
  angularity: {
    maxOrb: number
    decay: Decay
    /** Points of a planet exactly on an angle of weight 1. */
    proximityPoints: number
    angleWeights: Record<AngleName, number>
    houseBonus: { angular: number; succedent: number; cadent: number }
  }
  aspects: {
    decay: Decay
    /** Aspect types counted between planets; a type left out is not counted. */
    types: Partial<Record<AspectId, AspectRule>>
    /** Also count aspects to the Ascendant and the Midheaven. */
    includeAngles: boolean
    /** Points of a planet in an aspect figure (grand trine, T-square, grand cross, yod), and of its apex. */
    patternMember: number
    patternApex: number
    cap: number
  }
  rulerships: {
    ascendantRuler: number
    midheavenRuler: number
    sunRuler: number
    moonRuler: number
    /** Per planet disposed of, the Sun and the Moon excepted (counted above). */
    planetDispositor: number
    finalDispositor: number
    mutualReception: number
    cap: number
  }
  dignities: {
    domicile: number
    exaltation: number
    triplicity: number
    triplicityParticipating: number
    term: number
    face: number
    detriment: number
    fall: number
    peregrine: number
    retrograde: number
    /** Speed below `stationRatio` times the mean daily motion. */
    stationary: number
    fast: number
    slow: number
    combust: number
    underBeams: number
    cazimi: number
    stationRatio: number
    cazimiOrb: number
    combustOrb: number
    beamsOrb: number
    /** Raw points mapped to 0 and to 1: dignity points can be negative. */
    floor: number
    cap: number
  }
}

const NO_ACCIDENTAL = { retrograde: 0, stationary: 0, fast: 0, slow: 0, combust: 0, underBeams: 0, cazimi: 0 }
const THRESHOLDS = { stationRatio: 0.1, cazimiOrb: 17 / 60, combustOrb: 8.5, beamsOrb: 17 }
const rule = (orb: number, weight: number): AspectRule => ({ orb, weight })

/** Working hypothesis: 40/25/25/10, traditional rulers, 10° linear orbs, domicile and exaltation only. */
const WORKING_HYPOTHESIS: DominanceConfig = {
  id: 'custom-dominance',
  label: 'Hypothèse 40/25/25/10',
  version: '1.0.0',
  rulershipSystem: 'traditional',
  weights: { angularity: 40, aspects: 25, rulerships: 25, dignities: 10 },
  angularity: {
    maxOrb: 15, decay: 'linear', proximityPoints: 10,
    angleWeights: { asc: 1, mc: 1, dsc: 1, ic: 1 },
    houseBonus: { angular: 5, succedent: 2, cadent: 0 },
  },
  aspects: {
    decay: 'linear',
    types: { conjunction: rule(10, 1), opposition: rule(10, 1), trine: rule(10, 1), square: rule(10, 1), sextile: rule(10, 1) },
    includeAngles: false, patternMember: 0, patternApex: 0, cap: 4,
  },
  rulerships: { ascendantRuler: 10, midheavenRuler: 8, sunRuler: 4, moonRuler: 4, planetDispositor: 2, finalDispositor: 4, mutualReception: 0, cap: 20 },
  dignities: {
    domicile: 10, exaltation: 8, triplicity: 0, triplicityParticipating: 0, term: 0, face: 0, detriment: 0, fall: 0, peregrine: 0,
    ...NO_ACCIDENTAL, ...THRESHOLDS, floor: 0, cap: 10,
  },
}

/** Essential and accidental dignities scored with part of William Lilly's points (Christian Astrology, 1647): see section 8 of docs/dominance.md. */
const TRADITIONAL: DominanceConfig = {
  id: 'traditional',
  label: 'Traditionnel (points de Lilly)',
  version: '1.0.0',
  rulershipSystem: 'traditional',
  weights: { angularity: 30, aspects: 15, rulerships: 25, dignities: 30 },
  angularity: {
    maxOrb: 10, decay: 'linear', proximityPoints: 10,
    angleWeights: { asc: 1, mc: 1, dsc: 0.8, ic: 0.8 },
    houseBonus: { angular: 5, succedent: 3, cadent: 0 },
  },
  aspects: {
    decay: 'linear',
    types: { conjunction: rule(8, 1), opposition: rule(8, 0.8), trine: rule(7, 0.8), square: rule(7, 0.8), sextile: rule(5, 0.6) },
    includeAngles: false, patternMember: 0, patternApex: 0, cap: 3,
  },
  rulerships: { ascendantRuler: 10, midheavenRuler: 6, sunRuler: 4, moonRuler: 4, planetDispositor: 2, finalDispositor: 6, mutualReception: 3, cap: 20 },
  dignities: {
    domicile: 5, exaltation: 4, triplicity: 3, triplicityParticipating: 0, term: 2, face: 1, detriment: -5, fall: -4, peregrine: -5,
    retrograde: -5, stationary: 0, fast: 2, slow: -2, combust: -5, underBeams: -4, cazimi: 5,
    ...THRESHOLDS, floor: -15, cap: 15,
  },
}

/** Modern rulers, wider orbs, aspect figures counted, dignities reduced to rulership and exaltation. */
const MODERN: DominanceConfig = {
  id: 'modern',
  label: 'Moderne',
  version: '1.0.0',
  rulershipSystem: 'modern',
  weights: { angularity: 35, aspects: 35, rulerships: 20, dignities: 10 },
  angularity: {
    maxOrb: 10, decay: 'linear', proximityPoints: 10,
    angleWeights: { asc: 1, mc: 1, dsc: 1, ic: 1 },
    houseBonus: { angular: 4, succedent: 1, cadent: 0 },
  },
  aspects: {
    decay: 'linear',
    types: {
      conjunction: rule(10, 1), opposition: rule(9, 1), trine: rule(8, 0.8), square: rule(8, 1), sextile: rule(6, 0.6), quincunx: rule(3, 0.4),
    },
    includeAngles: false, patternMember: 1, patternApex: 2, cap: 5,
  },
  rulerships: { ascendantRuler: 10, midheavenRuler: 6, sunRuler: 6, moonRuler: 4, planetDispositor: 1.5, finalDispositor: 4, mutualReception: 2, cap: 20 },
  dignities: {
    domicile: 5, exaltation: 4, triplicity: 0, triplicityParticipating: 0, term: 0, face: 0, detriment: -3, fall: -2, peregrine: 0,
    ...NO_ACCIDENTAL, ...THRESHOLDS, floor: -5, cap: 5,
  },
}

/** Example weightings to start from and compare: working hypotheses, not official astrological methods. */
export const PRESETS: readonly DominanceConfig[] = [WORKING_HYPOTHESIS, TRADITIONAL, MODERN]
export const DEFAULT_CONFIG = WORKING_HYPOTHESIS

export const presetById = (id: string): DominanceConfig | undefined => PRESETS.find((p) => p.id === id)

/** Share of each family in the weights, in percent; all zero when every weight is zero. */
export function weightShares(config: DominanceConfig): Record<Family, number> {
  const sum = FAMILIES.reduce((total, f) => total + config.weights[f], 0)
  return Object.fromEntries(FAMILIES.map((f) => [f, sum > 0 ? (100 * config.weights[f]) / sum : 0])) as Record<Family, number>
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Accepted range of a numeric field, from its name and its parent's. */
function bounds(key: string, parent: string): [number, number] {
  if (parent === 'weights') return [0, 100]
  if (parent === 'angleWeights') return [0, 2]
  if (key === 'weight') return [0, 10]
  if (key === 'orb' || key.endsWith('Orb')) return [0, 30]
  if (key === 'stationRatio') return [0, 1]
  if (key === 'cap') return [0.1, 1000]
  if (key === 'floor') return [-1000, 0]
  return [-100, 100]
}

const ENUMS: Readonly<Record<string, readonly string[]>> = { rulershipSystem: RULERSHIP_SYSTEMS, decay: DECAYS }
const ASPECT_IDS = ASPECTS.map((a) => a.id) as string[]

/** Copies `value` onto the shape of `template`, keeping the template's value for every missing or invalid field. */
function merge(template: unknown, value: unknown, path: string, issues: string[]): unknown {
  const parts = path.split('.')
  const key = parts[parts.length - 1]
  const parent = parts[parts.length - 2] ?? ''
  if (value === undefined) return template
  if (typeof template === 'number') {
    const [min, max] = bounds(key, parent)
    if (typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max) return value
    issues.push(`${path} : nombre attendu entre ${min} et ${max}`)
    return template
  }
  if (typeof template === 'boolean') {
    if (typeof value === 'boolean') return value
    issues.push(`${path} : booléen attendu`)
    return template
  }
  if (typeof template === 'string') {
    const allowed = ENUMS[key]
    if (typeof value === 'string' && (!allowed || allowed.includes(value))) return value
    issues.push(`${path} : ${allowed ? `une valeur parmi ${allowed.join(', ')}` : 'texte attendu'}`)
    return template
  }
  if (!isRecord(value)) {
    issues.push(`${path} : objet attendu`)
    return template
  }
  const result: Record<string, unknown> = {}
  for (const [k, t] of Object.entries(template as Record<string, unknown>)) result[k] = merge(t, value[k], path ? `${path}.${k}` : k, issues)
  return result
}

function parseTypes(value: unknown, fallback: DominanceConfig['aspects']['types'], issues: string[]): DominanceConfig['aspects']['types'] {
  if (value === undefined) return fallback
  if (!isRecord(value)) {
    issues.push('aspects.types : objet attendu')
    return fallback
  }
  const types: DominanceConfig['aspects']['types'] = {}
  for (const [id, entry] of Object.entries(value)) {
    if (!ASPECT_IDS.includes(id)) {
      issues.push(`aspects.types.${id} : aspect inconnu, ignoré`)
      continue
    }
    types[id as AspectId] = merge(rule(0, 0), entry, `aspects.types.${id}`, issues) as AspectRule
  }
  return types
}

export interface ParsedConfig {
  config: DominanceConfig
  /** Fields replaced by the default value, in French, for the person importing the file. */
  issues: string[]
}

/**
 * Validates a profile read from storage or from a file. Fields missing or out of range take the value of the
 * default profile and are listed in `issues`; unknown fields are dropped. Null when the value is not a
 * profile at all.
 */
export function parseDominanceConfig(value: unknown): ParsedConfig | null {
  if (!isRecord(value)) return null
  if (value.format !== undefined && value.format !== CONFIG_FORMAT) return null
  const issues: string[] = []
  const { id: _id, label: _label, version: _version, aspects: _aspects, ...template } = DEFAULT_CONFIG
  const { types: _types, ...aspectsTemplate } = DEFAULT_CONFIG.aspects
  const scoring = merge(template, value, '', issues) as Omit<DominanceConfig, 'id' | 'label' | 'version' | 'aspects'>
  const aspects = merge(aspectsTemplate, value.aspects, 'aspects', issues) as Omit<DominanceConfig['aspects'], 'types'>
  const types = parseTypes(isRecord(value.aspects) ? value.aspects.types : undefined, DEFAULT_CONFIG.aspects.types, issues)
  const id = typeof value.id === 'string' && /^[a-z0-9-]{1,40}$/.test(value.id) ? value.id : 'custom'
  const label = typeof value.label === 'string' && value.label.trim() ? value.label.replace(/\s+/g, ' ').trim().slice(0, 60) : 'Profil importé'
  const version = typeof value.version === 'string' && /^\d+\.\d+\.\d+$/.test(value.version) ? value.version : '1.0.0'
  return { config: { id, label, version, ...scoring, aspects: { ...aspects, types } }, issues }
}

/** False for a file written in another version of the format, whose fields could mean something else. A file may omit its version. */
export function hasReadableVersion(value: unknown): boolean {
  return !isRecord(value) || value.formatVersion === undefined || value.formatVersion === CONFIG_FORMAT_VERSION
}

/** The profile as written to a file: tagged with its format, so that it can be recognised when imported back. */
export function toConfigFile(config: DominanceConfig): Record<string, unknown> {
  return { format: CONFIG_FORMAT, formatVersion: CONFIG_FORMAT_VERSION, ...config }
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (isRecord(value)) return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`
  return JSON.stringify(value)
}

/**
 * Eight hexadecimal digits identifying the scoring parameters of a profile (FNV-1a of its canonical JSON,
 * name, label and version left out): two profiles with the same fingerprint give the same scores.
 */
export function configFingerprint(config: DominanceConfig): string {
  const { id: _id, label: _label, version: _version, ...scoring } = config
  let hash = 0x811c9dc5
  for (const char of canonical(scoring)) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/** Preset with the same scoring parameters, if any. */
export const matchingPreset = (config: DominanceConfig): DominanceConfig | undefined =>
  PRESETS.find((p) => configFingerprint(p) === configFingerprint(config))

/** Dignities whose tables only hold the seven traditional planets. */
const TRADITIONAL_ONLY = ['triplicity', 'triplicityParticipating', 'term', 'face', 'peregrine'] as const

/** Modern rulers combined with dignities that ignore Uranus, Neptune and Pluto. Traditional rulers with modern dignities do not conflict. */
export const mixesDoctrines = (config: DominanceConfig): boolean =>
  config.rulershipSystem === 'modern' && config.weights.dignities > 0 && TRADITIONAL_ONLY.some((rule) => config.dignities[rule] !== 0)

/**
 * Gives a profile the name its parameters deserve, so that a result never claims a method it does not follow:
 * the preset itself when they are those of a preset, a name of its own when a preset was edited.
 */
export function renameIfEdited(config: DominanceConfig): DominanceConfig {
  const same = matchingPreset(config)
  if (same) return same.id === config.id ? config : same
  const preset = presetById(config.id)
  if (!preset) return config
  return { ...config, id: 'custom', label: `Personnalisé (d’après ${preset.label})` }
}
