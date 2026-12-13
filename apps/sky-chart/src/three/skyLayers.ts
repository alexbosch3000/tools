// Static layers of the celestial sphere scene: shell, equator, horizon and meridian, Earth, ecliptic with its ring of signs, stars.
import * as THREE from 'three'
import * as Astro from 'astronomy-engine'
import { ELEMENTS, SIGNS } from '../astro/zodiac'
import { SCENE_COLORS } from '../content/legend'
import { circle, DEG, onPlane, v3 } from './geometry'
import type { LineFactory } from './lines'
import { BRIGHT_STARS } from './stars'
import { getEarthTexture, makeLabel } from './textures'

/** Radius of the celestial sphere and of the Earth, in scene units. */
export const R = 10
export const EARTH_R = 1.35

/** Decorative stars far beyond the sphere, from a fixed seed so that they never move. */
export function buildFarField(): THREE.Points {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const positions: number[] = []
  for (let i = 0; i < 1800; i++) {
    const z = 2 * random() - 1
    const a = 2 * Math.PI * random()
    const r = Math.sqrt(1 - z * z) * 900
    positions.push(r * Math.cos(a), z * 900, r * Math.sin(a))
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#56627a', size: 1.2, sizeAttenuation: false }))
}

export function buildSphereShell(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(R, 48, 32),
    new THREE.MeshBasicMaterial({ color: '#3d5a86', transparent: true, opacity: 0.06, side: THREE.BackSide, depthWrite: false }),
  )
}

/** Celestial equator, polar axis and its name (placed by the scene at each update). */
export function fillEquator(group: THREE.Group, lines: LineFactory, name: THREE.Sprite): void {
  group.add(lines.fat(circle(R), SCENE_COLORS.equator, 1.8, 0.85))
  group.add(lines.thin([v3(0, 0, -R * 1.1), v3(0, 0, R * 1.1)], SCENE_COLORS.equator, 0.6, true))
  const north = makeLabel('Pôle Nord céleste', SCENE_COLORS.equator, 0.026)
  north.position.set(0, 0, R * 1.15)
  group.add(north)
  group.add(name)
}

/** Horizon disc and circle, meridian, cardinal points and zenith, in the local frame (x East, y North, z Zenith). */
export function fillHorizon(group: THREE.Group, lines: LineFactory): { disc: THREE.Mesh; meridian: THREE.Group } {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(R, 96),
    new THREE.MeshBasicMaterial({ color: '#4199e5', transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
  )
  group.add(disc)
  group.add(lines.fat(circle(R), SCENE_COLORS.horizon, 2.4))
  const meridian = new THREE.Group()
  meridian.add(lines.fat(circle(R).map((p) => v3(0, p.x, p.y)), SCENE_COLORS.meridian, 2, 0.95))
  group.add(meridian)
  const cardinals: [string, THREE.Vector3][] = [
    ['N', v3(0, R * 1.07, 0)], ['E', v3(R * 1.07, 0, 0)], ['S', v3(0, -R * 1.07, 0)], ['O', v3(-R * 1.07, 0, 0)],
  ]
  for (const [text, position] of cardinals) {
    const label = makeLabel(text, SCENE_COLORS.horizonAngles, 0.04, { bold: true })
    label.position.copy(position)
    group.add(label)
  }
  const zenith = makeLabel('Zénith', SCENE_COLORS.horizonAngles, 0.028)
  zenith.position.set(0, 0, R * 1.06)
  group.add(zenith)
  group.add(lines.thin([v3(0, 0, EARTH_R), v3(0, 0, R)], SCENE_COLORS.horizonAngles, 0.5, true))
  return { disc, meridian }
}

/** Earth globe, polar axis and the marker of the birth place (returned, to be moved with the place). */
export function fillEarth(group: THREE.Group, lines: LineFactory): THREE.Mesh {
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R, 64, 48),
    new THREE.MeshStandardMaterial({ map: getEarthTexture(), roughness: 0.9, metalness: 0 }),
  )
  earth.rotation.x = Math.PI / 2
  group.add(earth)
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: SCENE_COLORS.earthMarker }))
  group.add(marker)
  group.add(lines.thin([v3(0, 0, -EARTH_R * 1.6), v3(0, 0, EARTH_R * 1.6)], '#a2bddc', 0.7))
  return marker
}

/** Ecliptic disc and circle, ring of the 12 signs coloured by element, 10 degree ticks; drawn in the ecliptic plane. */
export function fillEcliptic(group: THREE.Group, lines: LineFactory): void {
  group.add(new THREE.Mesh(
    new THREE.CircleGeometry(R, 96),
    new THREE.MeshBasicMaterial({ color: SCENE_COLORS.ecliptic, transparent: true, opacity: 0.04, side: THREE.DoubleSide, depthWrite: false }),
  ))
  group.add(lines.fat(circle(R), SCENE_COLORS.ecliptic, 2.8))
  SIGNS.forEach((sign, i) => {
    group.add(lines.fat(circle(R * 1.035, i * 30 + 0.6, i * 30 + 29.4, 24), ELEMENTS[sign.element].color, 5, 0.85))
    group.add(lines.thin([onPlane(i * 30, R * 0.97), onPlane(i * 30, R * 1.07)], SCENE_COLORS.ecliptic, 0.9))
    const label = makeLabel(sign.glyph, ELEMENTS[sign.element].color, 0.045, { bold: true })
    label.position.copy(onPlane(i * 30 + 15, R * 1.13))
    group.add(label)
  })
  for (let lon = 0; lon < 360; lon += 10) {
    if (lon % 30) group.add(lines.thin([onPlane(lon, R * 0.99), onPlane(lon, R * 1.02)], SCENE_COLORS.ecliptic, 0.6))
  }
}

/** Bright stars at their position of date (J2000 coordinates precessed), with the names of the labelled ones, returned. */
export function fillStars(group: THREE.Group, utcMs: number): THREE.Sprite[] {
  const names: THREE.Sprite[] = []
  const time = Astro.MakeTime(new Date(utcMs))
  const rotation = Astro.Rotation_EQJ_EQD(time)
  const bright: number[] = []
  const faint: number[] = []
  for (const star of BRIGHT_STARS) {
    const ra = star.ra * 15 * DEG
    const dec = star.dec * DEG
    const j2000 = new Astro.Vector(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec), time)
    const p = Astro.RotateVector(rotation, j2000)
    const position = v3(p.x, p.y, p.z).multiplyScalar(R)
    ;(star.mag < 1 ? bright : faint).push(position.x, position.y, position.z)
    if (star.label) {
      const label = makeLabel(star.name, '#8e9bb3', 0.022)
      label.position.copy(position.clone().multiplyScalar(1.03))
      group.add(label)
      names.push(label)
    }
  }
  for (const [positions, size] of [[bright, 5], [faint, 3]] as const) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    group.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: SCENE_COLORS.stars, size, sizeAttenuation: false })))
  }
  return names
}
