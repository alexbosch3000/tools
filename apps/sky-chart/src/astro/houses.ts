// House systems (domification): Ascendant, Midheaven and the twelve cusps from sidereal time and latitude.
import { arc, asind, atan2d, atand, cosd, diff180, norm360, sind, tand } from './angles'
import type { HouseSystem } from './zodiac'

export interface Houses {
  /** System actually used: Placidus and Koch fall back to Porphyry inside the polar circles. */
  system: HouseSystem
  requested: HouseSystem
  /** Ecliptic longitudes of cusps 1 to 12 (index 0 is cusp 1). */
  cusps: number[]
  asc: number
  mc: number
  /** Right ascension of the Midheaven (local apparent sidereal time), degrees. */
  armc: number
  /** False only inside the polar circles, at the hours when the culminating degree stays below the horizon. */
  mcAboveHorizon: boolean
}

const EPS = 1e-10

/**
 * Ecliptic longitude whose oblique ascension is `x` under the pole height `f`: the point of the
 * ecliptic on the horizon of latitude `f` when the right ascension of the meridian is `x - 90`.
 * Quadrant handling follows the Swiss Ephemeris (Asc1/Asc2), so the results stay consistent
 * near the poles.
 */
export function obliqueAscensionToLongitude(x: number, f: number, obliquity: number): number {
  const x1 = norm360(x)
  const quadrant = Math.floor(x1 / 90) + 1
  if (Math.abs(90 - f) < EPS) return 180
  if (Math.abs(90 + f) < EPS) return 0
  let lon: number
  if (quadrant === 1) lon = asc2(x1, f, obliquity)
  else if (quadrant === 2) lon = 180 - asc2(180 - x1, -f, obliquity)
  else if (quadrant === 3) lon = 180 + asc2(x1 - 180, -f, obliquity)
  else lon = 360 - asc2(360 - x1, f, obliquity)
  return norm360(lon)
}

function asc2(x: number, f: number, obliquity: number): number {
  let denominator = -tand(f) * sind(obliquity) + cosd(obliquity) * cosd(x)
  if (Math.abs(denominator) < EPS) denominator = 0
  let sinx = sind(x)
  if (Math.abs(sinx) < EPS) sinx = 0
  let lon: number
  if (sinx === 0) {
    lon = denominator < 0 ? -EPS : EPS
  } else if (denominator === 0) {
    return sinx < 0 ? -90 : 90
  } else {
    lon = atand(sinx / denominator)
  }
  return lon < 0 ? 180 + lon : lon
}

export function ascendant(armc: number, latitude: number, obliquity: number): number {
  return obliqueAscensionToLongitude(armc + 90, latitude, obliquity)
}

export function midheaven(armc: number, obliquity: number): number {
  return norm360(atan2d(sind(armc), cosd(armc) * cosd(obliquity)))
}

/** Right ascension of an ecliptic point (latitude 0). */
function rightAscensionOf(lon: number, obliquity: number): number {
  return norm360(atan2d(sind(lon) * cosd(obliquity), cosd(lon)))
}

/** Ecliptic point (latitude 0) with the given right ascension. */
function longitudeOfRightAscension(ra: number, obliquity: number): number {
  return norm360(atan2d(sind(ra), cosd(ra) * cosd(obliquity)))
}

/**
 * Placidus cusp: the ecliptic point whose hour angle is a fixed fraction of its own semi-arc.
 * `base` and `adFactor` express the right ascension as `armc + base + adFactor * AD`, AD being the
 * ascensional difference of the point. Solved by fixed-point iteration.
 */
function placidusCusp(armc: number, latitude: number, obliquity: number, base: number, adFactor: number): number {
  let lon = longitudeOfRightAscension(armc + base, obliquity)
  for (let i = 0; i < 100; i++) {
    const declination = asind(sind(obliquity) * sind(lon))
    const ad = asind(tand(latitude) * tand(declination))
    const next = longitudeOfRightAscension(armc + base + adFactor * ad, obliquity)
    if (Math.abs(next - lon) < 1e-9) return next
    lon = next
  }
  return lon
}

