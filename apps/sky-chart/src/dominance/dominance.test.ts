// Checks each family of the dominance engine on synthetic and real charts, the scaling and ranking, and the reference results.
import { describe, expect, it } from 'vitest'
import { norm360, signOf } from '../astro/angles'
import { computeChart, DEFAULT_SETTINGS, type Chart } from '../astro/chart'
import { houseOf } from '../astro/houses'
import { PLANET_IDS, type PlanetId } from '../astro/zodiac'
import { angularityContributions } from './angularity'
import { aspectContributions, profileAspects } from './aspectScore'
import { DEFAULT_CONFIG, FAMILIES, PRESETS, presetById, type DominanceConfig } from './config'
import { dignityContributions, MEAN_MOTION, motionOf, solarPhase } from './dignityScore'
import { dispositorsOf, mutualReceptions } from './dispositors'
import { computeDominance, ranksOf, roundNumbers } from './engine'
import { compareResults } from './compare'
import { dispositorLayout } from './graphLayout'
import { rulershipContributions } from './rulerships'

/** Two charts of the Swiss Ephemeris fixtures: Sydney, 21 March 1905, and Paris, 1 January 2000. */
const SYDNEY = computeChart(Date.parse('1905-03-21T23:10:00Z'), { lat: -33.8688, lon: 151.2093 }, DEFAULT_SETTINGS)
const MILLENNIUM = computeChart(Date.parse('2000-01-01T12:00:00Z'), { lat: 48.8566, lon: 2.3522 }, DEFAULT_SETTINGS)

/** Planets spread 36° apart unless placed, equal houses from the Ascendant, every planet at its mean speed. */
function fakeChart(lons: Partial<Record<PlanetId, number>>, options: { asc?: number; mc?: number; speeds?: Partial<Record<PlanetId, number>>; isDay?: boolean } = {}): Chart {
  const asc = options.asc ?? 0
  const cusps = Array.from({ length: 12 }, (_, i) => norm360(asc + 30 * i))
  const points = { ...MILLENNIUM.points }
  PLANET_IDS.forEach((id, i) => {
    const lon = lons[id] ?? i * 36 + 1
    points[id] = { ...points[id], lon, sign: signOf(lon), house: houseOf(lon, cusps), speed: options.speeds?.[id] ?? MEAN_MOTION[id], retrograde: false }
  })
  return {
    ...MILLENNIUM, points, isDay: options.isDay ?? true, aspects: [], patterns: [],
    houses: { ...MILLENNIUM.houses, system: 'equal', requested: 'equal', asc, mc: options.mc ?? 270, cusps },
  }
}

const withConfig = (patch: (c: DominanceConfig) => void): DominanceConfig => {
  const config = structuredClone(DEFAULT_CONFIG)
  patch(config)
  return config
}
const of = <T extends { planet: string; rule: string }>(list: T[], planet: string, rule: string) => list.filter((c) => c.planet === planet && c.rule === rule)

describe('angularity', () => {
  it('gives the full proximity points on an angle and none at the orb', () => {
    const chart = fakeChart({ sun: 0, moon: 255 }, { asc: 0, mc: 270 })
    const list = angularityContributions(chart, DEFAULT_CONFIG)
    expect(of(list, 'sun', 'angleProximity')[0]).toMatchObject({ points: 10, evidence: { angle: 'asc', offset: 0, factor: 1 } })
    expect(of(list, 'moon', 'angleProximity')).toEqual([])
  })

  it('decays linearly and keeps the side of the angle', () => {
    const list = angularityContributions(fakeChart({ sun: 357 }, { asc: 0 }), DEFAULT_CONFIG)
    expect(of(list, 'sun', 'angleProximity')[0].points).toBeCloseTo(8, 10)
    expect(of(list, 'sun', 'angleProximity')[0].evidence.offset).toBeCloseTo(-3, 10)
  })

  it('weights the angles', () => {
    const config = withConfig((c) => { c.angularity.angleWeights.dsc = 0.5 })
    expect(of(angularityContributions(fakeChart({ sun: 180 }, { asc: 0 }), config), 'sun', 'angleProximity')[0].points).toBe(5)
  })

  it('adds the bonus of angular and succedent houses', () => {
    const list = angularityContributions(fakeChart({ sun: 95, moon: 125, mercury: 155 }, { asc: 0 }), DEFAULT_CONFIG)
    expect(of(list, 'sun', 'houseAngular')[0]).toMatchObject({ points: 5, evidence: { house: 4 } })
    expect(of(list, 'moon', 'houseSuccedent')[0].points).toBe(2)
    expect(of(list, 'mercury', 'houseCadent')).toEqual([])
  })

  it('measures Venus 0°51\' after the Ascendant in the Sydney chart', () => {
    const venus = of(angularityContributions(SYDNEY, DEFAULT_CONFIG), 'venus', 'angleProximity')[0]
    expect(venus.evidence.angle).toBe('asc')
    expect(venus.evidence.offset).toBeCloseTo(0.855, 3)
    expect(venus.evidence.factor).toBeCloseTo(1 - venus.evidence.offset! / DEFAULT_CONFIG.angularity.maxOrb, 10)
  })
})

