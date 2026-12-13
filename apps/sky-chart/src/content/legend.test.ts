// Tests of the 3D legend: every layer is explained and the colours stay distinguishable by name.
import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYERS, type Layers } from '../state/storage'
import { colorName } from './colors'
import { CONSTRUCTION_STEPS, layersForStep } from './lessons'
import { legendFor, LEGEND, QUADRANT_COLORS, SCENE_COLORS } from './legend'

const none: Layers = {
  stars: false, ecliptic: false, equator: false, horizon: false, meridian: false, houses: false, aspects: false, projections: false, earth: false,
}

describe('legend', () => {
  it('explains every layer of the 3D view', () => {
    for (const layer of Object.keys(DEFAULT_LAYERS) as (keyof Layers)[]) {
      expect(LEGEND.some((entry) => entry.layer === layer), layer).toBe(true)
    }
  })

  it('lists only the layers that are on, or all of them on request', () => {
    expect(legendFor(none)).toEqual([])
    expect(legendFor(none, true)).toHaveLength(LEGEND.length)
    expect(legendFor({ ...none, equator: true }).map((e) => e.id)).toEqual(['equator'])
  })

  it('has a legend at every construction step', () => {
    for (let step = 1; step <= CONSTRUCTION_STEPS.length; step++) {
      expect(legendFor(layersForStep(step, DEFAULT_LAYERS)).length, `step ${step}`).toBeGreaterThan(0)
    }
  })

  it('has unique entry ids and a swatch for each entry', () => {
    expect(new Set(LEGEND.map((e) => e.id)).size).toBe(LEGEND.length)
    for (const entry of LEGEND) expect(entry.swatches.length, entry.id).toBeGreaterThan(0)
  })

  it('draws the great circles in colours that have different names', () => {
    const circles = [SCENE_COLORS.equator, SCENE_COLORS.ecliptic, SCENE_COLORS.horizon, SCENE_COLORS.meridian]
    expect(new Set(circles.map(colorName)).size).toBe(circles.length)
  })

  it('tints the four quadrants differently', () => {
    expect(new Set(QUADRANT_COLORS).size).toBe(4)
  })
})
