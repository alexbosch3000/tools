// Tests of the line factory: thick lines follow the viewport size, and cleared groups release their materials.
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineFactory } from './lines'
import { v3 } from './geometry'

const segment = [v3(0, 0, 0), v3(1, 0, 0)]
const resolution = (line: THREE.Object3D) => ((line as THREE.Mesh).material as LineMaterial).resolution.toArray()

describe('LineFactory', () => {
  it('gives the viewport size to thick lines created before and after the resize', () => {
    const lines = new LineFactory()
    const before = lines.fat(segment, '#ffffff', 2)
    lines.resize(800, 600)
    const after = lines.fat(segment, '#ffffff', 2)
    expect(resolution(before)).toEqual([800, 600])
    expect(resolution(after)).toEqual([800, 600])
  })

  it('writes depth only for opaque thick lines', () => {
    const lines = new LineFactory()
    const opaque = (lines.fat(segment, '#ffffff', 2) as THREE.Mesh).material as LineMaterial
    const faded = (lines.fat(segment, '#ffffff', 2, 0.5) as THREE.Mesh).material as LineMaterial
    expect([opaque.transparent, opaque.depthWrite]).toEqual([false, true])
    expect([faded.transparent, faded.depthWrite]).toEqual([true, false])
  })

  it('empties a group and stops resizing the lines it held', () => {
    const lines = new LineFactory()
    lines.resize(800, 600)
    const group = new THREE.Group()
    const line = lines.fat(segment, '#ffffff', 2)
    group.add(line, lines.thin(segment, '#ffffff'))
    lines.clear(group)
    expect(group.children).toHaveLength(0)
    lines.resize(100, 100)
    expect(resolution(line)).toEqual([800, 600])
  })

  it('computes the dash distances of a dashed hairline', () => {
    const lines = new LineFactory()
    expect(lines.thin(segment, '#ffffff', 1, true).geometry.getAttribute('lineDistance')).toBeDefined()
    expect(lines.thin(segment, '#ffffff').geometry.getAttribute('lineDistance')).toBeUndefined()
  })
})
