// Tests of the field-of-view helper.
import { describe, expect, it } from 'vitest'
import { fitFov } from './camera'

describe('fitFov', () => {
  it('keeps the field of view on landscape viewports', () => {
    expect(fitFov(45, 1.6)).toBe(45)
    expect(fitFov(45, 1)).toBe(45)
  })

  it('widens the vertical field of view so the width spans the same angle in portrait', () => {
    const fov = fitFov(45, 0.5)
    const horizontal = 2 * Math.atan(Math.tan((fov / 2) * Math.PI / 180) * 0.5) * 180 / Math.PI
    expect(horizontal).toBeCloseTo(45, 9)
    expect(fov).toBeGreaterThan(45)
  })

  it('ignores a degenerate aspect ratio', () => {
    expect(fitFov(45, 0)).toBe(45)
  })
})
