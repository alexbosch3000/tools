// Tests of the levels of the data: the scale, the Sun followed through it, what the course says of it, and the keys of the views.
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS } from '../astro/chart'
import { ORB_SETS, type OrbSetId } from '../astro/orbs'
import { BODY_IDS, HOUSE_SYSTEM_LABELS, type HouseSystem } from '../astro/zodiac'
import { EXAMPLE_BIRTH, resolveBirth, type BirthInput } from '../state/birth'
import { DATA_LEVELS, itemsFor, LEVEL_ITEMS, LEVEL_REMARKS, STEP_LEVEL_ITEMS, sunByLevel } from './levels'
import { STEPS } from './reading'

const chartOf = (birth: BirthInput, settings = DEFAULT_SETTINGS) => computeChart(resolveBirth(birth)!.utcMs, { lat: birth.lat, lon: birth.lon }, settings)

describe('DATA_LEVELS', () => {
  it('goes from 0 to 4, with one name each', () => {
    expect(DATA_LEVELS.map(({ level }) => level)).toEqual([0, 1, 2, 3, 4])
    expect(DATA_LEVELS.map(({ name }) => name)).toEqual(['Déclaré', 'Physique', 'Convention', 'Doctrine', 'Interprétation'])
  })
})

describe('sunByLevel', () => {
  it('follows the Sun of the chart from the birth to the keywords', () => {
    expect(sunByLevel(chartOf(EXAMPLE_BIRTH), EXAMPLE_BIRTH)).toEqual([
      'Naissance le 1er janvier 2000, 12:00, Paris (75), France',
      'Longitude 280,33°, avance de 1,02° par jour',
      expect.stringMatching(/^10°19' \S+ Capricorne, maison X$/),
      'Signe de Terre, gouverné par Saturne',
      expect.stringMatching(/^Mots-clés : /),
    ])
  })

  it('leaves the house out without a birth time, and names both rulers when they differ', () => {
    const birth = { ...EXAMPLE_BIRTH, date: '2000-11-10', timeUnknown: true }
    const [declared, , convention, doctrine] = sunByLevel(chartOf(birth), birth)
    expect(declared).toContain('heure inconnue')
    expect(convention).toMatch(/Scorpion$/)
    expect(doctrine).toBe('Signe d’Eau, gouverné par Mars, ou Pluton pour les modernes')
  })
})

describe('LEVEL_REMARKS', () => {
  it('says that no convention moves a body, as the engine computes it', () => {
    expect(LEVEL_REMARKS[1]).toContain('ne déplace aucun astre')
    const longitudes = (settings = DEFAULT_SETTINGS) => BODY_IDS.map((id) => chartOf(EXAMPLE_BIRTH, settings).points[id].lon)
    for (const houseSystem of Object.keys(HOUSE_SYSTEM_LABELS) as HouseSystem[]) expect(longitudes({ ...DEFAULT_SETTINGS, houseSystem })).toEqual(longitudes())
    for (const orbSet of Object.keys(ORB_SETS) as OrbSetId[]) expect(longitudes({ ...DEFAULT_SETTINGS, orbSet })).toEqual(longitudes())
  })
})

describe('keys of the views', () => {
  it('has one key for each step of the guided reading', () => {
    expect(STEP_LEVEL_ITEMS).toHaveLength(STEPS.length)
  })

  it('names each level once, the lowest first', () => {
    for (const items of [...Object.values(LEVEL_ITEMS), ...STEP_LEVEL_ITEMS].map((timed) => itemsFor(timed, true))) {
      const levels = items.map(([level]) => level)
      expect(levels).toEqual([...new Set(levels)].sort())
    }
  })

  it('announces nothing that an unknown birth time leaves out', () => {
    expect(itemsFor(STEP_LEVEL_ITEMS[1], false)).toEqual([])
    expect(itemsFor(STEP_LEVEL_ITEMS[3], false).map(([level]) => level)).toEqual([1, 2, 4])
    for (const items of [LEVEL_ITEMS.aspectCards, LEVEL_ITEMS.themes, ...STEP_LEVEL_ITEMS]) {
      expect(itemsFor(items, false).map(([, what]) => what).join(), 'without a time').not.toMatch(/maison|cuspide|angle|jour ou nuit|maître|hémisphère|rang/)
      expect(itemsFor(items, true).map(([, what]) => what)).toEqual(items.map(([, what]) => what))
    }
  })
})
