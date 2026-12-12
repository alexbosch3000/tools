// Checks glyph spreading on the wheel: minimum gaps, small displacements, order and wrap-around at 0 Aries.
import { describe, expect, it } from 'vitest'
import { minimumGap, polar, spreadLongitudes } from './layout'
import { diff180 } from '../astro/angles'

describe('polar', () => {
  it('puts the reference at 9 o’clock and the next quadrant below', () => {
    const [x0, y0] = polar(100, 10, 100)
    expect(x0).toBeCloseTo(-10)
    expect(y0).toBeCloseTo(0)
    const [x1, y1] = polar(190, 10, 100)
    expect(x1).toBeCloseTo(0)
    expect(y1).toBeCloseTo(10)
  })
})

describe('spreadLongitudes', () => {
  it('leaves well separated glyphs in place', () => {
    expect(spreadLongitudes([10, 50, 200], 6)).toEqual([10, 50, 200])
  })

  it('fans out a stellium symmetrically', () => {
    const out = spreadLongitudes([100, 101, 102], 6)
    expect(minimumGap(out)).toBeGreaterThanOrEqual(6 - 1e-9)
    expect(out[1]).toBeCloseTo(101)
    expect(out[0]).toBeLessThan(out[1])
  })

  it('handles clusters across 0 Aries', () => {
    const lons = [358, 359.5, 1, 2]
    const out = spreadLongitudes(lons, 5)
    expect(minimumGap(out)).toBeGreaterThanOrEqual(5 - 1e-9)
    out.forEach((v, i) => expect(Math.abs(diff180(lons[i], v))).toBeLessThan(10))
  })

  it('merges chains of clusters until nothing overlaps', () => {
    const lons = [10, 14, 18, 22, 26, 30, 200, 203]
    const out = spreadLongitudes(lons, 6)
    expect(minimumGap(out)).toBeGreaterThanOrEqual(6 - 1e-9)
  })

  it('keeps the zodiac order inside a cluster', () => {
    const lons = [52, 50, 51]
    const out = spreadLongitudes(lons, 6)
    expect(out[1]).toBeLessThan(out[2])
    expect(out[2]).toBeLessThan(out[0])
  })
})
