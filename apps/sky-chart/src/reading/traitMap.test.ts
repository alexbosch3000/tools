// Tests of the map of traits: no two links cross, and no line or number runs over the box of another trait.
import { describe, expect, it } from 'vitest'
import { read, simulatedCharts } from './fixtures/charts'
import { BADGE_RADIUS, BOX, RINGS, traitMapLayout, type Point, type TraitMapLayout } from './traitMap'
import type { Trait, TraitLink } from './traits'

const traitsOf = (n: number): Trait[] => Array.from({ length: n }, (_, i) => ({ quality: `sign${i}`, supports: [] }))
const linkOf = (a: Trait, b: Trait): TraitLink => ({ kind: 'contradiction', traits: [a, b], aspects: [], figure: null })

/** Every choice of `size` items. */
const choices = <T,>(items: T[], size: number): T[][] =>
  (size === 0 ? [[]] : items.flatMap((item, i) => choices(items.slice(i + 1), size - 1).map((rest) => [item, ...rest])))
const pairs = <T,>(items: T[]) => choices(items, 2) as [T, T][]

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y
const turn = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
const cross = (e: TraitMapLayout['edges'][number], f: TraitMapLayout['edges'][number]) =>
  ![e.from, e.to].some((p) => same(p, f.from) || same(p, f.to))
  && turn(e.from, e.to, f.from) !== turn(e.from, e.to, f.to) && turn(f.from, f.to, e.from) !== turn(f.from, f.to, e.to)

/** Distance from a point to a segment. */
function distance(p: Point, a: Point, b: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}
const corners = ({ x, y }: Point): Point[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: x + (i * BOX.width) / 2, y: y + (j * BOX.height) / 2 }))
const boxDistance = (p: Point, box: Point) => Math.hypot(Math.max(0, Math.abs(p.x - box.x) - BOX.width / 2), Math.max(0, Math.abs(p.y - box.y) - BOX.height / 2))

describe('traitMapLayout', () => {
  it('never crosses two links, whatever the links between the traits', () => {
    for (let n = 2; n <= 6; n++) {
      const traits = traitsOf(n)
      const all = pairs(traits)
      for (const chosen of choices(all, Math.min(5, all.length))) {
        const { edges } = traitMapLayout(traits, chosen.map(([a, b]) => linkOf(a, b)))
        if (pairs(edges).some(([e, f]) => cross(e, f))) expect.fail(chosen.map((pair) => pair.map((t) => t.quality).join('-')).join(' '))
      }
    }
  })

  it('keeps every possible line and number clear of the other boxes', () => {
    for (const ring of Object.values(RINGS)) {
      for (const [a, b] of pairs([...ring])) {
        const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        for (const box of ring) expect(boxDistance(middle, box)).toBeGreaterThan(BADGE_RADIUS + 1)
        for (const box of ring.filter((p) => p !== a && p !== b)) {
          const [first, ...others] = corners(box).map((corner) => turn(a, b, corner))
          expect(others.every((side) => side === first)).toBe(true)
          for (const corner of corners(box)) expect(distance(corner, a, b)).toBeGreaterThan(2)
        }
      }
    }
  })

  it('places every trait and link of a chart in the drawing, the best supported trait first', () => {
    for (const { traits, links } of simulatedCharts(60).map((chart) => read(chart)).filter((r) => r.traits.length > 1)) {
      const { width, height, nodes, edges } = traitMapLayout(traits, links)
      expect(nodes[0].trait).toBe(traits[0])
      expect(new Set(nodes.map((n) => n.trait))).toEqual(new Set(traits))
      expect(edges.map((e) => e.link)).toEqual(links)
      for (const { x, y } of nodes.flatMap(corners)) {
        expect(x).toBeGreaterThan(0)
        expect(x).toBeLessThan(width)
        expect(y).toBeGreaterThan(0)
        expect(y).toBeLessThan(height)
      }
      for (const [e, f] of pairs(edges)) {
        expect(cross(e, f)).toBe(false)
        expect(distance(e.middle, f.from, f.to)).toBeGreaterThan(BADGE_RADIUS + 1)
      }
    }
  })
})
