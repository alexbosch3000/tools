// Tests of the profile of tendencies: counts, leans, and what a missing birth time leaves out.
import { describe, expect, it } from 'vitest'
import { quietChart, read, SAMPLE, simulatedCharts } from './fixtures/charts'

const leans = (groups: ReturnType<typeof read>['tendencies']) =>
  Object.fromEntries(groups.map((g) => [g.id, g.tendencies.flatMap((t) => (t.lean ? [`${t.key} ${t.lean}`] : []))]))

describe('readTendencies', () => {
  it('counts the ten planets once in each group, and adds the angles to the members of the elements and modes', () => {
    for (const chart of [SAMPLE, ...simulatedCharts(20)]) {
      const { tendencies } = read(chart)
      expect(tendencies.map((g) => g.id)).toEqual(['elements', 'modes', 'horizon', 'meridian'])
      for (const { id, tendencies: group } of tendencies) {
        expect(group.reduce((sum, t) => sum + t.count, 0), id).toBe(10)
        expect(group.flatMap((t) => t.members), id).toHaveLength(id === 'elements' || id === 'modes' ? 12 : 10)
      }
    }
  })

  it('says where the example leans', () => {
    expect(leans(read(SAMPLE).tendencies)).toEqual({ elements: ['water weak'], modes: ['fixed clear'], horizon: ['above clear'], meridian: ['east clear'] })
  })

  it('takes seven planets on one side for a clear lean, not six', () => {
    const ids = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] as const
    const horizon = (above: number) => {
      const longitudes = Object.fromEntries(ids.map((id, i) => [id, i < above ? 200 + i * 2.5 : 20 + i * 2.5]))
      return leans(read(quietChart({ asc: 0, mc: 270, ...longitudes })).tendencies).horizon
    }
    expect([horizon(7), horizon(6), horizon(3)]).toEqual([['above clear'], [], ['below clear']])
  })

  it('leaves out the angles and the hemispheres without a birth time', () => {
    const { tendencies } = read(SAMPLE, true)
    expect(tendencies.map((g) => g.id)).toEqual(['elements', 'modes'])
    for (const { count, members } of tendencies.flatMap((g): { count: number; members: string[] }[] => g.tendencies)) expect(members).toHaveLength(count)
  })
})