describe('aspects', () => {
  it('finds the Venus-Neptune sextile of 5°13′ in the Sydney chart, with the profile orbs', () => {
    const sextile = profileAspects(SYDNEY, DEFAULT_CONFIG).find((a) => a.a === 'venus' && a.b === 'neptune')!
    expect(sextile.type).toBe('sextile')
    expect(sextile.orb * 60).toBeCloseTo(313, 0)
    const venus = of(aspectContributions(SYDNEY, DEFAULT_CONFIG), 'venus', 'aspect').find((c) => c.evidence.partner === 'neptune')!
    expect(venus.points).toBeCloseTo(1 - sextile.orb / 10, 10)
  })

  it('counts each pair once, with the aspect closest to exactness', () => {
    const config = withConfig((c) => { c.aspects.types = { sextile: { orb: 10, weight: 1 }, square: { orb: 30, weight: 2 } } })
    const aspects = profileAspects(fakeChart({ sun: 0, moon: 68 }), config).filter((a) => a.a === 'sun' && a.b === 'moon')
    expect(aspects).toEqual([expect.objectContaining({ type: 'sextile' })])
  })

  it('gives all the points within the orb with a step decay', () => {
    const config = withConfig((c) => { c.aspects.decay = 'step' })
    const list = aspectContributions(fakeChart({ sun: 0, moon: 129 }), config)
    expect(of(list, 'sun', 'aspect').find((c) => c.evidence.partner === 'moon')?.points).toBe(1)
  })

  it('counts aspects to the angles only when asked, and only for the planet', () => {
    const chart = fakeChart({ sun: 120 }, { asc: 0 })
    expect(of(aspectContributions(chart, DEFAULT_CONFIG), 'sun', 'aspect').some((c) => c.evidence.partner === 'asc')).toBe(false)
    const config = withConfig((c) => { c.aspects.includeAngles = true })
    expect(of(aspectContributions(chart, config), 'sun', 'aspect').some((c) => c.evidence.partner === 'asc')).toBe(true)
  })

  it('rewards the members and the apex of a figure', () => {
    const config = withConfig((c) => { c.aspects.patternMember = 1; c.aspects.patternApex = 3 })
    const tSquare = aspectContributions(fakeChart({ sun: 0, moon: 180, mars: 90, venus: 45, mercury: 30, jupiter: 200, saturn: 250, uranus: 300, neptune: 330, pluto: 150 }), config)
    expect(of(tSquare, 'mars', 'patternApex')[0]).toMatchObject({ points: 3, evidence: { pattern: 'tSquare' } })
    expect(of(tSquare, 'sun', 'patternMember')[0].points).toBe(1)
  })

  it('counts a kite as the grand trine it contains, and no mystic rectangle', () => {
    const config = withConfig((c) => { c.aspects.patternMember = 1; c.aspects.patternApex = 3 })
    const figures = (lon: Record<string, number>) => aspectContributions(fakeChart(lon as Parameters<typeof fakeChart>[0]), config).filter((c) => c.rule.startsWith('pattern'))
    const kite = figures({ sun: 0, moon: 120, mars: 240, venus: 180, mercury: 20, jupiter: 45, saturn: 75, uranus: 100, neptune: 145, pluto: 205 })
    expect(kite.filter((c) => c.evidence.pattern === 'grandTrine').map((c) => c.planet)).toEqual(expect.arrayContaining(['sun', 'moon', 'mars']))
    expect(new Set(kite.map((c) => c.evidence.pattern))).not.toContain('kite')
    const rectangle = figures({ sun: 0, moon: 60, mars: 180, venus: 240, mercury: 20, jupiter: 38, saturn: 78, uranus: 100, neptune: 145, pluto: 205 })
    expect(new Set(rectangle.map((c) => c.evidence.pattern))).not.toContain('mysticRectangle')
  })
})

