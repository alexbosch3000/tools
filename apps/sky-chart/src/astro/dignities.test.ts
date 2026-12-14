// Checks the tables of essential dignities and the dignities of known positions.
import { describe, expect, it } from 'vitest'
import {
  CHALDEAN_ORDER, EGYPTIAN_TERMS, essentialDignities, faceRuler, signRuler, termRuler, TRIPLICITIES,
} from './dignities'
import { PLANET_IDS } from './zodiac'

const at = (sign: number, degree: number) => sign * 30 + degree

describe('Egyptian terms', () => {
  it('splits every sign into five segments ending at 30°, one per non-luminary traditional planet', () => {
    for (const terms of EGYPTIAN_TERMS) {
      expect(terms).toHaveLength(5)
      expect(terms[4][1]).toBe(30)
      for (let i = 1; i < 5; i++) expect(terms[i][1]).toBeGreaterThan(terms[i - 1][1])
      expect(new Set(terms.map(([ruler]) => ruler))).toEqual(new Set(['saturn', 'jupiter', 'mars', 'venus', 'mercury']))
    }
  })

  it('gives each planet its classical total of degrees', () => {
    const totals: Record<string, number> = {}
    for (const terms of EGYPTIAN_TERMS) {
      terms.forEach(([ruler, end], i) => { totals[ruler] = (totals[ruler] ?? 0) + end - (i ? terms[i - 1][1] : 0) })
    }
    expect(totals).toEqual({ saturn: 57, jupiter: 79, mars: 66, venus: 82, mercury: 76 })
  })

  it('finds the term of a longitude, the end degree belonging to the next segment', () => {
    expect(termRuler(at(0, 0))).toBe('jupiter')
    expect(termRuler(at(0, 5.99))).toBe('jupiter')
    expect(termRuler(at(0, 6))).toBe('venus')
    expect(termRuler(at(4, 26))).toBe('mars')
    expect(termRuler(at(11, 29.99))).toBe('saturn')
  })
})

describe('faces', () => {
  it('follow the Chaldean order from Mars at 0° Aries', () => {
    expect(CHALDEAN_ORDER).toHaveLength(7)
    expect([0, 10, 20].map((d) => faceRuler(at(0, d)))).toEqual(['mars', 'sun', 'venus'])
    expect([0, 10, 20].map((d) => faceRuler(at(4, d)))).toEqual(['saturn', 'jupiter', 'mars'])
    expect([0, 10, 20].map((d) => faceRuler(at(11, d)))).toEqual(['saturn', 'jupiter', 'mars'])
  })

  it('wrap around the zodiac', () => {
    expect(faceRuler(at(11, 25))).toBe(faceRuler(at(4, 25)))
    expect(faceRuler(-5)).toBe('mars')
  })
})

describe('triplicities', () => {
  it('give one day, one night and one participating ruler per element', () => {
    for (const rulers of Object.values(TRIPLICITIES)) expect(new Set(Object.values(rulers)).size).toBe(3)
    expect(TRIPLICITIES.fire).toEqual({ day: 'sun', night: 'jupiter', participating: 'saturn' })
  })
})

describe('essentialDignities', () => {
  it('reads Venus at 26° Leo in a nocturnal chart: term and face of Mars, peregrine', () => {
    const venus = essentialDignities('venus', at(4, 26), false, 'traditional')
    expect(venus).toMatchObject({ domicile: false, exaltation: false, triplicity: null, term: false, face: false, peregrine: true })
  })

  it('gives Mars in Scorpio its domicile in the traditional system only', () => {
    expect(essentialDignities('mars', at(7, 15), true, 'traditional').domicile).toBe(true)
    expect(essentialDignities('mars', at(7, 15), true, 'modern').domicile).toBe(false)
    expect(essentialDignities('pluto', at(7, 1), true, 'modern').domicile).toBe(true)
    expect(essentialDignities('pluto', at(7, 1), true, 'traditional').domicile).toBe(false)
  })

  it('marks detriment and fall', () => {
    expect(essentialDignities('venus', at(0, 3), true, 'traditional')).toMatchObject({ detriment: true, fall: false })
    expect(essentialDignities('sun', at(6, 3), true, 'traditional')).toMatchObject({ fall: true, detriment: false })
    expect(essentialDignities('venus', at(7, 3), true, 'traditional').detriment).toBe(true)
  })

  it('gives the triplicity to the ruler of the sect, then to the participating ruler', () => {
    expect(essentialDignities('sun', at(8, 3), true, 'traditional').triplicity).toBe('sect')
    expect(essentialDignities('sun', at(8, 3), false, 'traditional').triplicity).toBeNull()
    expect(essentialDignities('jupiter', at(4, 1), false, 'traditional').triplicity).toBe('sect')
    expect(essentialDignities('saturn', at(0, 27), true, 'traditional').triplicity).toBe('participating')
  })

  it('does not call a planet peregrine when it rules the triplicity out of sect', () => {
    // 20° Leo is in Mercury's term and Mars' face: by day, Jupiter only rules the fire triplicity out of sect.
    expect(essentialDignities('jupiter', at(4, 20), true, 'traditional').peregrine).toBe(false)
  })

  it('never calls the modern planets peregrine', () => {
    for (const id of ['uranus', 'neptune', 'pluto'] as const) {
      expect(essentialDignities(id, at(2, 15), true, 'traditional').peregrine).toBe(false)
    }
  })

  it('agrees with the rulers of the zodiac table', () => {
    for (let sign = 0; sign < 12; sign++) {
      const ruler = signRuler(sign, 'modern')
      expect(PLANET_IDS).toContain(ruler)
      expect(essentialDignities(ruler, at(sign, 15), true, 'modern').domicile).toBe(true)
    }
  })
})
