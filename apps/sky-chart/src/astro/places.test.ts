// Checks place search ranking, accents, exonyms, region filters and coordinate parsing.
import { describe, expect, it } from 'vitest'
import { normalize, parseCoordinates, parsePlaces, placeLabel, searchPlaces } from './places'

const DATA = [
  'Paris\tFR\t75\t48.8534\t2.3488',
  'London\tGB\t\t51.5085\t-0.1257',
  'Saint-Étienne\tFR\t42\t45.4339\t4.3900',
  'Paris\tUS\tTX\t33.6609\t-95.5555',
  'Montluçon\tFR\t03\t46.3402\t2.6025',
  'Saint-Denis\tRE\tRE\t-20.8823\t55.4504',
  'Saint-Denis\tFR\t93\t48.9356\t2.3539',
  'Parisot\tFR\t81\t43.8000\t1.8500',
].join('\n')

const places = parsePlaces(DATA)
const names = (query: string) => searchPlaces(places, query).map((p) => `${p.name}/${p.country}/${p.region}`)

describe('parsePlaces', () => {
  it('reads the time zone when the list gives one', () => {
    const [paris, saintPierre] = parsePlaces('Paris\tFR\t75\t48.8534\t2.3488\nSaint-Pierre\tPM\t\t46.7738\t-56.1815\tAmerica/Miquelon')
    expect(paris.zone).toBeUndefined()
    expect(saintPierre).toMatchObject({ name: 'Saint-Pierre', lon: -56.1815, zone: 'America/Miquelon' })
  })
})

describe('searchPlaces', () => {
  it('ranks exact names first, then by population', () => {
    expect(names('paris')).toEqual(['Paris/FR/75', 'Paris/US/TX', 'Parisot/FR/81'])
  })

  it('ignores accents, case and saint abbreviations', () => {
    expect(names('st etienne')).toEqual(['Saint-Étienne/FR/42'])
    expect(names('MONTLUCON')).toEqual(['Montluçon/FR/03'])
  })

  it('understands French exonyms', () => {
    expect(names('Londres')).toEqual(['London/GB/'])
  })

  it('narrows by department, region or country code', () => {
    expect(names('saint denis 93')).toEqual(['Saint-Denis/FR/93'])
    expect(names('paris tx')).toEqual(['Paris/US/TX'])
    expect(names('saint denis re')[0]).toBe('Saint-Denis/RE/RE')
  })

  it('needs two characters', () => {
    expect(names('p')).toEqual([])
  })
})

describe('parseCoordinates', () => {
  it('reads decimal coordinates', () => {
    expect(parseCoordinates('48.8566, 2.3522')).toEqual({ lat: 48.8566, lon: 2.3522 })
    expect(parseCoordinates('-33.87 151.21')).toEqual({ lat: -33.87, lon: 151.21 })
  })

  it('reads degrees and minutes with cardinal points', () => {
    const c = parseCoordinates("48°51'N 2°21'E")
    expect(c?.lat).toBeCloseTo(48.85)
    expect(c?.lon).toBeCloseTo(2.35)
    expect(parseCoordinates('33 52 S, 151 12 E')?.lat).toBeCloseTo(-33.8667)
    expect(parseCoordinates("40°43'N 74°00'O")?.lon).toBeCloseTo(-74)
  })

  it('rejects text and out-of-range values', () => {
    expect(parseCoordinates('Paris')).toBeNull()
    expect(parseCoordinates('95, 10')).toBeNull()
  })
})

describe('labels', () => {
  it('normalizes and labels places in French', () => {
    expect(normalize("L'Haÿ-les-Roses")).toBe('l hay les roses')
    expect(placeLabel(places[4])).toBe('Montluçon (03), France')
    expect(placeLabel(places[1])).toBe('London, Royaume-Uni')
  })
})
