// Line factory shared by the 3D scenes: thick lines keep their width in pixels only if they know the viewport size.
import * as THREE from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'

/** Disposes the geometry and material of an object and of all its children. */
export function disposeTree(object: THREE.Object3D): void {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh
    mesh.geometry?.dispose()
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined
    if (Array.isArray(material)) material.forEach((m) => m.dispose())
    else material?.dispose()
  })
}

export class LineFactory {
  private readonly materials = new Set<LineMaterial>()
  private width = 1
  private height = 1

  /** Gives the viewport size to every thick line, existing and future. */
  resize(width: number, height: number): void {
    this.width = width
    this.height = height
    for (const material of this.materials) material.resolution.set(width, height)
  }

  /** Thick line (`width` in pixels): the browser's WebGL draws 1 px lines only. */
  fat(points: THREE.Vector3[], color: string, width: number, opacity = 1, dashed = false): Line2 {
    const geometry = new LineGeometry()
    geometry.setPositions(points.flatMap((p) => [p.x, p.y, p.z]))
    const material = new LineMaterial({
      color, linewidth: width, transparent: opacity < 1, opacity, dashed, dashSize: 0.25, gapSize: 0.18, depthWrite: opacity >= 1,
    })
    material.resolution.set(this.width, this.height)
    this.materials.add(material)
    const line = new Line2(geometry, material)
    line.computeLineDistances()
    return line
  }

  /** Hairline, for ticks and guides. */
  thin(points: THREE.Vector3[], color: string, opacity = 1, dashed = false): THREE.Line {
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const material = dashed
      ? new THREE.LineDashedMaterial({ color, transparent: true, opacity, dashSize: 0.18, gapSize: 0.14 })
      : new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity })
    const line = new THREE.Line(geometry, material)
    if (dashed) line.computeLineDistances()
    return line
  }

  /** Removes and disposes the children of a dynamic group, forgetting their line materials. */
  clear(group: THREE.Group): void {
    for (const child of [...group.children]) {
      child.traverse((c) => {
        const material = (c as THREE.Mesh).material
        if (material instanceof LineMaterial) this.materials.delete(material)
      })
      disposeTree(child)
      group.remove(child)
    }
  }
}
