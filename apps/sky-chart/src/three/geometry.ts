// Pure geometry of the celestial sphere scene: frames (equatorial, ecliptic, local horizon) and cache checks.
import * as THREE from 'three'

export const DEG = Math.PI / 180

export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Unit vector of ecliptic coordinates of date, expressed in the equatorial frame of date (z towards the celestial pole). */
export function eclipticToEquatorial(lon: number, lat: number, obliquity: number): THREE.Vector3 {
  const x = Math.cos(lat * DEG) * Math.cos(lon * DEG)
  const y = Math.cos(lat * DEG) * Math.sin(lon * DEG)
  const z = Math.sin(lat * DEG)
  const e = obliquity * DEG
  return v3(x, y * Math.cos(e) - z * Math.sin(e), y * Math.sin(e) + z * Math.cos(e))
}

/** Axes of the ecliptic frame in the equatorial frame: x towards the vernal point, z towards the ecliptic pole. */
export function eclipticBasis(obliquity: number): { x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3 } {
  return {
    x: v3(1, 0, 0),
    y: eclipticToEquatorial(90, 0, obliquity),
    z: eclipticToEquatorial(0, 90, obliquity),
  }
}

/** Local horizon basis (East, North, Zenith) in the equatorial frame of date; `lst` is the local sidereal time in degrees. */
export function horizonBasis(lst: number, latitude: number): { e: THREE.Vector3; n: THREE.Vector3; u: THREE.Vector3 } {
  const t = lst * DEG
  const p = latitude * DEG
  return {
    e: v3(-Math.sin(t), Math.cos(t), 0),
    n: v3(-Math.sin(p) * Math.cos(t), -Math.sin(p) * Math.sin(t), Math.cos(p)),
    u: v3(Math.cos(p) * Math.cos(t), Math.cos(p) * Math.sin(t), Math.sin(p)),
  }
}

/** Points of a circle of the given radius in the xy plane, from one angle to another (degrees). */
export const circle = (radius: number, from = 0, to = 360, segments = 128) =>
  Array.from({ length: segments + 1 }, (_, i) => {
    const a = (from + ((to - from) * i) / segments) * DEG
    return v3(radius * Math.cos(a), radius * Math.sin(a), 0)
  })

/** Point of the xy plane at a polar angle in degrees: an ecliptic longitude once the plane is the ecliptic. */
export const onPlane = (lon: number, radius: number) => v3(radius * Math.cos(lon * DEG), radius * Math.sin(lon * DEG), 0)

/**
 * True when a value cached for `built` must be rebuilt for `next`. A value that was never built
 * (NaN) always differs: a plain `abs(next - built) > tolerance` is false for NaN and would never build.
 */
export const differs = (built: number, next: number, tolerance: number) => !(Math.abs(next - built) <= tolerance)

/** Points every `step` degrees of the great circle of unit normal `normal`. */
export function greatCircle(normal: THREE.Vector3, step = 5): THREE.Vector3[] {
  const a = new THREE.Vector3(1, 0, 0).cross(normal)
  if (a.lengthSq() < 1e-6) a.set(0, 1, 0).cross(normal)
  a.normalize()
  const b = new THREE.Vector3().crossVectors(normal, a)
  return Array.from({ length: Math.round(360 / step) }, (_, i) => {
    const t = (i * step * Math.PI) / 180
    return a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t))
  })
}

/** The candidate whose nearest obstacle is farthest away (angles between unit vectors); the first one when there are no obstacles. */
export function farthestFrom(candidates: readonly THREE.Vector3[], obstacles: readonly THREE.Vector3[]): THREE.Vector3 {
  let best = candidates[0]
  let bestGap = -Infinity
  for (const c of candidates) {
    const gap = obstacles.reduce((nearest, o) => Math.min(nearest, Math.acos(Math.max(-1, Math.min(1, c.dot(o))))), Math.PI)
    if (gap > bestGap) {
      best = c
      bestGap = gap
    }
  }
  return best
}

/**
 * Where to write the names of the horizon, the meridian and the celestial equator: on each circle, the
 * point farthest from the `obstacles` (bodies, angles, cardinal points and other labels, as unit vectors
 * in the equatorial frame), so that a name hides nothing. Each placed name becomes an obstacle for the next.
 * `lst` is the local sidereal time in degrees.
 */
export function circleLabelAnchors(
  lst: number, latitude: number, obstacles: readonly THREE.Vector3[],
): { horizon: THREE.Vector3; meridian: THREE.Vector3; equator: THREE.Vector3 } {
  const { e, n, u } = horizonBasis(lst, latitude)
  const pole = v3(0, 0, 1)
  const fixed = [n, e, n.clone().negate(), e.clone().negate(), u, pole, pole.clone().negate()]
  const all = [...obstacles, ...fixed]
  const horizon = farthestFrom(greatCircle(u), all)
  all.push(horizon)
  const meridian = farthestFrom(greatCircle(e), all)
  all.push(meridian)
  const equator = farthestFrom(greatCircle(pole), all)
  return { horizon, meridian, equator }
}

/** Longitude at the middle of the widest gap between the given longitudes, where a label meets no body. */
export function emptiestLongitude(longitudes: readonly number[]): number {
  if (longitudes.length === 0) return 0
  const sorted = longitudes.map((l) => ((l % 360) + 360) % 360).sort((a, b) => a - b)
  let best = { gap: -1, start: 0 }
  sorted.forEach((lon, i) => {
    const next = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + 360
    if (next - lon > best.gap) best = { gap: next - lon, start: lon }
  })
  return (best.start + best.gap / 2) % 360
}
