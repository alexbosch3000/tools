// Tests of the course content: lesson links and the layers of each construction step.
import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYERS, type Layers } from '../state/storage'
import { CONSTRUCTION_STEPS, LESSONS, layersForStep } from './lessons'

const own: Layers = { ...DEFAULT_LAYERS, equator: true, stars: false }

describe('layersForStep', () => {
  it('reveals the chart one layer group at a time', () => {
    expect(layersForStep(1, own)).toMatchObject({ ecliptic: false, horizon: false, houses: false, aspects: false, equator: true })
    expect(layersForStep(2, own)).toMatchObject({ ecliptic: true, projections: true, horizon: false })
    expect(layersForStep(3, own)).toMatchObject({ horizon: true, meridian: true, houses: false, equator: false })
    expect(layersForStep(4, own)).toMatchObject({ houses: true, aspects: false })
    expect(layersForStep(5, own)).toMatchObject({ houses: true, aspects: true })
  })

  it('uses the user layers at the free step', () => {
    expect(layersForStep(CONSTRUCTION_STEPS.length, own)).toBe(own)
  })
})

describe('LESSONS', () => {
  it('points to existing construction steps', () => {
    for (const lesson of LESSONS) {
      if (lesson.step !== undefined) {
        expect(lesson.view).toBe('explorer')
        expect(lesson.step).toBeGreaterThanOrEqual(1)
        expect(lesson.step).toBeLessThanOrEqual(CONSTRUCTION_STEPS.length)
      }
    }
  })
})
