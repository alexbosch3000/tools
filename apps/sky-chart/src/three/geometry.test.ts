// Tests of the scene frames: the ecliptic plane lands on the right equatorial directions and caches start empty.
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { circleLabelAnchors, differs, eclipticBasis, eclipticToEquatorial, emptiestLongitude, farthestFrom, greatCircle, horizonBasis, onPlane, v3 } from './geometry'

const OBLIQUITY = 23.4393

describe('eclipticBasis', () => {
  it('maps a longitude on the ecliptic plane to the same direction as the ecliptic to equatorial conversion', () => {
    const { x, y, z } = eclipticBasis(OBLIQUITY)
    const matrix = new THREE.Matrix4().makeBasis(x, y, z)
    for (const lon of [0, 30, 90, 135, 180, 270, 359]) {
      const mapped = onPlane(lon, 1).applyMatrix4(matrix)
      const expected = eclipticToEquatorial(lon, 0, OBLIQUITY)
      expect(mapped.distanceTo(expected)).toBeLessThan(1e-12)
    }
  })

  it('tilts the ecliptic pole away from the celestial pole by the obliquity', () => {
    const { z } = eclipticBasis(OBLIQUITY)
    const angle = (Math.acos(z.dot(new THREE.Vector3(0, 0, 1))) * 180) / Math.PI
    expect(angle).toBeCloseTo(OBLIQUITY, 9)
  })

  it('leaves the vernal point on the celestial equator', () => {
    expect(eclipticToEquatorial(0, 0, OBLIQUITY).toArray()).toEqual([1, 0, 0])
  })

  it('puts the solstice at the declination equal to the obliquity', () => {
    expect((Math.asin(eclipticToEquatorial(90, 0, OBLIQUITY).z) * 180) / Math.PI).toBeCloseTo(OBLIQUITY, 9)
  })
})

describe('horizonBasis', () => {
  it('is orthonormal and puts the zenith at the declination of the latitude', () => {
    const { e, n, u } = horizonBasis(123.4, 45)
    expect(e.dot(n)).toBeCloseTo(0, 12)
    expect(e.dot(u)).toBeCloseTo(0, 12)
    expect(n.dot(u)).toBeCloseTo(0, 12)
    expect(e.length()).toBeCloseTo(1, 12)
    expect((Math.asin(u.z) * 180) / Math.PI).toBeCloseTo(45, 9)
  })

  it('has the zenith on the meridian of the local sidereal time', () => {
    const { u } = horizonBasis(100, 30)
    expect((Math.atan2(u.y, u.x) * 180) / Math.PI).toBeCloseTo(100, 9)
  })
})

describe('differs', () => {
  it('reports a value that was never built, so the first build happens', () => {
    expect(differs(NaN, 23.44, 0.001)).toBe(true)
  })

  it('ignores changes within the tolerance and reports larger ones', () => {
    expect(differs(23.44, 23.4405, 0.001)).toBe(false)
    expect(differs(23.44, 23.45, 0.001)).toBe(true)
    expect(differs(10, 8, 1)).toBe(true)
  })
})

describe('greatCircle', () => {
  it('lists unit points that are all perpendicular to the normal', () => {
    const normal = v3(1, 2, 3).normalize()
    const points = greatCircle(normal, 10)
    expect(points).toHaveLength(36)
    for (const p of points) {
      expect(p.length()).toBeCloseTo(1, 12)
      expect(p.dot(normal)).toBeCloseTo(0, 12)
    }
  })

  it('handles a normal along the x axis', () => {
    for (const p of greatCircle(v3(1, 0, 0))) expect(p.dot(v3(1, 0, 0))).toBeCloseTo(0, 12)
  })
})

describe('farthestFrom', () => {
  it('picks the candidate farthest from the nearest obstacle', () => {
    const candidates = [v3(1, 0, 0), v3(0, 1, 0), v3(-1, 0, 0)]
    expect(farthestFrom(candidates, [v3(1, 0, 0)])).toEqual(v3(-1, 0, 0))
    expect(farthestFrom(candidates, [v3(1, 0, 0), v3(-1, 0, 0)])).toEqual(v3(0, 1, 0))
  })

  it('returns the first candidate without obstacles', () => {
    expect(farthestFrom([v3(0, 0, 1), v3(1, 0, 0)], [])).toEqual(v3(0, 0, 1))
  })
})

describe('circleLabelAnchors', () => {
  const lst = 123.4
  const latitude = 45
  const { e, n, u } = horizonBasis(lst, latitude)
  const angle = (a: THREE.Vector3, b: THREE.Vector3) => (Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180) / Math.PI
  const bodies = [0, 40, 75, 120, 200, 250].map((lon) => eclipticToEquatorial(lon, 0, OBLIQUITY))
  const anchors = circleLabelAnchors(lst, latitude, bodies)

  it('puts each anchor on its circle', () => {
    expect(anchors.horizon.dot(u)).toBeCloseTo(0, 12)
    expect(anchors.meridian.dot(e)).toBeCloseTo(0, 12)
    expect(anchors.equator.z).toBeCloseTo(0, 12)
    for (const v of Object.values(anchors)) expect(v.length()).toBeCloseTo(1, 12)
  })

  it('keeps every name away from the bodies, the cardinal points and the zenith', () => {
    const obstacles = [...bodies, n, e, n.clone().negate(), e.clone().negate(), u]
    for (const v of Object.values(anchors)) {
      expect(Math.min(...obstacles.map((o) => angle(v, o)))).toBeGreaterThan(15)
    }
  })

  it('keeps the three names apart', () => {
    expect(angle(anchors.horizon, anchors.meridian)).toBeGreaterThan(15)
    expect(angle(anchors.horizon, anchors.equator)).toBeGreaterThan(15)
    expect(angle(anchors.meridian, anchors.equator)).toBeGreaterThan(15)
  })

  it('moves a name when a body takes its place', () => {
    const crowded = circleLabelAnchors(lst, latitude, [...bodies, anchors.horizon])
    expect(angle(crowded.horizon, anchors.horizon)).toBeGreaterThan(10)
  })
})

describe('emptiestLongitude', () => {
  it('returns the middle of the widest gap', () => {
    expect(emptiestLongitude([0, 10, 20])).toBeCloseTo(190, 9)
    expect(emptiestLongitude([100])).toBeCloseTo(280, 9)
    expect(emptiestLongitude([350, 10])).toBeCloseTo(180, 9)
  })

  it('wraps around 360 degrees', () => {
    expect(emptiestLongitude([90, 180, 270])).toBeCloseTo(0, 9)
    expect(emptiestLongitude([200, 300, 350])).toBeCloseTo(95, 9)
  })

  it('accepts negative longitudes and an empty list', () => {
    expect(emptiestLongitude([-10, 10])).toBeCloseTo(180, 9)
    expect(emptiestLongitude([])).toBe(0)
  })
})
