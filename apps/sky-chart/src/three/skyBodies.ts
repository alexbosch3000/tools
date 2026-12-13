// Bodies of the celestial sphere scene: glowing spheres with their glyph, their projection on the ecliptic and a picking target.
import * as THREE from 'three'
import { eclipticToEquatorial, v3 } from './geometry'
import type { LineFactory } from './lines'
import { R } from './skyLayers'
import { getGlowTexture } from './skyTextures'
import { makeLabel } from './textures'

export interface SkyBody {
  id: string
  lon: number
  lat: number
  color: string
  glyph: string
  size: number
}

interface BodyObjects {
  group: THREE.Group
  mesh: THREE.Mesh
  glow: THREE.Sprite
  label: THREE.Sprite
  projection: THREE.Line
  ray: THREE.Line
  hit: THREE.Mesh
}

export interface BodyLayerState {
  obliquity: number
  /** Factor applied to ecliptic latitudes so that they show. */
  latitudeScale: number
  selected: string | null
  /** Seen from the centre: labels move towards the zenith instead of radially outward. */
  observer: boolean
  /** Direction of the zenith, equatorial frame. */
  zenith: THREE.Vector3
  /** Draw the dotted projection of each body on the ecliptic. */
  projections: boolean
}

export class BodyLayer {
  private readonly bodies = new Map<string, BodyObjects>()

  constructor(private readonly parent: THREE.Group, private readonly lines: LineFactory) {}

  /** Meshes to test when picking, for the bodies that are shown. */
  hitTargets(): THREE.Mesh[] {
    return [...this.bodies.values()].filter((o) => o.group.visible).map((o) => o.hit)
  }

  private objectsOf(body: SkyBody): BodyObjects {
    let objects = this.bodies.get(body.id)
    if (objects) return objects
    const group = new THREE.Group()
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22 * body.size, 24, 16), new THREE.MeshBasicMaterial({ color: body.color }))
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: getGlowTexture(), color: body.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    glow.scale.setScalar(1.6 * body.size)
    const label = makeLabel(body.glyph, body.color, 0.05, { bold: true })
    const projection = this.lines.thin([v3(0, 0, 0), v3(0, 0, 1)], body.color, 0.8, true)
    const ray = this.lines.thin([v3(0, 0, 0), v3(0, 0, 1)], body.color, 0.45)
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }))
    hit.userData.bodyId = body.id
    group.add(mesh, glow, label, hit)
    this.parent.add(group, projection, ray)
    objects = { group, mesh, glow, label, projection, ray, hit }
    this.bodies.set(body.id, objects)
    return objects
  }

  /** Places the bodies; `state.zenith` orients the labels: radially outward from outside, towards the zenith from the observer. */
  update(bodies: readonly SkyBody[], state: BodyLayerState): void {
    const present = new Set(bodies.map((b) => b.id))
    for (const [id, objects] of this.bodies) {
      const visible = present.has(id)
      objects.group.visible = visible
      objects.projection.visible = visible
      objects.ray.visible = visible
    }
    for (const body of bodies) {
      const o = this.objectsOf(body)
      const lat = Math.max(-80, Math.min(80, body.lat * state.latitudeScale))
      const direction = eclipticToEquatorial(body.lon, lat, state.obliquity)
      const position = direction.clone().multiplyScalar(R)
      o.group.position.copy(position)
      if (state.observer) {
        // Seen from the centre, a radial offset would hide the label behind the body: shift it towards the zenith.
        const up = state.zenith.clone().addScaledVector(direction, -state.zenith.dot(direction))
        o.label.position.copy(up.lengthSq() > 1e-6 ? up.normalize().multiplyScalar(0.7) : v3(0, 0, 0.7))
      } else {
        o.label.position.copy(direction.clone().multiplyScalar(0.75))
      }
      const selected = state.selected === body.id
      o.mesh.scale.setScalar(selected ? 1.7 : 1)
      o.glow.scale.setScalar((selected ? 2.6 : 1.6) * body.size)

      const foot = eclipticToEquatorial(body.lon, 0, state.obliquity).multiplyScalar(R)
      o.projection.geometry.setFromPoints([position, foot])
      o.projection.computeLineDistances()
      o.projection.visible = state.projections && Math.abs(lat) > 0.3
      o.ray.geometry.setFromPoints([v3(0, 0, 0), position])
      o.ray.visible = selected
    }
  }

}
