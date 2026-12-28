// Tests of the angles in the table and on the wheel: a cusp only bears the name of an angle that it marks.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS } from '../astro/chart'
import type { HouseSystem } from '../astro/zodiac'
import { formatPositionPrecise } from '../format'
import { EXAMPLE_BIRTH, resolveBirth } from '../state/birth'
import { ChartWheel } from './ChartWheel'
import { AnglesTable } from './Tables'

const birthMs = resolveBirth(EXAMPLE_BIRTH)!.utcMs
const chartWith = (houseSystem: HouseSystem) =>
  computeChart(birthMs, { lat: EXAMPLE_BIRTH.lat, lon: EXAMPLE_BIRTH.lon }, { ...DEFAULT_SETTINGS, houseSystem })

/** Rows of the table of the houses, by name. */
function rows(houseSystem: HouseSystem): Record<string, string> {
  const html = renderToStaticMarkup(createElement(AnglesTable, { chart: chartWith(houseSystem) })).replace(/&#x27;/g, "'").replace(/&quot;/g, '"')
  return Object.fromEntries([...html.matchAll(/<th scope="row">(.*?)<\/th><td class="num-text">(.*?)<\/td>/g)].map((m) => [m[1], m[2]]))
}

/** Cusps drawn as lines of their own, the others being covered by the line of an angle. */
const cuspLines = (houseSystem: HouseSystem) => renderToStaticMarkup(createElement(ChartWheel, {
  chart: chartWith(houseSystem), bodies: [], aspects: [], orientation: 'asc', selected: null, onSelect: () => {},
})).match(/class="wheel__cusp"/g)!.length

describe('angles and cusps', () => {
  const { asc, mc } = chartWith('placidus').houses
  const angles = {
    AS: formatPositionPrecise(asc), FC: formatPositionPrecise(mc + 180), DS: formatPositionPrecise(asc + 180), MC: formatPositionPrecise(mc),
  }

  it('gives the four angles on the cusps of a quadrant system', () => {
    const table = rows('placidus')
    expect(Object.keys(table)).toHaveLength(12)
    expect(table).toMatchObject({ 'I · AS': angles.AS, 'IV · FC': angles.FC, 'VII · DS': angles.DS, 'X · MC': angles.MC })
    expect(cuspLines('placidus')).toBe(8)
  })

  it('separates the Midheaven from the tenth cusp with equal houses', () => {
    const table = rows('equal')
    expect(Object.keys(table)).toHaveLength(14)
    expect(table).toMatchObject({ 'I · AS': angles.AS, 'VII · DS': angles.DS, FC: angles.FC, MC: angles.MC })
    expect(table).toHaveProperty('X')
    expect(cuspLines('equal')).toBe(10)
  })

  it('separates every angle from the cusps with whole signs', () => {
    const table = rows('wholeSign')
    expect(Object.keys(table)).toHaveLength(16)
    expect(table).toMatchObject(angles)
    expect(table.I).toMatch(/^0°00/)
    expect(cuspLines('wholeSign')).toBe(12)
  })
})
