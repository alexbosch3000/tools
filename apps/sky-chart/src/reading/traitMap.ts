// Layout of the map of traits: boxes on a ring, in an order where no two links cross.
import type { Trait, TraitLink } from './traits'

export interface Point {
  x: number
  y: number
}

export interface TraitMapLayout {
  width: number
  height: number
  nodes: (Point & { trait: Trait })[]
  /** One line per link, in the order of the links, with the middle of the line for its number. */
  edges: { link: TraitLink; from: Point; to: Point; middle: Point }[]
}

/** Narrow enough for a phone of 320 px to show the map close to its natural size. */
export const MAP_WIDTH = 280
export const BOX = { width: 98, height: 38 }
/** Disc that carries the number of a link. */
export const BADGE_RADIUS = 9

const [LEFT, MIDDLE, RIGHT] = [50, 140, 230]
const at = (x: number, y: number): Point => ({ x, y })

/** Centres of the boxes by number of traits, clockwise: the line between two boxes keeps clear of the others. */
export const RINGS: Readonly<Record<number, readonly Point[]>> = {
  2: [at(LEFT, 20), at(RIGHT, 20)],
  3: [at(MIDDLE, 20), at(RIGHT, 120), at(LEFT, 120)],
  4: [at(LEFT, 20), at(RIGHT, 20), at(RIGHT, 140), at(LEFT, 140)],
  5: [at(MIDDLE, 20), at(RIGHT, 88), at(RIGHT, 240), at(LEFT, 240), at(LEFT, 88)],
  6: [at(MIDDLE, 20), at(RIGHT, 88), at(RIGHT, 240), at(MIDDLE, 308), at(LEFT, 240), at(LEFT, 88)],
}

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length < 2) return [[...items]]
  return items.flatMap((item, i) => permutations(items.filter((_, j) => j !== i)).map((rest) => [item, ...rest]))
}

/** Pairs of links that cross when the traits stand on a ring in this order. */
function crossings(order: readonly Trait[], links: readonly TraitLink[]): number {
  const chords = links.map((link) => link.traits.map((trait) => order.indexOf(trait)).sort((a, b) => a - b))
  const cross = ([a, b]: number[], [c, d]: number[]) => (a < c && c < b && b < d) || (c < a && a < d && d < b)
  return chords.reduce((sum, chord, i) => sum + chords.slice(i + 1).filter((other) => cross(chord, other)).length, 0)
}

/**
 * The best supported trait comes first. Six traits and five links always have an order without a crossing: it would take
 * six links to make one unavoidable (complete graph of four, or two traits each linked to the same three).
 */
export function traitMapLayout(traits: readonly Trait[], links: readonly TraitLink[]): TraitMapLayout {
  const [first, ...others] = traits
  const orders = permutations(others).map((rest) => [first, ...rest])
  const order = orders.find((candidate) => crossings(candidate, links) === 0) ?? [...traits]
  const nodes = RINGS[traits.length].map((point, i) => ({ ...point, trait: order[i] }))
  const centre = (trait: Trait): Point => {
    const { x, y } = nodes.find((node) => node.trait === trait)!
    return { x, y }
  }
  return {
    width: MAP_WIDTH,
    height: Math.max(...nodes.map((node) => node.y)) + 20,
    nodes,
    edges: links.map((link) => {
      const [from, to] = link.traits.map(centre)
      return { link, from, to, middle: at((from.x + to.x) / 2, (from.y + to.y) / 2) }
    }),
  }
}
