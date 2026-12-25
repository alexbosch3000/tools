// Geocentric apparent positions of the planets and lunar points, from Astronomy Engine (VSOP87, ELP).
import * as Astro from 'astronomy-engine'
import { asind, atan2d, cosd, diff180, norm360, sind } from './angles'
import { chironAt } from './chiron'
import type { PlanetId } from './zodiac'

const ENGINE_BODIES: Readonly<Record<PlanetId, Astro.Body>> = {
  sun: Astro.Body.Sun,
  moon: Astro.Body.Moon,
  mercury: Astro.Body.Mercury,
  venus: Astro.Body.Venus,
  mars: Astro.Body.Mars,
  jupiter: Astro.Body.Jupiter,
  saturn: Astro.Body.Saturn,
  uranus: Astro.Body.Uranus,
  neptune: Astro.Body.Neptune,
  pluto: Astro.Body.Pluto,
}

export type NodeType = 'true' | 'mean'
/** Black Moon Lilith: mean lunar apogee, or apogee of the Moon's osculating (instantaneous) orbit. */
export type LilithType = 'mean' | 'true'

export interface EclipticState {
  /** Longitude on the true ecliptic of date, degrees. */
  lon: number
  /** Ecliptic latitude, degrees. */
  lat: number
  /** Longitude speed, degrees per day; negative when retrograde. */
  speed: number
  /** Distance from the Earth's centre in astronomical units, 0 for abstract points. */
  dist: number
}

export interface SkyState {
  /** UTC instant, milliseconds since the Unix epoch. */
  utcMs: number
  /** Julian centuries of Terrestrial Time since J2000. */
  centuriesTT: number
  /** Greenwich apparent sidereal time, degrees. */
  gast: number
  /** True obliquity of the ecliptic, degrees. */
  obliquity: number
  planets: Record<PlanetId, EclipticState>
  /** Chiron from the JPL Horizons table; its distance is not kept (0). */
  chiron: EclipticState
  node: EclipticState
  lilith: EclipticState
}

/** Half-width of the time step used for speeds by central difference, in days (1.2 hours). */
const SPEED_STEP_DAYS = 0.025

function planetLongitude(id: PlanetId, time: Astro.AstroTime): Astro.EclipticCoordinates {
  return Astro.Ecliptic(Astro.GeoVector(ENGINE_BODIES[id], time, true))
}

function planetState(id: PlanetId, time: Astro.AstroTime): EclipticState {
  const now = planetLongitude(id, time)
  const before = planetLongitude(id, time.AddDays(-SPEED_STEP_DAYS))
  const after = planetLongitude(id, time.AddDays(SPEED_STEP_DAYS))
  return {
    lon: now.elon,
    lat: now.elat,
    speed: diff180(before.elon, after.elon) / (2 * SPEED_STEP_DAYS),
    dist: now.vec.Length(),
  }
}

/** Mean ascending node of the lunar orbit on the mean equinox of date (Meeus, Astronomical Algorithms, 47.7). */
export function meanNodeLongitude(t: number): number {
  return norm360(125.0445479 - 1934.1362891 * t + 0.0020754 * t * t + (t * t * t) / 467441 - (t * t * t * t) / 60616000)
}

/** Mean inclination of the lunar orbit on the ecliptic, degrees. */
const MOON_INCLINATION = 5.145396

/**
 * Mean lunar apogee, "Black Moon Lilith". Its mean longitude (mean perigee of Meeus 47.7 plus 180
 * degrees) is counted along the ecliptic to the mean node, then along the lunar orbit: the point is
 * projected back onto the ecliptic, which moves it by up to 0.12 degree and gives it a latitude. The
 * longitude is counted from the mean equinox of date.
 */
export function meanApogee(t: number): { lon: number; lat: number } {
  const perigee = 83.3532465 + 4069.0137287 * t - 0.01032 * t * t - (t * t * t) / 80053 + (t * t * t * t) / 18999000
  const node = meanNodeLongitude(t)
  const u = perigee + 180 - node
  return {
    lon: norm360(node + atan2d(cosd(MOON_INCLINATION) * sind(u), cosd(u))),
    lat: asind(sind(MOON_INCLINATION) * sind(u)),
  }
}

/**
 * True (osculating) ascending node: where the plane of the Moon's instantaneous orbit, given by its
 * position and velocity, crosses the true ecliptic of date.
 */
function trueNodeLongitude(time: Astro.AstroTime): number {
  const state = Astro.RotateState(Astro.Rotation_EQJ_ECT(time), Astro.GeoMoonState(time))
  const hx = state.y * state.vz - state.z * state.vy
  const hy = state.z * state.vx - state.x * state.vz
  return norm360(atan2d(hx, -hy))
}

/** Gravitational parameter of the Earth-Moon system (GM of the Earth plus GM of the Moon), AU³/day². */
const GM_EARTH_MOON = ((398600.4418 + 4902.800066) * 86400 ** 2) / 149597870.7 ** 3

/**
 * Astronomy Engine places the Moon 10.5 km too near on average, a constant share of its distance measured
 * against the JPL DE421 ephemeris over 1900 to 2030. Longitudes are not affected; the shape of the osculating
 * orbit is, and with it its apogee, by 3 arc minutes in general.
 */
const MOON_DISTANCE_CORRECTION = 1 + 2.73e-5