function quadrantCusps(asc: number, mc: number, inner: (k: 11 | 12 | 2 | 3) => number): number[] {
  const c11 = inner(11)
  const c12 = inner(12)
  const c2 = inner(2)
  const c3 = inner(3)
  return [asc, c2, c3, mc + 180, c11 + 180, c12 + 180, asc + 180, c2 + 180, c3 + 180, mc, c11, c12].map(norm360)
}

function porphyry(asc: number, mc: number): number[] {
  const ic = norm360(mc + 180)
  const dsc = norm360(asc + 180)
  // Opposite quadrants have equal widths: ASC to IC equals DSC to MC, IC to DSC equals MC to ASC.
  const nocturnalEast = arc(asc, ic) / 3
  const nocturnalWest = arc(ic, dsc) / 3
  return [
    asc, asc + nocturnalEast, asc + 2 * nocturnalEast,
    ic, ic + nocturnalWest, ic + 2 * nocturnalWest,
    dsc, dsc + nocturnalEast, dsc + 2 * nocturnalEast,
    mc, mc + nocturnalWest, mc + 2 * nocturnalWest,
  ].map(norm360)
}

/** True when Placidus and Koch are undefined: some ecliptic degrees never rise or never set. */
export function isPolar(latitude: number, obliquity: number): boolean {
  return Math.abs(latitude) >= 90 - obliquity
}

/** A degree crossing the meridian on the side of the Midheaven is 90° minus its distance to the zenith high. */
function isMidheavenAboveHorizon(mc: number, latitude: number, obliquity: number): boolean {
  const declination = asind(sind(obliquity) * sind(mc))
  return Math.abs(latitude - declination) < 90
}

/** True when the cusps follow the zodiac in order, each house narrower than a half circle. */
function isOrdered(cusps: readonly number[]): boolean {
  let total = 0
  for (let i = 0; i < 12; i++) {
    const width = arc(cusps[i], cusps[(i + 1) % 12])
    if (width >= 180) return false
    total += width
  }
  return Math.abs(total - 360) < 1e-6
}

