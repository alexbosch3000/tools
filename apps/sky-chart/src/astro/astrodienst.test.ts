// Compares five charts of fictitious people with the data sheets of Astro.com, which also uses the Swiss Ephemeris.
import { describe, expect, it } from 'vitest'
import { diff180 } from './angles'
import { computeChart, DEFAULT_SETTINGS } from './chart'
import { ASPECTS, type BodyId } from './zodiac'
import reference from './fixtures/astrodienst.json'

/**
 * fixtures/astrodienst.json holds what the sheets "Carte natale (Feuille de données)" of www.astro.com show with the
 * default settings: tropical zodiac, Placidus, mean Lilith, both nodes. `points` gives the longitude, the house, the
 * speed per day, the latitude and the declination, in degrees, from values rounded to the arc second. An aspect gives
 * its orb, rounded to the minute, and whether it is applying (`a`) or separating (`s`); its node is the mean one.
 */
const SECOND = 1 / 3600
/** The two ephemerides differ by up to 0.33' in longitude; the true node by a little more. */
const LONGITUDE_TOLERANCE = 20 * SECOND
const LATITUDE_TOLERANCE = 25 * SECOND
const SPEED_TOLERANCE = 4 * SECOND
const CUSP_TOLERANCE = 1.5 * SECOND
const ORB_TOLERANCE = 1 / 60

type Sheet = (typeof reference)[number]
type Values = [lon: number, house: number, speed: number, lat: number, dec: number]
type SheetAspect = [a: string, type: string, b: string, orb: number, phase: string]

const chartOf = (sheet: Sheet, nodeType: 'mean' | 'true') =>
  computeChart(Date.parse(sheet.utc), { lat: sheet.lat, lon: sheet.lon }, {
    ...DEFAULT_SETTINGS, nodeType, orbSet: 'astrodienst', aspects: ASPECTS.map((a) => a.id),
  })
const nameOf = (a: string, type: string, b: string) => `${a} ${type} ${b}`

describe.each(reference)('Astro.com chart $id', (sheet) => {
  const withTrueNode = chartOf(sheet, 'true')
  const withMeanNode = chartOf(sheet, 'mean')
  const listed = sheet.aspects as SheetAspect[]
  // The sheet has no Part of Fortune.
  const found = withMeanNode.aspects.filter((x) => x.a !== 'fortune' && x.b !== 'fortune')

  it.each(Object.entries(sheet.points) as unknown as [string, Values][])('%s', (id, [lon, house, speed, lat, dec]) => {
    const point = id === 'trueNode' ? withTrueNode.points.node : id === 'meanNode' ? withMeanNode.points.node : withMeanNode.points[id as BodyId]
    expect(Math.abs(diff180(lon, point.lon))).toBeLessThan(LONGITUDE_TOLERANCE)
    expect(Math.abs(lat - point.lat)).toBeLessThan(LATITUDE_TOLERANCE)
    expect(Math.abs(dec - point.dec)).toBeLessThan(LATITUDE_TOLERANCE)
    expect(Math.abs(speed - point.speed)).toBeLessThan(SPEED_TOLERANCE)
    expect(point.house).toBe(house)
  })

  it('cusps and house system', () => {
    expect(withMeanNode.houses.system).toBe(sheet.houseSystem)
    sheet.cusps.forEach((cusp, i) => expect(Math.abs(diff180(cusp, withMeanNode.houses.cusps[i])), `cusp ${i + 1}`).toBeLessThan(CUSP_TOLERANCE))
  })

  it('list of aspects, with the orb set of the site', () => {
    expect(found.map((x) => nameOf(x.a, x.type, x.b)).toSorted()).toEqual(listed.map(([a, type, b]) => nameOf(a, type, b)).toSorted())
  })

  it('orb and phase of every aspect', () => {
    for (const [a, type, b, orb, phase] of listed) {
      const aspect = found.find((x) => x.a === a && x.b === b && x.type === type)
      expect(Math.abs((aspect?.orb ?? NaN) - orb), nameOf(a, type, b)).toBeLessThan(ORB_TOLERANCE)
      // SkyChart gives no phase to the aspects of the angles, whose speed depends on the place.
      if (aspect?.applying != null) expect(aspect.applying ? 'a' : 's', nameOf(a, type, b)).toBe(phase)
    }
  })
})
