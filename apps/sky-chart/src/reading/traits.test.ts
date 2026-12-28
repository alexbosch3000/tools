// Tests of the personality traits and of their links: what the example gives, which figures count, and the limits on simulated charts.
import { describe, expect, it } from 'vitest'
import { quietChart, read, SAMPLE, simulatedCharts } from './fixtures/charts'
import { factorAspects, traitFactors, type Support, type Trait } from './traits'

const name = ({ a, b, type }: { a: string; b: string; type: string }) => `${a} ${type} ${b}`
const describeSupport = (s: Support) => {
  switch (s.kind) {
    case 'aspect': return `${name(s.aspect)} in ${s.area}`
    case 'figure': return `${s.figure.type} by ${name(s.aspect)} in ${s.area}`
    case 'angle': return `near ${s.near.angle}`
    case 'stellium': return `stellium of ${s.stellium.members.length}`
  }
}
const describeTrait = (t: Trait) => [t.quality, ...t.supports.map(describeSupport)]

describe('readTraits', () => {
  const reading = read(SAMPLE)

  it('gives the traits of the example, best supported first', () => {
    expect(reading.traits.map(describeTrait)).toEqual([
      ['saturn', 'sun trine saturn in sun', 'moon opposition saturn in moon'],
      ['mars', 'mars sextile mc in mc'],
      ['jupiter', 'mars sextile jupiter in mars', 'jupiter trine mc in mc'],
      ['neptune', 'venus sextile neptune in venus'],
      ['moon', 'sun sextile moon in sun'],
      ['uranus', 'tSquare by moon square uranus in moon'],
    ])
  })

  it('links two traits by the aspect that joins them, tightest first', () => {
    expect(reading.links.map((l) => [l.kind, ...l.traits.map((t) => t.quality), ...l.aspects.map(name), l.figure?.type ?? null])).toEqual([
      ['contradiction', 'moon', 'uranus', 'moon square uranus', 'tSquare'],
      ['contradiction', 'saturn', 'moon', 'moon opposition saturn', 'tSquare'],
      ['reinforcement', 'mars', 'jupiter', 'mars sextile jupiter', null],
      ['contradiction', 'mars', 'neptune', 'venus square mars', null],
      ['contradiction', 'saturn', 'uranus', 'saturn square uranus', 'tSquare'],
    ])
  })

  it('lists the aspects between factors that the reading skill proposes for the example', () => {
    expect(traitFactors(reading.facts)).toEqual(['sun', 'moon', 'mercury', 'venus', 'mars', 'asc', 'jupiter'])
    expect(factorAspects(reading.facts).map((x) => `${name(x)} ${x.orb.toFixed(2)}`)).toEqual([
      'sun sextile moon 2.50', 'mars sextile jupiter 2.68', 'venus square mars 3.58', 'mercury sextile mars 3.89', 'mercury trine jupiter 6.57',
      'sun conjunction mercury 8.50',
    ])
  })

  it('takes a trait from a figure only when it holds a personal factor', () => {
    const qualities = (longitudes: Parameters<typeof quietChart>[0]) => {
      const { facts, traits } = read(quietChart(longitudes), true)
      expect(facts.figures).toHaveLength(1)
      return traits.filter((t) => t.supports.some((s) => s.kind === 'figure')).map((t) => t.quality)
    }
    expect(qualities({ jupiter: 15, uranus: 135, pluto: 255 })).toEqual([])
    expect(qualities({ sun: 15, uranus: 135, pluto: 255 })).toHaveLength(1)
  })

  it('reads a figure by its apex', () => {
    const { traits } = read(quietChart({ sun: 10, jupiter: 190, uranus: 100 }), true)
    expect(traits.map(describeTrait)).toEqual([
      ['uranus', 'tSquare by sun square uranus in sun'],
      ['jupiter', 'sun opposition jupiter in sun'],
    ])
  })

  it('names a trait after the sign of a stellium, and none after a house', () => {
    const { facts, traits } = read(quietChart({ asc: 20, sun: 60.5, mercury: 66, venus: 71 }))
    expect(facts.stelliums).toContainEqual(expect.objectContaining({ by: 'sign', index: 2 }))
    expect(traits.map((t) => t.quality)).toContain('sign2')
    const byHouse = read(quietChart({ asc: 20, sun: 52, mercury: 64, venus: 71 }))
    expect(byHouse.facts.stelliums.map((s) => s.by)).toEqual(['house'])
    expect(byHouse.traits.filter((t) => t.quality.startsWith('sign'))).toEqual([])
  })

  it('joins two traits that mark the same factor: the same nature reinforces, two natures contradict', () => {
    const link = (saturn: number, uranus: number) => {
      const { links } = read(quietChart({ sun: 10, saturn, uranus }), true)
      return links.map((l) => [l.kind, l.aspects.length])
    }
    expect(link(130.4, 69.8)).toEqual([['reinforcement', 2]])
    expect(link(130.4, 99.8)).toEqual([['contradiction', 2]])
  })

  it('keeps to six traits and five links, one trait for each quality, each aspect in one link', () => {
    for (const chart of [SAMPLE, ...simulatedCharts(150)]) {
      for (const timeUnknown of [false, true]) {
        const { traits, links } = read(chart, timeUnknown)
        expect(traits.length).toBeLessThanOrEqual(6)
        expect(links.length).toBeLessThanOrEqual(5)
        expect(new Set(traits.map((t) => t.quality)).size).toBe(traits.length)
        expect(traits.every((t) => t.supports.length > 0)).toBe(true)
        const used = links.flatMap((l) => l.aspects)
        expect(new Set(used).size).toBe(used.length)
        for (const link of links) expect(link.traits.every((t) => traits.includes(t))).toBe(true)
      }
    }
  })

  it('rests on no angle, chart ruler or house without a birth time', () => {
    for (const chart of [SAMPLE, ...simulatedCharts(60)]) {
      const { facts, traits, links } = read(chart, true)
      const supports = traits.flatMap((t) => t.supports)
      expect(supports.filter((s) => s.kind === 'angle')).toEqual([])
      expect(supports.filter((s) => 'area' in s && ['asc', 'mc', 'dsc', 'ic', 'chartRuler'].includes(s.area))).toEqual([])
      expect(supports.filter((s) => s.kind === 'stellium' && s.stellium.by === 'house')).toEqual([])
      expect(links.flatMap((l) => l.aspects).filter((x) => !facts.aspects.includes(x))).toEqual([])
    }
  })
})
