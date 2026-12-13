// Layered layout of the dispositor graph: loops on the top row, then each planet one row below its dispositor.
import { PLANET_IDS, type PlanetId } from '../astro/zodiac'
import type { Dispositors } from './dispositors'

export interface GraphNode {
  id: PlanetId
  x: number
  y: number
  depth: number
  /** Index of the loop the planet belongs to, null when its chain leads to one. */
  cycle: number | null
}

export interface GraphEdge {
  from: PlanetId
  to: PlanetId
  /** `self`: planet in its own sign; `loop`: between members of a loop; `chain`: towards the loop. */
  kind: 'self' | 'loop' | 'chain'
  /** SVG path from the edge of one node to the edge of the other. */
  path: string
}

export interface GraphLayout {
  width: number
  height: number
  radius: number
  nodes: GraphNode[]
  edges: GraphEdge[]
}

const WIDTH = 640
const ROW = 100
const RADIUS = 20
const TOP = 70

const r1 = (n: number) => Math.round(n * 10) / 10

/** Positions of the ten planets and the arrows from each one to its dispositor. */
export function dispositorLayout(d: Dispositors): GraphLayout {
  const maxDepth = Math.max(...PLANET_IDS.map((id) => d.depth[id]))
  const x = new Map<PlanetId, number>()
  const rows: PlanetId[][] = [d.cycles.flat()]
  for (let depth = 1; depth <= maxDepth; depth++) {
    const row = PLANET_IDS.filter((id) => d.depth[id] === depth)
    rows.push(row)
  }
  const nodes: GraphNode[] = []
  rows.forEach((row, depth) => {
    // Below the top row, a planet sits in the order of its dispositor to keep the arrows from crossing.
    const ordered = depth === 0 ? row : [...row].sort((a, b) => x.get(d.of[a])! - x.get(d.of[b])! || PLANET_IDS.indexOf(a) - PLANET_IDS.indexOf(b))
    ordered.forEach((id, i) => {
      const px = r1((WIDTH * (i + 1)) / (ordered.length + 1))
      x.set(id, px)
      const cycle = depth === 0 ? d.cycles.findIndex((c) => c.includes(id)) : null
      nodes.push({ id, x: px, y: TOP + depth * ROW, depth, cycle })
    })
  })
  const at = new Map(nodes.map((n) => [n.id, n]))
  const edges: GraphEdge[] = PLANET_IDS.map((from) => {
    const to = d.of[from]
    const a = at.get(from)!
    const b = at.get(to)!
    if (from === to) {
      // A small loop above the node.
      const path = `M${r1(a.x - 8)},${r1(a.y - RADIUS + 2)} C${r1(a.x - 26)},${r1(a.y - RADIUS - 30)} ${r1(a.x + 26)},${r1(a.y - RADIUS - 30)} ${r1(a.x + 8)},${r1(a.y - RADIUS + 2)}`
      return { from, to, kind: 'self', path }
    }
    if (a.depth === 0) {
      // Between loop members on one row: rightward arrows bend up, leftward ones down, so that the two arrows
      // of a mutual reception do not overlap.
      const dx = b.x - a.x
      const bend = (dx > 0 ? -1 : 1) * (30 + 0.15 * Math.abs(dx))
      const cx = (a.x + b.x) / 2
      const cy = a.y + bend
      const sx = a.x + Math.sign(dx) * RADIUS * 0.7
      const ex = b.x - Math.sign(dx) * RADIUS * 0.7
      const sy = a.y + Math.sign(bend) * RADIUS * 0.7
      return { from, to, kind: 'loop', path: `M${r1(sx)},${r1(sy)} Q${r1(cx)},${r1(cy)} ${r1(ex)},${r1(sy)}` }
    }
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const ux = (b.x - a.x) / length
    const uy = (b.y - a.y) / length
    const path = `M${r1(a.x + ux * RADIUS)},${r1(a.y + uy * RADIUS)} L${r1(b.x - ux * (RADIUS + 4))},${r1(b.y - uy * (RADIUS + 4))}`
    return { from, to, kind: 'chain', path }
  })
  return { width: WIDTH, height: TOP + maxDepth * ROW + RADIUS + 20, radius: RADIUS, nodes, edges }
}
