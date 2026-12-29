// Tests of the board of the aspects: what a pick shows, the signs and houses of each aspect, and what an unknown birth time leaves out.
import { describe, expect, it } from 'vitest'
import { findAspects } from '../astro/aspects'
import { aspectPoints, type Chart } from '../astro/chart'
import { ASPECTS, BODY_IDS, type BodyId } from '../astro/zodiac'
import { isShown, readAspectBoard } from './aspectBoard'
import { quietChart, SAMPLE } from './fixtures/charts'

const DISPLAYED = BODY_IDS.filter((id) => id !== 'fortune')
/** A quiet chart whose aspects are those of its own longitudes, every type ticked. */
const quiet = (longitudes: Parameters<typeof quietChart>[0]): Chart => {
  const chart = quietChart(longitudes)
  const settings = { ...chart.settings, aspects: ASPECTS.map((a) => a.id) }
  return { ...chart, settings, aspects: findAspects(aspectPoints(chart, BODY_IDS, true), settings) }
}
const cardOf = (chart: Chart, a: string, b: string, bodies: readonly BodyId[] = DISPLAYED) =>
  readAspectBoard(chart, bodies, true).cards.find((card) => card.aspect.a === a && card.aspect.b === b)

describe('isShown', () => {
  it('shows everything without a pick, and what holds the only point picked', () => {
    expect(isShown(['sun', 'moon'], [])).toBe(true)
    expect(isShown(['sun', 'moon'], ['moon'])).toBe(true)
    expect(isShown(['sun', 'moon'], ['mars'])).toBe(false)
  })

  it('shows only what lies between the points picked, as soon as there are two', () => {
    expect(isShown(['sun', 'moon'], ['moon', 'mars'])).toBe(false)
    expect(isShown(['sun', 'moon'], ['moon', 'mars', 'sun'])).toBe(true)
    expect(isShown(['uranus', 'moon', 'saturn'], ['moon', 'saturn'])).toBe(false)
  })
})

describe('readAspectBoard', () => {
  it('gives the aspects of the chart between the displayed points, tightest first', () => {
    const { points, cards } = readAspectBoard(SAMPLE, DISPLAYED, true)
    expect(points).toEqual([...DISPLAYED, 'asc', 'mc'])
    expect(cards).toHaveLength(19)
    expect(cards.map((card) => card.aspect.orb)).toEqual(cards.map((card) => card.aspect.orb).sort((a, b) => a - b))
    const withoutMoon = readAspectBoard(SAMPLE, DISPLAYED.filter((id) => id !== 'moon'), true)
    expect(withoutMoon.cards.flatMap((card) => [card.aspect.a, card.aspect.b])).not.toContain('moon')
    expect(withoutMoon.figures).toEqual([])
  })

  it('gives the sign and the house of both ends, and no house to an angle', () => {
    expect(cardOf(SAMPLE, 'sun', 'saturn')!.ends).toEqual([
      { id: 'sun', sign: 9, house: 10, houseAcross: null }, { id: 'saturn', sign: 1, house: 1, houseAcross: null },
    ])
    expect(cardOf(SAMPLE, 'sun', 'moon')!.ends[1]).toEqual({ id: 'moon', sign: 7, house: 8, houseAcross: 7 })
    expect(cardOf(SAMPLE, 'mars', 'mc')!.ends[1]).toEqual({ id: 'mc', sign: 8, house: null, houseAcross: null })
  })

  it('marks as out of sign only the aspects that imply a distance between signs', () => {
    expect(cardOf(SAMPLE, 'venus', 'mars')!.aspect.outOfSign).toBe(true)
    expect(cardOf(SAMPLE, 'sun', 'saturn')!.aspect.outOfSign).toBe(false)
    expect(cardOf(quiet({ sun: 10, moon: 55.1 }), 'sun', 'moon')!.aspect).toMatchObject({ type: 'semisquare', outOfSign: false })
    expect(cardOf(quiet({ sun: 10, moon: 82.05 }), 'sun', 'moon')!.aspect).toMatchObject({ type: 'quintile', outOfSign: false })
  })

  it('finds the figures between the points that can be picked, angles included', () => {
    expect(readAspectBoard(SAMPLE, DISPLAYED, true).figures).toMatchObject([{ type: 'tSquare', points: ['uranus', 'moon', 'saturn'] }])
    const withAngle = quiet({ sun: 10, saturn: 190.4, asc: 100 })
    expect(readAspectBoard(withAngle, DISPLAYED, true).figures).toMatchObject([{ points: ['asc', 'sun', 'saturn'] }])
    expect(readAspectBoard(withAngle, DISPLAYED, false).figures).toEqual([])
  })

  it('leaves out the angles, the Part of Fortune and every house without a birth time', () => {
    const { points, cards } = readAspectBoard(SAMPLE, BODY_IDS, false)
    expect(points).toEqual(DISPLAYED)
    expect(cards.length).toBeGreaterThan(10)
    for (const { ends } of cards) for (const end of ends) expect(end).toMatchObject({ house: null, houseAcross: null })
  })
})
