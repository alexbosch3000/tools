// Houses, angles and aspect chords of the celestial sphere scene, drawn in the ecliptic plane.
import * as THREE from 'three'
import { QUADRANT_COLORS, SCENE_COLORS } from '../content/legend'
import { DEG, onPlane, v3 } from './geometry'
import type { LineFactory } from './lines'
import type { SkyAspect } from './sceneAspects'
import { R } from './skyLayers'
import { makeLabel } from './textures'

/** Twelve tinted house sectors with their numbers and cusps, and the four angles AS, DS, MC, FC; `group` is emptied first. */
export function fillHouses(
  group: THREE.Group, lines: LineFactory, cusps: readonly number[] | null, angles: { asc: number; mc: number } | null,
): void {
  lines.clear(group)
  if (cusps) {
    cusps.forEach((cusp, i) => {
      const next = cusps[(i + 1) % 12]
      const width = (((next - cusp) % 360) + 360) % 360
      const sector = new THREE.Mesh(
        new THREE.CircleGeometry(R * 0.995, Math.max(4, Math.round(width / 3)), cusp * DEG, width * DEG),
        new THREE.MeshBasicMaterial({
          color: QUADRANT_COLORS[Math.floor(i / 3)], transparent: true, opacity: i % 2 ? 0.07 : 0.13,
          side: THREE.DoubleSide, depthWrite: false,
        }),
      )
      group.add(sector)
      group.add(lines.thin([v3(0, 0, 0), onPlane(cusp, R)], QUADRANT_COLORS[Math.floor(i / 3)], 0.55))
      const label = makeLabel(String(i + 1), '#d9e3f2', 0.03, { bold: true })
      label.position.copy(onPlane(cusp + width / 2, R * 0.8))
      group.add(label)
    })
  }
  if (angles) {
    const marks: [string, number, string][] = [
      ['AS', angles.asc, SCENE_COLORS.horizonAngles], ['DS', angles.asc + 180, SCENE_COLORS.horizonAngles],
      ['MC', angles.mc, SCENE_COLORS.meridianAngles], ['FC', angles.mc + 180, SCENE_COLORS.meridianAngles],
    ]
    for (const [text, lon, color] of marks) {
      group.add(lines.fat([v3(0, 0, 0), onPlane(lon, R * 1.08)], color, text === 'AS' || text === 'MC' ? 2.4 : 1.4, 0.9))
      const label = makeLabel(text, color, 0.036, { bold: true, overlay: true })
      label.position.copy(onPlane(lon, R * 1.22))
      group.add(label)
    }
  }
}

/** One chord per aspect between the longitudes in `position`, thicker and more opaque as the orb closes; minor aspects are dashed. */
export function fillAspects(group: THREE.Group, lines: LineFactory, aspects: readonly SkyAspect[], position: ReadonlyMap<string, number>): void {
  lines.clear(group)
  for (const a of aspects) {
    const la = position.get(a.a)
    const lb = position.get(a.b)
    if (la === undefined || lb === undefined) continue
    const width = (a.major ? 1.2 : 0.9) + 1.6 * a.strength
    group.add(lines.fat([onPlane(la, R * 0.985), onPlane(lb, R * 0.985)], a.color, width, 0.45 + 0.5 * a.strength, !a.major))
  }
}
