// Checks the birth place list built from GeoNames and the time zones that correct the lookup of the browser.
import { describe, expect, it } from 'vitest'
import corrections from './city-zones.json'
import { buildCityList, selectCities } from './cities-plugin.js'

const cities = selectCities()
const lines = buildCityList().split('\n').map((line) => line.split('\t'))

describe('buildCityList', () => {
  it('writes one line per place, most populous first', () => {
    expect(lines).toHaveLength(cities.length)
    expect(lines.find(([name]) => name === 'Paris')).toEqual(['Paris', 'FR', '75', '48.8534', '2.3488'])
  })

  it('gives a department to every French place', () => {
    expect(cities.filter((c) => c.country === 'FR' && !/^\d[\dAB]$/.test(c.region))).toEqual([])
  })

  it('adds the zone of a place that the lookup puts in the country next door', () => {
    const zoneOf = (name, country) => lines.find((l) => l[0] === name && l[1] === country)[5]
    expect(zoneOf('Saint-Pierre', 'PM')).toBe('America/Miquelon')
    expect(zoneOf('Delémont', 'CH')).toBe('Europe/Zurich')
    expect(zoneOf('Ville-la-Grand', 'FR')).toBe('Europe/Paris')
    expect(zoneOf('Moyale', 'KE')).toBeUndefined()
  })

  it('has no correction for a place that left the list, and only valid zones', () => {
    const keys = new Set(cities.map((c) => c.key))
    expect(Object.keys(corrections).filter((key) => !keys.has(key))).toEqual([])
    for (const zone of new Set(Object.values(corrections))) expect(() => new Intl.DateTimeFormat('en', { timeZone: zone })).not.toThrow()
  })
})
