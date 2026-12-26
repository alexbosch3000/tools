// Checks legal time from the birth data, as typed on Astrotheme and Astro.com, to the instant both sites show.
import { describe, expect, it } from 'vitest'
import astrodienst from '../astro/fixtures/astrodienst.json'
import astrotheme from '../astro/fixtures/astrotheme.json'
import { EXAMPLE_BIRTH, resolveBirth, type BirthInput } from './birth'
import { legalTimeNotice } from './legalTime'

const birthOf = (date: string, time: string, placeLabel: string, zone = 'Europe/Paris'): BirthInput =>
  ({ ...EXAMPLE_BIRTH, date, time, placeLabel, zone: { kind: 'iana', zone } })
const instantOf = (birth: BirthInput) => new Date(resolveBirth(birth)!.utcMs).toISOString().replace('.000Z', 'Z')
const noticeOf = (date: string, placeLabel: string, time = '12:00') => legalTimeNotice(birthOf(date, time, placeLabel))?.minutes ?? null

const charts = [...astrotheme, ...astrodienst]
/** Places where the zone of Paris does not hold, as the place list of SkyChart names them. */
const NOTICED: Record<string, string> = { 'lyon-1940': 'Lyon (69), France', 'strasbourg-1905': 'Strasbourg (67), France' }

describe.each(charts.filter((c) => !NOTICED[c.id]))('birth of $request.name, $request.place', ({ request, utc }) => {
  it('is at the instant the site shows, without a notice', () => {
    const birth = birthOf(request.date, request.time, request.place, request.zone)
    expect(instantOf(birth)).toBe(utc)
    expect(legalTimeNotice(birth)).toBeNull()
  })
})

describe.each(charts.filter((c) => NOTICED[c.id]))('birth of $request.name, $request.place', ({ id, request, utc }) => {
  it('is at the instant the site shows once the notice is applied', () => {
    const birth = birthOf(request.date, request.time, NOTICED[id])
    expect(instantOf(birth)).not.toBe(utc)
    const notice = legalTimeNotice(birth)!
    expect(instantOf({ ...birth, zone: { kind: 'offset', minutes: notice.minutes } })).toBe(utc)
  })
})

describe('legalTimeNotice', () => {
  it('follows the calendar of the unoccupied zone', () => {
    expect(noticeOf('1940-06-10', 'Lyon (69), France')).toBeNull()
    expect(noticeOf('1940-07-01', 'Lyon (69), France')).toBe(60)
    expect(noticeOf('1941-05-04', 'Lyon (69), France')).toBe(60)
    // Double summer time there, German summer time in Paris: the clocks agree.
    expect(noticeOf('1941-07-01', 'Lyon (69), France')).toBeNull()
    expect(noticeOf('1941-12-15', 'Lyon (69), France')).toBe(60)
    expect(noticeOf('1942-07-01', 'Lyon (69), France')).toBeNull()
    expect(noticeOf('1944-12-15', 'Lyon (69), France')).toBeNull()
  })

  it('follows German time in Alsace and Moselle until 1918, summer time included', () => {
    expect(noticeOf('1905-06-01', 'Metz (57), France')).toBe(60)
    expect(noticeOf('1917-07-01', 'Colmar (68), France')).toBe(120)
    expect(noticeOf('1919-06-01', 'Metz (57), France')).toBeNull()
    expect(noticeOf('1940-12-15', 'Metz (57), France')).toBeNull()
  })

  it('covers the 13 departments the line crossed, the 34 beyond it and both parts of Corsica', () => {
    const codes = ['2A', '2B', ...Array.from({ length: 95 }, (_, i) => String(i + 1).padStart(2, '0'))]
    const noticed = codes.filter((code) => noticeOf('1940-12-15', `Commune (${code}), France`) !== null)
    expect(noticed).toHaveLength(13 + 34 + 2)
    expect(noticed).toEqual(expect.arrayContaining(['01', '03', '16', '18', '24', '33', '37', '39', '40', '41', '64', '71', '86']))
    expect(noticeOf('1940-12-15', 'Clermont-Ferrand (63), France')).toBe(60)
  })

  it('stays silent where the time of Paris applied', () => {
    expect(noticeOf('1940-12-15', 'Paris (75), France')).toBeNull()
    expect(noticeOf('1940-12-15', 'Paris, France')).toBeNull()
    expect(noticeOf('1905-06-01', 'Nancy (54), France')).toBeNull()
  })

  it('speaks for coordinates, whose department is not known', () => {
    expect(noticeOf('1940-12-15', '45°45\' N, 4°51\' E')).toBe(60)
    expect(noticeOf('1905-06-01', '48°35\' N, 7°45\' E')).toBe(60)
  })

  it('leaves a manual offset, another zone or an invalid date alone', () => {
    const lyon = birthOf('1940-12-15', '12:00', 'Lyon (69), France')
    expect(legalTimeNotice({ ...lyon, zone: { kind: 'offset', minutes: 60 } })).toBeNull()
    expect(legalTimeNotice({ ...lyon, zone: { kind: 'iana', zone: 'Europe/Brussels' } })).toBeNull()
    expect(legalTimeNotice({ ...lyon, date: '' })).toBeNull()
  })
})
