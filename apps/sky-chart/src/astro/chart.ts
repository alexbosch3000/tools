// Assembles a chart for an instant and a place: positions, signs, houses, local altitude and aspects.
import { arc, asind, atan2d, cosd, norm360, signOf, sind } from './angles'
import { findAspects, findCrossAspects, findPatterns, type Aspect, type AspectPoint, type Pattern } from './aspects'
import { computeSky, type LilithType, type NodeType, type SkyState } from './ephemeris'
import { computeHouses, houseOf, localSiderealDegrees, type Houses } from './houses'
import { ASPECTS, BODIES, PLANET_IDS, type AspectId, type BodyId, type HouseSystem } from './zodiac'

export interface GeoPlace {
  /** Latitude, degrees, north positive. */
  lat: number
  /** Longitude, degrees, east positive. */
  lon: number
}

export interface ChartSettings {
  houseSystem: HouseSystem
  nodeType: NodeType
  lilithType: LilithType
  orbFactor: number
  aspects: readonly AspectId[]
}

export const DEFAULT_SETTINGS: ChartSettings = {
  houseSystem: 'placidus',
  nodeType: 'true',
  lilithType: 'mean',
  orbFactor: 1,
  aspects: ASPECTS.filter((a) => a.major).map((a) => a.id),
}

export interface ChartPoint {
  id: BodyId
  lon: number
  lat: number
  speed: number
  /** Geocentric distance in AU, 0 for calculated points. */
  dist: number
  retrograde: boolean
  sign: number
  house: number
  /** Right ascension and declination of date, degrees. */
  ra: number
  dec: number
  /** Geocentric altitude above the local horizon, degrees, without refraction. */
  altitude: number
}

export type AngleId = 'asc' | 'mc' | 'dsc' | 'ic'

export interface Chart {
  utcMs: number
  /** Settings the chart was computed with: they name the variants (true or mean node, mean or true Lilith). */
  settings: ChartSettings
  place: GeoPlace
  sky: SkyState
  houses: Houses
  points: Record<BodyId, ChartPoint>
  /** The Sun is above the horizon (diurnal chart). */
  isDay: boolean
  aspects: Aspect[]
  patterns: Pattern[]
}

/** Equatorial coordinates of date from ecliptic coordinates of date. */
export function eclipticToEquatorial(lon: number, lat: number, obliquity: number): { ra: number; dec: number } {
  const x = cosd(lat) * cosd(lon)
  const y = cosd(lat) * sind(lon) * cosd(obliquity) - sind(lat) * sind(obliquity)
  const z = cosd(lat) * sind(lon) * sind(obliquity) + sind(lat) * cosd(obliquity)
  return { ra: norm360(atan2d(y, x)), dec: asind(z) }
}

export function altitudeOf(ra: number, dec: number, lst: number, latitude: number): number {
  const hourAngle = lst - ra
  return asind(sind(latitude) * sind(dec) + cosd(latitude) * cosd(dec) * cosd(hourAngle))
}

/** Part of Fortune: Ascendant + Moon - Sun by day, Ascendant + Sun - Moon by night. */
export function partOfFortune(asc: number, sun: number, moon: number, isDay: boolean): number {
  return norm360(isDay ? asc + moon - sun : asc + sun - moon)
}

/**
 * Whether a degree of the ecliptic is above the horizon: the horizon cuts the ecliptic at the Ascendant and
 * the Descendant, and the half that holds the Midheaven is the upper one, except at polar latitudes when
 * the Midheaven itself is below the horizon.
 */
export function isAboveHorizon(lon: number, houses: Pick<Houses, 'asc' | 'mcAboveHorizon'>): boolean {
  const onMidheavenSide = arc(norm360(houses.asc + 180), lon) < 180
  return onMidheavenSide === houses.mcAboveHorizon
}

export function aspectPoints(chart: Chart, ids: readonly BodyId[], withAngles: boolean): AspectPoint[] {
  const points: AspectPoint[] = ids.map((id) => {
    const p = chart.points[id]
    const category = BODIES[id].category
    // Chiron takes the reduced orbs of the calculated points: a small body, not a planet.
    return { id, lon: p.lon, speed: p.speed, kind: category === 'luminary' ? 'luminary' : category === 'point' || category === 'minor' ? 'point' : 'planet' }
  })
  if (withAngles) {
    points.push({ id: 'asc', lon: chart.houses.asc, speed: NaN, kind: 'angle' })
    points.push({ id: 'mc', lon: chart.houses.mc, speed: NaN, kind: 'angle' })
  }
  return points
}

/**
 * Computes a full chart. `houseSource`, when given, supplies the houses (transits read against
 * natal houses); otherwise houses are those of this instant and place.
 */
export function computeChart(utcMs: number, place: GeoPlace, settings: ChartSettings, houseSource?: Houses): Chart {
  const sky = computeSky(utcMs, settings.nodeType, settings.lilithType)
  const lst = localSiderealDegrees(sky.gast, place.lon)
  const own = computeHouses(settings.houseSystem, lst, place.lat, sky.obliquity)
  const houses = houseSource ?? own
  const isDay = isAboveHorizon(sky.planets.sun.lon, own)
  const fortune = partOfFortune(own.asc, sky.planets.sun.lon, sky.planets.moon.lon, isDay)

  const raw: Record<BodyId, { lon: number; lat: number; speed: number; dist: number }> = {
    ...sky.planets,
    chiron: sky.chiron,
    node: sky.node,
    lilith: sky.lilith,
    fortune: { lon: fortune, lat: 0, speed: NaN, dist: 0 },
  }
  const points = {} as Record<BodyId, ChartPoint>
  for (const id of Object.keys(raw) as BodyId[]) {
    const r = raw[id]
    const { ra, dec } = eclipticToEquatorial(r.lon, r.lat, sky.obliquity)
    points[id] = {
      id, ...r,
      retrograde: r.speed < 0 && id !== 'node' && id !== 'lilith',
      sign: signOf(r.lon),
      house: houseOf(r.lon, houses.cusps),
      ra, dec,
      altitude: altitudeOf(ra, dec, lst, place.lat),
    }
  }

  const chart: Chart = { utcMs, place, settings, sky, houses, points, isDay, aspects: [], patterns: [] }
  const ids: BodyId[] = [...PLANET_IDS, 'chiron', 'node', 'lilith', 'fortune']
  chart.aspects = findAspects(aspectPoints(chart, ids, true), { aspects: settings.aspects, orbFactor: settings.orbFactor })
  const patternAspects = findAspects(aspectPoints(chart, PLANET_IDS, false), {
    aspects: ['conjunction', 'opposition', 'trine', 'square', 'sextile', 'quincunx'],
    orbFactor: settings.orbFactor,
  })
  chart.patterns = findPatterns(PLANET_IDS, patternAspects)
  return chart
}

/** Aspects of the transiting planets (moving chart) to the natal planets and angles. */
export function transitAspects(transit: Chart, natal: Chart, settings: ChartSettings): Aspect[] {
  const ids: BodyId[] = [...PLANET_IDS, 'chiron', 'node']
  return findCrossAspects(
    aspectPoints(transit, ids, false),
    aspectPoints(natal, [...ids, 'lilith'], true),
    { aspects: settings.aspects, orbFactor: settings.orbFactor },
  )
}