describe('dispositors', () => {
  it('finds three planets in their own sign in the Sydney chart with traditional rulers', () => {
    const d = dispositorsOf(SYDNEY, 'traditional')
    expect(d.cycles).toEqual([['venus'], ['mars'], ['saturn']])
    expect(d.final).toBeNull()
    expect(d.depth).toMatchObject({ venus: 0, mars: 0, saturn: 0, sun: 1, moon: 1, neptune: 2, pluto: 2 })
  })

  it('turns them into a loop of three and a mutual reception with modern rulers', () => {
    const d = dispositorsOf(SYDNEY, 'modern')
    expect(d.of).toMatchObject({ mars: 'pluto', saturn: 'uranus', uranus: 'saturn' })
    expect(d.cycles).toEqual([['mercury', 'mars', 'pluto'], ['venus'], ['saturn', 'uranus']])
    expect(mutualReceptions(d)).toEqual([['saturn', 'uranus']])
  })

  it('keeps every chain consistent with the ruler of each sign', () => {
    for (const chart of [SYDNEY, MILLENNIUM]) {
      for (const system of ['traditional', 'modern'] as const) {
        const d = dispositorsOf(chart, system)
        for (const id of PLANET_IDS) {
          if (d.depth[id] === 0) expect(d.cycles.flat()).toContain(id)
          else expect(d.depth[d.of[id]]).toBe(d.depth[id] - 1)
        }
      }
    }
  })

  it('finds a final dispositor when every chain ends at one planet in its own sign', () => {
    const lons = Object.fromEntries(PLANET_IDS.map((id, i) => [id, 120 + i])) as Record<PlanetId, number>
    const d = dispositorsOf(fakeChart(lons), 'traditional')
    expect(d.final).toBe('sun')
    expect(d.cycles).toEqual([['sun']])
  })

  it('finds mutual receptions and scores them', () => {
    const chart = fakeChart({ venus: 10, mars: 40 })
    const d = dispositorsOf(chart, 'traditional')
    expect(mutualReceptions(d)).toContainEqual(['venus', 'mars'])
    const config = withConfig((c) => { c.rulerships.mutualReception = 3 })
    expect(of(rulershipContributions(chart, config, d), 'mars', 'mutualReception')[0]).toMatchObject({ points: 3, evidence: { partner: 'venus' } })
  })
})

describe('rulerships', () => {
  it('names the rulers of the angles and luminaries of the Sydney chart', () => {
    const list = rulershipContributions(SYDNEY, DEFAULT_CONFIG, dispositorsOf(SYDNEY, 'traditional'))
    expect(of(list, 'venus', 'ascendantRuler')[0]).toMatchObject({ points: 10, evidence: { sign: 1 } })
    expect(of(list, 'saturn', 'midheavenRuler')[0]).toMatchObject({ points: 8, evidence: { sign: 10 } })
    expect(of(list, 'mars', 'sunRuler')).toHaveLength(1)
    expect(of(list, 'venus', 'moonRuler')).toHaveLength(1)
    expect(of(list, 'venus', 'planetDispositor').map((c) => c.evidence.partner)).toEqual(['jupiter'])
  })
})

