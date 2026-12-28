// Tests of the course content: lesson links and the layers of each construction step.
import { describe, expect, it } from 'vitest'
import { findEvents } from '../astro/timeline'
import type { PlanetId } from '../astro/zodiac'
import { READING_CONTRACT } from '../export/readingNotes'
import { DEFAULT_LAYERS, type Layers } from '../state/storage'
import { CONSTRUCTION_STEPS, LESSONS, layersForStep } from './lessons'

const own: Layers = { ...DEFAULT_LAYERS, equator: true, stars: false }

describe('layersForStep', () => {
  it('reveals the chart one layer group at a time', () => {
    expect(layersForStep(1, own)).toMatchObject({ ecliptic: false, horizon: false, houses: false, aspects: false, equator: true })
    expect(layersForStep(2, own)).toMatchObject({ ecliptic: true, projections: true, horizon: false })
    expect(layersForStep(3, own)).toMatchObject({ horizon: true, meridian: true, houses: false, equator: false })
    expect(layersForStep(4, own)).toMatchObject({ houses: true, aspects: false })
    expect(layersForStep(5, own)).toMatchObject({ houses: true, aspects: true })
  })

  it('uses the user layers at the free step', () => {
    expect(layersForStep(CONSTRUCTION_STEPS.length, own)).toBe(own)
  })
})

describe('LESSONS', () => {
  it('reads a chart in the order of the reading contract', () => {
    const steps = [...READING_CONTRACT.matchAll(/^### Étape \d - (.+)$/gm)].map((m) => m[1])
    expect(steps).toEqual(['Données et fiabilité', 'Angles', 'Maître du thème', 'Trio de base', 'Répartitions', 'Dominantes', 'Planète par planète', 'Synthèse'])
    const text = LESSONS[9].paragraphs.join(' ')
    const words = ['données', 'angles', 'maître d’Ascendant', 'trio de base', 'répartitions', 'onglet Dominantes', 'planètes une à une', 'figures', 'synthèse']
    const found = words.map((word) => text.indexOf(word))
    expect(found).not.toContain(-1)
    expect(found).toEqual([...found].sort((a, b) => a - b))
  })

  it('gives the length of a retrograde motion as the engine computes it', () => {
    /** Days between the two stations found in a period that holds one retrograde motion. */
    const days = (body: PlanetId, from: string, to: string) => {
      const [start, end] = findEvents(Date.parse(from), Date.parse(to), { place: { lat: 0, lon: 0 }, system: 'placidus', bodies: [body], angles: false, aspects: [] })
        .filter((e) => e.kind === 'station')
      return (end.utcMs - start.utcMs) / 86400000
    }
    expect(LESSONS[8].paragraphs.join(' ')).toContain('deux à trois mois pour Mars, environ quatre mois pour Jupiter et plus de cinq pour Neptune et Pluton')
    expect(days('mars', '2003-06-01', '2003-11-01')).toBeGreaterThan(59)
    expect(days('mars', '2012-01-01', '2012-06-01')).toBeLessThan(92)
    expect(days('jupiter', '2010-06-01', '2010-12-31') / 30.4).toBeCloseTo(3.9, 0)
    expect(days('neptune', '2010-04-01', '2010-12-31')).toBeGreaterThan(152)
    expect(days('pluto', '2010-03-01', '2010-11-01')).toBeGreaterThan(152)
  }, 20000)

  it('points to existing construction steps', () => {
    for (const lesson of LESSONS) {
      if (lesson.step !== undefined) {
        expect(lesson.view).toBe('explorer')
        expect(lesson.step).toBeGreaterThanOrEqual(1)
        expect(lesson.step).toBeLessThanOrEqual(CONSTRUCTION_STEPS.length)
      }
    }
  })
})