export function computeHouses(system: HouseSystem, armc: number, latitude: number, obliquity: number): Houses {
  const polar = isPolar(latitude, obliquity)
  const mc = midheaven(armc, obliquity)
  let asc = ascendant(armc, latitude, obliquity)
  // Inside the polar circles the formula may return the setting point. The rising one is east of the
  // meridian, i.e. less than 180 degrees after the Midheaven, even when the Midheaven is below the horizon.
  if (polar && diff180(mc, asc) < 0) asc = norm360(asc + 180)
  const asc1 = (x: number, f: number) => obliqueAscensionToLongitude(x, f, obliquity)
  let used: HouseSystem = system
  if ((system === 'placidus' || system === 'koch') && polar) used = 'porphyry'

  let cusps: number[]
  switch (used) {
    case 'placidus':
      cusps = quadrantCusps(asc, mc, (k) => {
        const [base, factor] = { 11: [30, 1 / 3], 12: [60, 2 / 3], 2: [120, 2 / 3], 3: [150, 1 / 3] }[k]
        return placidusCusp(armc, latitude, obliquity, base, factor)
      })
      break
    case 'koch': {
      const declinationMc = asind(sind(obliquity) * sind(mc))
      const ad3 = asind(tand(latitude) * tand(declinationMc)) / 3
      cusps = quadrantCusps(asc, mc, (k) => {
        const x = { 11: armc + 30 - 2 * ad3, 12: armc + 60 - ad3, 2: armc + 120 + ad3, 3: armc + 150 + 2 * ad3 }[k]
        return asc1(x, latitude)
      })
      break
    }
    case 'regiomontanus': {
      const f1 = atand(tand(latitude) * 0.5)
      const f2 = atand(tand(latitude) * cosd(30))
      cusps = quadrantCusps(asc, mc, (k) => ({
        11: asc1(armc + 30, f1), 12: asc1(armc + 60, f2), 2: asc1(armc + 120, f2), 3: asc1(armc + 150, f1),
      })[k])
      break
    }
    case 'campanus': {
      const f1 = asind(sind(latitude) / 2)
      const f2 = asind((Math.sqrt(3) / 2) * sind(latitude))
      const cosLat = Math.max(cosd(latitude), EPS)
      const x1 = atand(Math.sqrt(3) / cosLat)
      const x2 = atand(1 / Math.sqrt(3) / cosLat)
      cusps = quadrantCusps(asc, mc, (k) => ({
        11: asc1(armc + 90 - x1, f1), 12: asc1(armc + 90 - x2, f2),
        2: asc1(armc + 90 + x2, f2), 3: asc1(armc + 90 + x1, f1),
      })[k])
      break
    }
    case 'equal':
      cusps = Array.from({ length: 12 }, (_, i) => norm360(asc + 30 * i))
      break
    case 'wholeSign':
      cusps = Array.from({ length: 12 }, (_, i) => norm360(Math.floor(asc / 30) * 30 + 30 * i))
      break
    case 'porphyry':
    default:
      cusps = porphyry(asc, mc)
  }
  if (polar && !isOrdered(cusps)) {
    used = 'porphyry'
    cusps = porphyry(asc, mc)
  }
  return {
    system: used, requested: system, cusps, asc, mc, armc: norm360(armc),
    mcAboveHorizon: isMidheavenAboveHorizon(mc, latitude, obliquity),
  }
}

export type AngleName = 'asc' | 'mc' | 'dsc' | 'ic'

/**
 * Angle that a cusp marks, if any. The cusps of houses 1, 4, 7 and 10 are the four angles in the quadrant systems;
 * equal houses only start from the Ascendant, and whole signs from the start of its sign.
 */
export function angleOfCusp(house: number, system: HouseSystem): AngleName | null {
  if (system === 'wholeSign') return null
  if (house === 1) return 'asc'
  if (house === 7) return 'dsc'
  if (system === 'equal') return null
  return house === 4 ? 'ic' : house === 10 ? 'mc' : null
}

/** Below this distance in degrees, a body is reported as close to a cusp: conventions then differ between programs. */
export const CUSP_PROXIMITY = 1

/**
 * Cusp nearest to a longitude, with the signed distance in degrees: negative before the cusp (the body
 * is still in the previous house), positive after it.
 */
export function nearestCusp(lon: number, cusps: readonly number[]): { house: number; distance: number } {
  let best = { house: 1, distance: Infinity }
  cusps.forEach((cusp, i) => {
    const distance = diff180(cusp, lon)
    if (Math.abs(distance) < Math.abs(best.distance)) best = { house: i + 1, distance }
  })
  return best
}

/** House on the other side of a cusp less than 1° away, where other programs may count the body; null away from the cusps. */
export function houseAcrossCusp(lon: number, cusps: readonly number[]): number | null {
  const { house, distance } = nearestCusp(lon, cusps)
  if (Math.abs(distance) >= CUSP_PROXIMITY) return null
  return distance < 0 ? house : house === 1 ? 12 : house - 1
}

/** House number (1 to 12) containing an ecliptic longitude. */
export function houseOf(lon: number, cusps: readonly number[]): number {
  for (let i = 0; i < 12; i++) {
    const width = arc(cusps[i], cusps[(i + 1) % 12])
    if (arc(cusps[i], lon) < width) return i + 1
  }
  return 12
}

/** Right ascension of the meridian from Greenwich sidereal time and east longitude. */
export function localSiderealDegrees(gast: number, longitudeEast: number): number {
  return norm360(gast + longitudeEast)
}

export { rightAscensionOf }
