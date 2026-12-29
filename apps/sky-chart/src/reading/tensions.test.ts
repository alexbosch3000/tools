// Tests of the tensions: the example gives those of the fact sheet of the reading skill, then each rule on a chart made for it.
import { describe, expect, it } from 'vitest'
import { PRESETS } from '../dominance/config'
import { computeDominance, ranksOf } from '../dominance/engine'
import { quietChart, read, SAMPLE, simulatedCharts } from './fixtures/charts'
import { isTense, type Tension } from './tensions'

const name = ({ a, b, type }: { a: string; b: string; type: string }) => `${a} ${type} ${b}`
const line = ({ aspect, score }: Tension) => `${name(aspect)} ${aspect.orb.toFixed(2)} score ${score}`

describe('readTensions', () => {
  const { ranked, secondary, structural } = read(SAMPLE).tensions
  const find = (tensions: Tension[], label: string) => tensions.find((t) => name(t.aspect) === label)!

  it('ranks the tensions of the example as the reading skill does', () => {
    expect(ranked.map(line)).toEqual([
      'moon opposition saturn 2.43 score 5', 'moon square uranus 1.98 score 4', 'saturn quincunx pluto 1.06 score 3',
      'saturn square uranus 4.41 score 3', 'venus square mars 3.58 score 1',
    ])
    expect(secondary.map(name)).toEqual(['neptune opposition node', 'saturn quincunx chiron', 'jupiter square fortune'])
    expect(structural).toEqual([
      { kind: 'horizon', counts: [8, 2], fewer: ['jupiter', 'saturn'] },
      { kind: 'meridian', counts: [7, 3], fewer: ['moon', 'venus', 'pluto'] },
    ])
  })

  it('gives the roles of the two poles and the figure that holds them', () => {
    const tension = find(ranked, 'moon opposition saturn')
    expect(tension.roles).toEqual([['luminary'], ['dominant']])
    expect(tension.figures.map((f) => f.type)).toEqual(['tSquare'])
    expect(find(ranked, 'saturn quincunx pluto').figures).toEqual([])
  })

  it('calls dominant a planet that more than half of the shipped profiles rank first or second', () => {
    for (const chart of simulatedCharts(40)) {
      const ranks = PRESETS.map((profile) => ranksOf(computeDominance(chart, profile)))
      for (const { aspect, roles } of read(chart).tensions.ranked) {
        for (const [i, id] of [aspect.a, aspect.b].entries()) {
          const times = ranks.filter((r) => r[id as keyof typeof r] <= 2).length
          expect(roles[i].includes('dominant'), id).toBe(times * 2 > PRESETS.length)
        }
      }
    }
  })

  it('tells a mediator, linked to both poles, from the support of one pole', () => {
    const mediated = find(ranked, 'moon opposition saturn')
    expect(mediated.mediators.map((m) => [m.body, ...m.aspects.map(name)])).toEqual([['sun', 'sun sextile moon', 'sun trine saturn']])
    expect(mediated.supports).toEqual([])
    const supported = find(ranked, 'venus square mars')
    expect(supported.mediators).toEqual([])
    expect(supported.supports.map(name)).toEqual(['venus sextile neptune', 'venus trine node', 'mars sextile mc', 'mars sextile jupiter'])
  })

  it('takes one point off a quincunx and one off an aspect out of sign', () => {
    const score = (longitudes: Parameters<typeof quietChart>[0]) => read(quietChart(longitudes)).tensions.ranked.map((t) => t.score)
    const roles = (longitudes: Parameters<typeof quietChart>[0]) => read(quietChart(longitudes)).tensions.ranked[0].roles.flat().length
    const square = { mercury: 10, neptune: 100 }
    const quincunx = { mercury: 10, neptune: 160 }
    const outOfSign = { mercury: 29.8, neptune: 120.1 }
    expect(score(square)).toEqual([4 + roles(square)])
    expect(score(quincunx)).toEqual([3 + roles(quincunx)])
    expect(score(outOfSign)).toEqual([3 + roles(outOfSign)])
  })

  it('leaves out the aspects between Uranus, Neptune and Pluto', () => {
    expect(read(quietChart({ uranus: 10, pluto: 100 })).facts.aspects).toHaveLength(1)
    expect(read(quietChart({ uranus: 10, pluto: 100 })).tensions.ranked).toEqual([])
    expect(read(quietChart({ saturn: 10, pluto: 100 })).tensions.ranked).toHaveLength(1)
  })

  it('opposes the modes of the angles and of the luminaries, and the elements of the Ascendant and of the Sun', () => {
    const structure = (longitudes: Parameters<typeof quietChart>[0]) => read(quietChart(longitudes)).tensions.structural
    expect(structure({ asc: 5, mc: 277, sun: 39, moon: 131 })).toContainEqual({ kind: 'modes', angles: 'cardinal', luminaries: 'fixed' })
    expect(structure({ asc: 5, mc: 277, sun: 39, moon: 161 }).map((t) => t.kind)).not.toContain('modes')
    expect(structure({ asc: 5, sun: 39 })).toContainEqual({ kind: 'elements', ascendant: 'fire', sun: 'earth' })
    expect(structure({ asc: 5, sun: 69 }).map((t) => t.kind)).not.toContain('elements')
  })

  it('opposes a planet close to an angle and the cadent house where it stands', () => {
    const structure = (sun: number) => read(quietChart({ asc: 100, sun })).tensions.structural.filter((t) => t.kind === 'placement' && t.near.body === 'sun')
    expect(structure(96)).toMatchObject([{ house: 12, near: { angle: 'asc' } }])
    expect(structure(104)).toEqual([])
  })

  it('says nothing of the hemispheres, the angles or the chart ruler without a birth time', () => {
    for (const chart of simulatedCharts(40)) {
      const unknown = read(chart, true).tensions
      expect(unknown.structural).toEqual([])
      const roles = unknown.ranked.flatMap((t) => t.roles.flat())
      expect(roles.filter((role) => role !== 'luminary')).toEqual([])
    }
  })

  it('ranks every tense aspect once, the heaviest first', () => {
    for (const chart of simulatedCharts(40)) {
      const { facts, tensions } = read(chart)
      const scores = tensions.ranked.map((t) => t.score)
      expect(scores).toEqual([...scores].sort((a, b) => b - a))
      expect(scores.every((score) => score >= 0)).toBe(true)
      const generational = facts.aspects.filter((x) => isTense(x) && [x.a, x.b].every((id) => ['uranus', 'neptune', 'pluto'].includes(id)))
      expect(tensions.ranked.length + tensions.secondary.length + generational.length).toBe(facts.aspects.filter(isTense).length)
    }
  })
})