describe('dignities', () => {
  it('gives Mars in Scorpio and Saturn in Aquarius their domicile with traditional rulers only', () => {
    const traditional = dignityContributions(SYDNEY, DEFAULT_CONFIG)
    expect(of(traditional, 'mars', 'domicile')[0].points).toBe(10)
    expect(of(traditional, 'saturn', 'domicile')[0].points).toBe(10)
    const modern = dignityContributions(SYDNEY, withConfig((c) => { c.rulershipSystem = 'modern' }))
    expect(of(modern, 'mars', 'domicile')).toEqual([])
    expect(of(modern, 'saturn', 'domicile')).toEqual([])
  })

  it('classifies the speed', () => {
    expect(motionOf(0.01, 0.5, 0.1)).toBe('stationary')
    expect(motionOf(-0.01, 0.5, 0.1)).toBe('stationary')
    expect(motionOf(-0.2, 0.5, 0.1)).toBe('retrograde')
    expect(motionOf(0.6, 0.5, 0.1)).toBe('fast')
    expect(motionOf(0.3, 0.5, 0.1)).toBe('slow')
  })

  it('classifies the distance to the Sun', () => {
    const rules = DEFAULT_CONFIG.dignities
    expect([0.2, 5, 12, 20].map((d) => solarPhase(d, rules))).toEqual(['cazimi', 'combust', 'underBeams', null])
  })

  it('scores the accidental dignities of the traditional profile, never the Sun against itself', () => {
    const chart = fakeChart({ sun: 100, mercury: 104, venus: 110, mars: 200 }, { speeds: { mars: -0.3 } })
    const list = dignityContributions(chart, presetById('traditional')!)
    expect(of(list, 'mercury', 'combust')[0]).toMatchObject({ points: -5, evidence: { distance: 4 } })
    expect(of(list, 'venus', 'underBeams')[0].points).toBe(-4)
    expect(of(list, 'mars', 'retrograde')[0].points).toBe(-5)
    expect(list.filter((c) => c.planet === 'sun' && ['combust', 'cazimi', 'underBeams'].includes(c.rule))).toEqual([])
  })
})

