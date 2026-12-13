// Tests of the selection of the aspects drawn on the 3D sphere.
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS } from '../astro/chart'
import { BODY_IDS } from '../astro/zodiac'
import { resolveBirth, EXAMPLE_BIRTH } from '../state/birth'
import { skyAspects } from './sceneAspects'

const birthMs = resolveBirth(EXAMPLE_BIRTH)!.utcMs
const chart = computeChart(birthMs, { lat: EXAMPLE_BIRTH.lat, lon: EXAMPLE_BIRTH.lon }, DEFAULT_SETTINGS)
const bodies = BODY_IDS.filter((id) => id !== 'fortune')

describe('skyAspects', () => {
  it('leaves conjunctions out: there is no chord between two bodies at the same place', () => {
    expect(chart.aspects.some((a) => a.type === 'conjunction')).toBe(true)
    expect(skyAspects(chart, bodies, true).some((a) => a.type === 'conjunction')).toBe(false)
  })

  it('includes aspects to the Ascendant and Midheaven only when the angles are shown', () => {
    const involvesAngle = (a: { a: string; b: string }) => ['asc', 'mc'].some((id) => a.a === id || a.b === id)
    expect(skyAspects(chart, bodies, true).some(involvesAngle)).toBe(true)
    expect(skyAspects(chart, bodies, false).some(involvesAngle)).toBe(false)
  })

  it('keeps only the displayed bodies', () => {
    const shown = new Set(['sun', 'moon', 'mars'])
    const result = skyAspects(chart, ['sun', 'moon', 'mars'], false)
    for (const a of result) {
      expect(shown.has(a.a)).toBe(true)
      expect(shown.has(a.b)).toBe(true)
    }
    expect(skyAspects(chart, [], true)).toEqual([])
  })

  it('rates the closeness to exactness between 0 and 1, the tightest aspect being the strongest', () => {
    const result = skyAspects(chart, bodies, true)
    expect(result.length).toBeGreaterThan(5)
    for (const a of result) {
      expect(a.strength).toBeGreaterThanOrEqual(0)
      expect(a.strength).toBeLessThanOrEqual(1)
      expect(a.strength).toBeCloseTo(1 - a.orb / a.maxOrb, 12)
    }
    const tightest = result.reduce((best, a) => (a.orb < best.orb ? a : best))
    expect(Math.max(...result.map((a) => a.strength))).toBe(tightest.strength)
  })

  it('colours harmonious aspects blue and tense aspects red, like the wheel', () => {
    const trine = skyAspects(chart, bodies, true).find((a) => a.type === 'trine')
    const square = skyAspects(chart, bodies, true).find((a) => a.type === 'square')
    expect(trine?.color).toBe('#5fa8ef')
    expect(square?.color).toBe('#ef6b6b')
  })
})
