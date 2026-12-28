// Tests of the life themes: factors of the example, aspects kept on each side, and what an unknown birth time leaves out.
import { describe, expect, it } from 'vitest'
import { isSecondary } from './facts'
import { chartAt, quietChart, read, SAMPLE, simulatedCharts } from './fixtures/charts'
import { isHarmonious, isTense } from './tensions'
import type { ThemeId, ThemeReading } from './themes'

const theme = (themes: ThemeReading[], id: ThemeId) => themes.find((t) => t.id === id)!
const name = ({ a, b, type }: { a: string; b: string; type: string }) => `${a} ${type} ${b}`

describe('readThemes', () => {
  const { themes } = read(SAMPLE)

  it('reads the factors of a theme: planets, angles, houses with their rulers and occupants', () => {
    expect(theme(themes, 'vocation').factors).toMatchObject([
      { kind: 'body', place: { id: 'saturn', sign: 1, house: 1 } },
      { kind: 'angle', angle: 'mc', sign: 8 },
      { kind: 'house', house: 10, sign: 8, rulers: [{ id: 'jupiter' }], occupants: ['sun', 'mercury'] },
    ])
    expect(theme(themes, 'identity').factors).toMatchObject([{ place: { id: 'sun' } }, { angle: 'asc' }, { kind: 'chartRuler', place: { id: 'jupiter' } }, { kind: 'balance' }])
  })

  it('gives the traditional ruler of a house, then the modern one when it differs', () => {
    const house = theme(themes, 'innerLife').factors.find((f) => f.kind === 'house')
    expect(house).toMatchObject({ house: 12, rulers: [{ id: 'saturn' }, { id: 'uranus' }] })
  })

  it('adds the Moon to love only in a house of relationships', () => {
    const withMoon = (moon: number) => theme(read(quietChart({ asc: 0, moon })).themes, 'love').factors.some((f) => f.kind === 'body' && f.place.id === 'moon')
    expect([75, 195, 315].map(withMoon)).toEqual([true, true, true])
    expect([15, 105, 285].map(withMoon)).toEqual([false, false, false])
  })

  it('counts the planets of an element', () => {
    expect(theme(themes, 'action').factors).toContainEqual({ kind: 'element', element: 'fire', members: ['venus', 'jupiter', 'pluto'] })
  })

  it('sorts the aspects of the theme into what agrees and what disagrees', () => {
    expect(theme(themes, 'love').agreeing.map(name)).toEqual(['venus sextile neptune'])
    expect(theme(themes, 'love').disagreeing.map(name)).toEqual(['venus square mars'])
    for (const chart of simulatedCharts(40)) {
      for (const { agreeing, disagreeing } of read(chart).themes) {
        expect(agreeing.every((x) => isHarmonious(x) || x.type === 'conjunction')).toBe(true)
        expect(disagreeing.every(isTense)).toBe(true)
        for (const side of [agreeing, disagreeing]) {
          expect(side.length).toBeLessThanOrEqual(4)
          expect(side.every((x) => x.orb < 5 && !isSecondary(x.a) && !isSecondary(x.b))).toBe(true)
        }
      }
    }
  })

  it('keeps every theme without a birth time, and says what each one leaves out', () => {
    for (const chart of [SAMPLE, chartAt('1985-06-15T03:00:00Z')]) {
      const unknown = read(chart, true).themes
      expect(unknown.map((t) => t.id)).toEqual(themes.map((t) => t.id))
      for (const { factors, agreeing, disagreeing, unread } of unknown) {
        expect(factors.length).toBeGreaterThan(0)
        expect(factors.filter((f) => ['angle', 'house', 'occupied', 'chartRuler'].includes(f.kind))).toEqual([])
        expect(factors.flatMap((f) => (f.kind === 'body' ? [f.place] : [])).every((p) => p.house === null && p.id !== 'fortune')).toBe(true)
        expect([...agreeing, ...disagreeing].flatMap((x) => [x.a, x.b]).filter((id) => ['asc', 'mc'].includes(id))).toEqual([])
        expect(unread).toContain('houses')
      }
      expect(theme(unknown, 'identity').unread).toEqual(['asc', 'chartRuler', 'houses'])
      expect(theme(unknown, 'money').unread).toEqual(['fortune', 'houses'])
    }
  })

  it('leaves nothing out when the birth time is known', () => {
    expect(themes.flatMap((t) => t.unread)).toEqual([])
  })
})