describe('computeDominance', () => {
  const result = computeDominance(SYDNEY, DEFAULT_CONFIG)

  it('ranks Venus, then Saturn, first in the Sydney chart with the working hypothesis', () => {
    expect(result.planets.slice(0, 2).map((p) => p.id)).toEqual(['venus', 'saturn'])
  })

  it('keeps scores within 0 to 100, as the sum of the weighted families', () => {
    for (const p of result.planets) {
      expect(p.total).toBeGreaterThanOrEqual(0)
      expect(p.total).toBeLessThanOrEqual(100)
      expect(FAMILIES.reduce((sum, f) => sum + p.families[f].weighted, 0)).toBeCloseTo(p.total, 10)
    }
  })

  it('ranks from 1 to 10 by decreasing score', () => {
    expect(result.planets.map((p) => p.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    for (let i = 1; i < 10; i++) expect(result.planets[i].total).toBeLessThanOrEqual(result.planets[i - 1].total)
  })

  it('is deterministic', () => {
    expect(JSON.stringify(computeDominance(SYDNEY, DEFAULT_CONFIG))).toBe(JSON.stringify(result))
  })

  it('depends on the proportions of the weights, not their sum', () => {
    const doubled = withConfig((c) => { for (const f of FAMILIES) c.weights[f] *= 2 })
    computeDominance(SYDNEY, doubled).planets.forEach((p, i) => expect(p.total).toBeCloseTo(result.planets[i].total, 10))
  })

  it('does not move the most angular planet down when angularity weighs more', () => {
    const top = [...result.planets].sort((a, b) => b.families.angularity.raw - a.families.angularity.raw)[0].id
    const heavier = withConfig((c) => { c.weights.angularity = 80 })
    expect(ranksOf(computeDominance(SYDNEY, heavier))[top]).toBeLessThanOrEqual(ranksOf(result)[top])
  })

  it('breaks ties in the planet order and warns when every weight is zero', () => {
    const none = computeDominance(SYDNEY, withConfig((c) => { for (const f of FAMILIES) c.weights[f] = 0 }))
    expect(none.planets.map((p) => p.id)).toEqual([...PLANET_IDS])
    expect(none.planets.every((p) => p.total === 0)).toBe(true)
    expect(none.warnings).toContainEqual({ code: 'noWeight' })
  })

  it('maps negative dignity points between the floor and the cap', () => {
    const traditional = computeDominance(SYDNEY, presetById('traditional')!)
    for (const p of traditional.planets) {
      expect(p.families.dignities.normalized).toBeCloseTo(Math.min(1, Math.max(0, (p.families.dignities.raw + 15) / 30)), 10)
    }
  })

  it('warns about the birth time, the polar fallback and the planets on a cusp', () => {
    expect(result.warnings).toEqual([{ code: 'nearCusp', planets: ['venus'] }])
    expect(computeDominance(SYDNEY, DEFAULT_CONFIG, { timeUnknown: true }).warnings[0]).toEqual({ code: 'timeUnknown' })
    const polar = { ...SYDNEY, houses: { ...SYDNEY.houses, system: 'porphyry' as const } }
    expect(computeDominance(polar, DEFAULT_CONFIG).warnings).toContainEqual({ code: 'polarHouses' })
  })

  it('warns about modern rulers with traditional dignities, never for a shipped profile', () => {
    const mixed = { ...presetById('traditional')!, rulershipSystem: 'modern' as const }
    expect(computeDominance(SYDNEY, mixed).warnings).toContainEqual({ code: 'mixedDoctrines' })
    for (const preset of PRESETS) expect(computeDominance(SYDNEY, preset).warnings).not.toContainEqual({ code: 'mixedDoctrines' })
  })

  it('names the profile and its fingerprint', () => {
    expect(result.methodology).toMatchObject({ id: 'custom-dominance', version: '1.0.0', fingerprint: expect.stringMatching(/^[0-9a-f]{8}$/) })
  })
})

describe('dispositorLayout', () => {
  const dispositors = dispositorsOf(SYDNEY, 'modern')
  const layout = dispositorLayout(dispositors)
  const node = (id: string) => layout.nodes.find((n) => n.id === id)!

  it('puts the loops on the top row and each planet one row below its dispositor', () => {
    expect(layout.nodes.filter((n) => n.depth === 0).map((n) => n.id)).toEqual(['mercury', 'mars', 'pluto', 'venus', 'saturn', 'uranus'])
    for (const n of layout.nodes) {
      const target = node(dispositors.of[n.id])
      if (n.depth > 0) expect(target.y).toBe(n.y - 100)
    }
    expect(layout.nodes).toHaveLength(10)
    expect(layout.height).toBe(70 + 2 * 100 + 40)
  })

  it('keeps the nodes inside the drawing and apart on a row', () => {
    for (const n of layout.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(layout.radius)
      expect(n.x).toBeLessThanOrEqual(layout.width - layout.radius)
    }
    for (const depth of [0, 1, 2]) {
      const xs = layout.nodes.filter((n) => n.depth === depth).map((n) => n.x).sort((a, b) => a - b)
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(2 * layout.radius)
    }
  })

  it('draws one arrow per planet, a loop on itself for a planet in its own sign', () => {
    expect(layout.edges).toHaveLength(10)
    expect(layout.edges.find((e) => e.from === 'venus')?.kind).toBe('self')
    expect(layout.edges.filter((e) => e.kind === 'loop').map((e) => e.from)).toEqual(['mercury', 'mars', 'saturn', 'uranus', 'pluto'])
    expect(layout.edges.find((e) => e.from === 'moon')?.kind).toBe('chain')
    for (const e of layout.edges) expect(e.path).not.toMatch(/NaN/)
  })

  it('bends the two arrows of a mutual reception to opposite sides', () => {
    const controlY = (from: string) => Number(/Q[\d.]+,([\d.]+)/.exec(layout.edges.find((e) => e.from === from)!.path)![1])
    expect(controlY('saturn')).toBeLessThan(node('saturn').y)
    expect(controlY('uranus')).toBeGreaterThan(node('uranus').y)
  })

  it('orders a row by the position of the dispositors, to avoid crossings', () => {
    const second = layout.nodes.filter((n) => n.depth === 1).sort((a, b) => a.x - b.x).map((n) => n.id)
    expect(second).toEqual(['sun', 'moon', 'jupiter'])
  })
})

describe('compareResults', () => {
  it('pairs the ranks of each planet under two profiles', () => {
    const a = computeDominance(SYDNEY, DEFAULT_CONFIG)
    const b = computeDominance(SYDNEY, presetById('traditional')!)
    const rows = compareResults(a, b)
    expect(rows.map((r) => r.id)).toEqual(a.planets.map((p) => p.id))
    expect(rows.find((r) => r.id === 'jupiter')).toMatchObject({ rank: 4, otherRank: 9, shift: -5 })
    expect(rows.reduce((sum, r) => sum + r.shift, 0)).toBe(0)
  })
})

describe('reference results', () => {
  const charts = { 1905: SYDNEY, 2000: MILLENNIUM }
  for (const [name, chart] of Object.entries(charts)) {
    for (const preset of PRESETS) {
      it(`match fixtures/dominance-${name}-${preset.id}.json`, async () => {
        const { config: _config, ...result } = computeDominance(chart, preset)
        await expect(`${JSON.stringify(roundNumbers(result, 4), null, 2)}\n`).toMatchFileSnapshot(`./fixtures/dominance-${name}-${preset.id}.json`)
      })
    }
  }
})
