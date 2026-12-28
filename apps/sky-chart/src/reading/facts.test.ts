// Tests of the facts of a reading: aspects whatever the settings, figures with the angles, ranks, roles, and nothing from the hour when it is unknown.
import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../astro/chart'
import { PLANET_IDS } from '../astro/zodiac'
import { DEPENDENT_SPREAD, isPlanet, NEAR_ANGLE, ROBUST_SPREAD, type Role } from './facts'
import { chartAt, quietChart, read, SAMPLE, simulatedCharts } from './fixtures/charts'

const describeAspect = ({ a, b, type, outOfSign }: { a: string; b: string; type: string; outOfSign: boolean }) => `${a} ${type} ${b}${outOfSign ? ' out of sign' : ''}`
const kinds = (roles: Role[]) => roles.map((r) => r.kind)

describe('readFacts', () => {
  const { facts } = read(SAMPLE)

  it('reads the five major aspects and the quincunx, whatever the settings tick', () => {
    expect(facts.aspects.map(describeAspect)).toContain('saturn quincunx pluto')
    for (const aspects of [[], ['quintile', 'semisquare']] as const) {
      const chart = { ...SAMPLE, settings: { ...DEFAULT_SETTINGS, aspects } }
      expect(read(chart).facts.aspects).toEqual(facts.aspects)
    }
  })

  it('marks an aspect whose signs are not at the distance that it implies', () => {
    expect(facts.aspects.map(describeAspect)).toContain('venus square mars out of sign')
    expect(facts.aspects.map(describeAspect)).toContain('moon opposition saturn')
    const across = read(quietChart({ sun: 29.8, moon: 120.1 })).facts.aspects
    expect(across.map(describeAspect)).toEqual(['sun square moon out of sign'])
    const wrapped = read(quietChart({ sun: 345, moon: 15 + 30 })).facts.aspects
    expect(wrapped.map(describeAspect)).toEqual(['sun sextile moon'])
  })

  it('finds a figure that holds an angle, with its widest orb', () => {
    const { figures } = read(quietChart({ sun: 10, saturn: 190.4, asc: 100 })).facts
    expect(figures).toMatchObject([{ type: 'tSquare', points: ['asc', 'sun', 'saturn'] }])
    expect(figures[0].maxOrb).toBeCloseTo(0.4)
    expect(figures[0].aspects).toHaveLength(3)
  })

  it('leaves Chiron and the calculated points out of the figures', () => {
    expect(read(quietChart({ sun: 10, chiron: 190, saturn: 100 })).facts.figures).toEqual([])
  })

  it('counts the distance to an angle from the angle, in the order of the zodiac', () => {
    const planets = facts.nearAngles.filter((x) => isPlanet(x.body))
    expect(planets).toMatchObject([{ body: 'mercury', angle: 'mc' }])
    expect(planets[0].offset).toBeCloseTo(3.88, 2)
    const near = (sun: number) => read(quietChart({ asc: 100, sun })).facts.nearAngles.find((x) => x.body === 'sun')
    expect(near(100 - NEAR_ANGLE)?.offset).toBeCloseTo(-NEAR_ANGLE)
    expect(near(100 - NEAR_ANGLE - 0.1)).toBeUndefined()
  })

  it('tells a robust rank from one that depends on the profile', () => {
    expect(facts.ranking.map((s) => s.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    const spread = Object.fromEntries(facts.ranking.map((s) => [s.id, s.spread]))
    expect(spread.saturn).toBeLessThanOrEqual(ROBUST_SPREAD)
    expect(spread.uranus).toBeGreaterThanOrEqual(DEPENDENT_SPREAD)
  })

  it('gives each planet its roles in the chart', () => {
    expect(kinds(facts.roles.jupiter)).toEqual(['chartRuler'])
    expect(facts.roles.saturn).toMatchObject([{ kind: 'dispositor', of: 'sun' }, { kind: 'exactAspect' }])
    expect(facts.roles.sun).toMatchObject([{ kind: 'sectLight' }, { kind: 'exactAspect' }])
    expect(facts.roles.mars).toMatchObject([{ kind: 'dispositor', of: 'moon' }, { kind: 'exactAspect' }])
    expect(kinds(facts.roles.mercury)).toEqual(['nearAngle'])
    expect(kinds(facts.roles.uranus)).toEqual(['apex'])
    expect(kinds(read(chartAt('2000-01-01T23:00:00Z')).facts.roles.moon)).toContain('sectLight')
  })

  it('takes nothing from the angles, the houses or the Part of Fortune without a birth time', () => {
    for (const chart of [SAMPLE, ...simulatedCharts(40)]) {
      const unknown = read(chart, true).facts
      const points = [...unknown.aspects.flatMap((x) => [x.a, x.b]), ...unknown.figures.flatMap((f) => f.points)]
      expect(points.filter((id) => ['asc', 'mc', 'fortune'].includes(id))).toEqual([])
      expect(unknown).toMatchObject({ timeKnown: false, chartRuler: null, ranking: [], nearAngles: [] })
      expect(unknown.stelliums.filter((s) => s.by === 'house')).toEqual([])
      const roles = PLANET_IDS.flatMap((id) => kinds(unknown.roles[id]))
      expect(roles.filter((kind) => ['chartRuler', 'sectLight', 'nearAngle'].includes(kind))).toEqual([])
    }
  })
})
