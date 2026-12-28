// Browser persistence: current chart, saved charts and display preferences, validated on every read.
import { ASPECTS, BODY_IDS, HOUSE_SYSTEMS, type AspectId, type BodyId, type HouseSystem } from '../astro/zodiac'
import { DEFAULT_SETTINGS, type ChartSettings } from '../astro/chart'
import { ORB_SET_IDS, type OrbSetId } from '../astro/orbs'
import { DEFAULT_CONFIG, parseDominanceConfig, presetById, renameIfEdited, type DominanceConfig } from '../dominance/config'
import { parseBirth, type BirthInput } from './birth'

export const STORAGE_KEY = 'sky-chart:v1'

export interface Layers {
  stars: boolean
  ecliptic: boolean
  equator: boolean
  horizon: boolean
  meridian: boolean
  houses: boolean
  aspects: boolean
  projections: boolean
  earth: boolean
}

export interface Preferences {
  chart: ChartSettings
  bodies: BodyId[]
  wheelOrientation: 'asc' | 'aries'
  layers: Layers
  /** Ecliptic latitudes are multiplied by this factor in 3D, to make them visible. */
  latitudeScale: number
  dominance: DominancePreferences
}

export interface DominancePreferences {
  /** Profile of the Dominantes view, a preset or edited. */
  config: DominanceConfig
  /** Preset the comparator sets against it. */
  compareWith: string
}

export const DEFAULT_DOMINANCE: DominancePreferences = { config: DEFAULT_CONFIG, compareWith: 'traditional' }

export const DEFAULT_LAYERS: Layers = {
  stars: true, ecliptic: true, equator: false, horizon: true, meridian: true,
  houses: true, aspects: true, projections: true, earth: true,
}

export const DEFAULT_PREFERENCES: Preferences = {
  chart: DEFAULT_SETTINGS,
  bodies: BODY_IDS.filter((id) => id !== 'fortune'),
  wheelOrientation: 'asc',
  layers: DEFAULT_LAYERS,
  latitudeScale: 4,
  dominance: DEFAULT_DOMINANCE,
}

export interface SavedChart {
  id: string
  birth: BirthInput
}

/** Random identifier of a saved chart. `crypto.randomUUID` only exists over HTTPS and on localhost, not on a NAS reached over HTTP. */
export function newChartId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export interface StoredState {
  current: BirthInput | null
  saved: SavedChart[]
  preferences: Preferences
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function parseDominancePreferences(value: unknown): DominancePreferences {
  if (!isRecord(value)) return DEFAULT_DOMINANCE
  return {
    config: renameIfEdited(parseDominanceConfig(value.config)?.config ?? DEFAULT_CONFIG),
    compareWith: typeof value.compareWith === 'string' && presetById(value.compareWith) ? value.compareWith : DEFAULT_DOMINANCE.compareWith,
  }
}

function parsePreferences(value: unknown): Preferences {
  if (!isRecord(value)) return DEFAULT_PREFERENCES
  const chart = isRecord(value.chart) ? value.chart : {}
  const aspectIds = ASPECTS.map((a) => a.id) as string[]
  const settings: ChartSettings = {
    houseSystem: HOUSE_SYSTEMS.includes(chart.houseSystem as HouseSystem) ? (chart.houseSystem as HouseSystem) : DEFAULT_SETTINGS.houseSystem,
    nodeType: chart.nodeType === 'mean' ? 'mean' : 'true',
    lilithType: chart.lilithType === 'true' ? 'true' : 'mean',
    orbSet: ORB_SET_IDS.includes(chart.orbSet as OrbSetId) ? (chart.orbSet as OrbSetId) : DEFAULT_SETTINGS.orbSet,
    orbFactor: typeof chart.orbFactor === 'number' && chart.orbFactor >= 0.25 && chart.orbFactor <= 2 ? chart.orbFactor : 1,
    aspects: Array.isArray(chart.aspects)
      ? (chart.aspects.filter((a) => aspectIds.includes(a as string)) as AspectId[])
      : DEFAULT_SETTINGS.aspects,
  }
  const layers = { ...DEFAULT_LAYERS }
  if (isRecord(value.layers)) {
    for (const key of Object.keys(layers) as (keyof Layers)[]) {
      if (typeof value.layers[key] === 'boolean') layers[key] = value.layers[key] as boolean
    }
  }
  return {
    chart: settings,
    bodies: Array.isArray(value.bodies)
      ? (value.bodies.filter((b) => (BODY_IDS as readonly string[]).includes(b as string)) as BodyId[])
      : DEFAULT_PREFERENCES.bodies,
    wheelOrientation: value.wheelOrientation === 'aries' ? 'aries' : 'asc',
    layers,
    latitudeScale: typeof value.latitudeScale === 'number' && value.latitudeScale >= 1 && value.latitudeScale <= 8
      ? value.latitudeScale : DEFAULT_PREFERENCES.latitudeScale,
    dominance: parseDominancePreferences(value.dominance),
  }
}

export function parseStoredState(raw: string | null): StoredState {
  let value: unknown
  try {
    value = raw ? JSON.parse(raw) : null
  } catch {
    value = null
  }
  if (!isRecord(value)) return { current: null, saved: [], preferences: DEFAULT_PREFERENCES }
  const saved: SavedChart[] = []
  if (Array.isArray(value.saved)) {
    for (const entry of value.saved.slice(0, 200)) {
      if (!isRecord(entry) || typeof entry.id !== 'string') continue
      const birth = parseBirth(entry.birth)
      if (birth) saved.push({ id: entry.id.slice(0, 40), birth })
    }
  }
  return { current: parseBirth(value.current), saved, preferences: parsePreferences(value.preferences) }
}

export function loadState(storage: Pick<Storage, 'getItem'> = localStorage): StoredState {
  try {
    return parseStoredState(storage.getItem(STORAGE_KEY))
  } catch {
    return parseStoredState(null)
  }
}

export function saveState(state: StoredState, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Private browsing or full storage: the app keeps working without persistence.
  }
}
