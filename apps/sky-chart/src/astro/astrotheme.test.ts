// Compares nine charts of fictitious people with what Astrotheme displays: every accepted difference is named here.
import { describe, expect, it } from 'vitest'
import { diff180, separation } from './angles'
import { computeChart, DEFAULT_SETTINGS, type Chart } from './chart'
import { ASPECTS, MINOR_IDS, POINT_IDS, type BodyId } from './zodiac'
import reference from './fixtures/astrotheme.json'

/**
 * fixtures/astrotheme.json was copied by hand from www.astrotheme.fr, whose settings were: tropical
 * zodiac, Placidus, true node, true Lilith, "sauts Astrotheme" on. Longitudes, cusps and orbs are in
 * degrees, from values the site rounds to the minute; `points` gives the longitude and the house. The four
 * asteroids are kept with the rest of the results, although SkyChart does not compute them.
 * Coordinates are those the site displays, also rounded to the minute.
 */
const MINUTE = 1 / 60
/** Half a minute of rounding on their side, up to 0.33' between the two ephemerides. */
const POSITION_TOLERANCE = 0.85 * MINUTE
/** Rounded coordinates move the cusps by more than the rounding of the cusps themselves. */
const ANGLE_TOLERANCE = 1.25 * MINUTE
/** An orb adds up the rounding of the orb itself and that of the coordinates. */
const ORB_TOLERANCE = 1.5 * MINUTE
/** The osculating apogee magnifies small differences between lunar theories: 2.1' in 99 % of cases. */
const TRUE_LILITH_TOLERANCE = 2 * MINUTE

/** Inside the polar circle Astrotheme takes the setting point for the Ascendant: angles, houses and lots differ. */
const REVERSED_ASCENDANT = 'tromso-1990'

/**
 * House where Astrotheme counts a body: the next one when its cusp is less than 1° ahead, or 2° for the Ascendant
 * and the Midheaven (https://www.astrotheme.com/astrology_houses.php), a convention SkyChart does not follow.
 */
function houseWithJump(lon: number, { house, cusps }: { house: number; cusps: readonly number[] }): number {
  const next = (house % 12) + 1
  return diff180(lon, cusps[next - 1]) < (next === 1 || next === 10 ? 2 : 1) ? next : house
}

const chartOf = (ref: (typeof reference)[number]) =>
  computeChart(Date.parse(ref.utc), { lat: ref.lat, lon: ref.lon }, {
    ...DEFAULT_SETTINGS, lilithType: 'true', orbSet: 'astrotheme', aspects: ASPECTS.map((a) => a.id),
  })
const longitudeOf = (chart: Chart, id: string) =>
  id === 'asc' ? chart.houses.asc : id === 'mc' ? chart.houses.mc : chart.points[id as BodyId].lon
const gap = (a: number, b: number) => Math.abs(diff180(a, b))

describe.each(reference)('Astrotheme chart $id', (ref) => {
  const chart = chartOf(ref)
  const reversed = ref.id === REVERSED_ASCENDANT
  const points = Object.entries(ref.points) as [BodyId, [number, number]][]

  it.each(points.filter(([id]) => id !== 'fortune'))('%s longitude', (id, [lon]) => {
    expect(gap(lon, chart.points[id].lon)).toBeLessThan(id === 'lilith' ? TRUE_LILITH_TOLERANCE : POSITION_TOLERANCE)
  })

  it('bodies in retrograde motion', () => {
    const bodies = points.map(([id]) => id).filter((id) => !(POINT_IDS as readonly string[]).includes(id))
    expect(bodies.filter((id) => chart.points[id].retrograde)).toEqual(bodies.filter((id) => (ref.retrograde as string[]).includes(id)))
  })

  it('Midheaven', () => {
    expect(gap(ref.cusps[9], chart.houses.mc)).toBeLessThan(ANGLE_TOLERANCE)
  })

  it('orb of every aspect', () => {
    for (const [a, type, b, orb] of ref.aspects as [string, string, string, number][]) {
      if (reversed && b === 'asc') continue
      const { angle } = ASPECTS.find((x) => x.id === type)!
      const actual = Math.abs(separation(longitudeOf(chart, a), longitudeOf(chart, b)) - angle)
      expect(Math.abs(actual - orb), `${a} ${type} ${b}`).toBeLessThan(ORB_TOLERANCE)
    }
  })

  it('list of aspects, with the orb set of the site', () => {
    const isListed = (id: string) => !(([...MINOR_IDS, ...POINT_IDS] as string[]).includes(id) || (reversed && id === 'asc'))
    const nameOf = (a: string, type: string, b: string) => `${a} ${type} ${b}`
    const listed = (ref.aspects as [string, string, string, number][])
      .filter(([a, , b]) => isListed(a) && isListed(b)).map(([a, type, b]) => nameOf(a, type, b))
    const found = chart.aspects.filter((x) => isListed(x.a) && isListed(x.b)).map((x) => nameOf(x.a, x.type, x.b))
    expect(found.toSorted()).toEqual(listed.toSorted())
  })

  if (reversed) {
    it('Ascendant opposite to the rising point', () => {
      expect(gap(ref.cusps[0] + 180, chart.houses.asc)).toBeLessThan(ANGLE_TOLERANCE)
    })
    return
  }

  it('cusps, Part of Fortune and houses', () => {
    ref.cusps.forEach((cusp, i) => expect(gap(cusp, chart.houses.cusps[i]), `cusp ${i + 1}`).toBeLessThan(ANGLE_TOLERANCE))
    expect(gap(ref.points.fortune[0], chart.points.fortune.lon)).toBeLessThan(ANGLE_TOLERANCE)
    for (const [id, [, house]] of points) {
      const point = chart.points[id]
      expect(houseWithJump(point.lon, { house: point.house, cusps: chart.houses.cusps }), id).toBe(house)
    }
  })
})