/**
 * True ("osculating") Black Moon Lilith: apogee of the ellipse the Moon would follow if only the Earth
 * attracted it, from its position and velocity. The apogee lies opposite the eccentricity vector
 * e = v × (r × v) / GM - r / |r|. It swings by several degrees around the mean apogee within a month.
 */
export function trueApogee(time: Astro.AstroTime): { lon: number; lat: number } {
  const s = Astro.RotateState(Astro.Rotation_EQJ_ECT(time), Astro.GeoMoonState(time))
  const r = Math.hypot(s.x, s.y, s.z)
  const hx = s.y * s.vz - s.z * s.vy
  const hy = s.z * s.vx - s.x * s.vz
  const hz = s.x * s.vy - s.y * s.vx
  // v × (r × v) holds one distance and two velocities, all proportional to the correction.
  const gm = GM_EARTH_MOON / MOON_DISTANCE_CORRECTION ** 3
  const ex = (s.vy * hz - s.vz * hy) / gm - s.x / r
  const ey = (s.vz * hx - s.vx * hz) / gm - s.y / r
  const ez = (s.vx * hy - s.vy * hx) / gm - s.z / r
  return { lon: norm360(atan2d(-ey, -ex)), lat: asind(-ez / Math.hypot(ex, ey, ez)) }
}

function pointState(lonAt: (time: Astro.AstroTime) => number, time: Astro.AstroTime): EclipticState {
  const before = lonAt(time.AddDays(-SPEED_STEP_DAYS))
  const after = lonAt(time.AddDays(SPEED_STEP_DAYS))
  return { lon: lonAt(time), lat: 0, speed: diff180(before, after) / (2 * SPEED_STEP_DAYS), dist: 0 }
}

const centuries = (time: Astro.AstroTime) => time.tt / 36525

/** Longitude on the true equinox of date, the origin of every longitude of the chart, from the mean equinox. */
const withNutation = (lon: number, time: Astro.AstroTime) => norm360(lon + Astro.e_tilt(time).dpsi / 3600)

/** Computes the sky at an instant: sidereal time, obliquity, planets and lunar points. */
export function computeSky(utcMs: number, nodeType: NodeType = 'true', lilithType: LilithType = 'mean'): SkyState {
  const time = Astro.MakeTime(new Date(utcMs))
  const planets = {} as Record<PlanetId, EclipticState>
  for (const id of Object.keys(ENGINE_BODIES) as PlanetId[]) planets[id] = planetState(id, time)
  const node = nodeType === 'true'
    ? pointState(trueNodeLongitude, time)
    : pointState((t) => withNutation(meanNodeLongitude(centuries(t)), t), time)
  return {
    utcMs,
    centuriesTT: centuries(time),
    gast: Astro.SiderealTime(time) * 15,
    obliquity: Astro.e_tilt(time).tobl,
    planets,
    chiron: { ...chironAt(utcMs), dist: 0 },
    node,
    lilith: lilithType === 'true'
      ? { ...pointState((t) => trueApogee(t).lon, time), lat: trueApogee(time).lat }
      : { ...pointState((t) => withNutation(meanApogee(centuries(t)).lon, t), time), lat: meanApogee(centuries(time)).lat },
  }
}

/** Ecliptic longitude only, for scans that sample many instants (no speed, no distance). */
export function planetLongitudeAt(id: PlanetId, utcMs: number): number {
  return planetLongitude(id, Astro.MakeTime(new Date(utcMs))).elon
}

/** Greenwich apparent sidereal time in degrees and true obliquity, without the planets. */
export function siderealFrame(utcMs: number): { gast: number; obliquity: number } {
  const time = Astro.MakeTime(new Date(utcMs))
  return { gast: Astro.SiderealTime(time) * 15, obliquity: Astro.e_tilt(time).tobl }
}

export interface HelioPosition {
  x: number
  y: number
  z: number
}

/**
 * Heliocentric position on the J2000 mean ecliptic, in astronomical units, for the solar system view.
 * `earth` is the Earth itself.
 */
export function helioPosition(id: Exclude<PlanetId, 'sun' | 'moon'> | 'earth', utcMs: number): HelioPosition {
  const body = id === 'earth' ? Astro.Body.Earth : ENGINE_BODIES[id]
  const eqj = Astro.HelioVector(body, Astro.MakeTime(new Date(utcMs)))
  const v = Astro.RotateVector(Astro.Rotation_EQJ_ECL(), eqj)
  return { x: v.x, y: v.y, z: v.z }
}

/** Geocentric position of the Moon on the J2000 mean ecliptic, in astronomical units. */
export function geoMoonPosition(utcMs: number): HelioPosition {
  const v = Astro.RotateVector(Astro.Rotation_EQJ_ECL(), Astro.GeoMoon(Astro.MakeTime(new Date(utcMs))))
  return { x: v.x, y: v.y, z: v.z }
}

/** Sidereal orbital periods in days, used to draw one full orbit in the solar system view. */
export const ORBITAL_PERIOD_DAYS: Readonly<Record<Exclude<PlanetId, 'sun' | 'moon'> | 'earth', number>> = {
  mercury: 87.969,
  venus: 224.701,
  earth: 365.256,
  mars: 686.98,
  jupiter: 4332.59,
  saturn: 10759.22,
  uranus: 30688.5,
  neptune: 60182,
  pluto: 90560,
}
