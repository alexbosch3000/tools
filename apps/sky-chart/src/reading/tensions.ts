// Tensions of a chart: tense aspects ranked by weight, what balances each of them, and the poles that its distribution opposes.
import { hemispheres } from '../astro/analysis'
import type { Strength } from '../astro/aspects'
import { SIGNS, type Element, type Modality, type PlanetId } from '../astro/zodiac'
import { houseKind } from '../dominance/angularity'
import { involves, isAngle, isPlanet, isSecondary, otherEnd, ROBUST_SPREAD, signIn, type Facts, type Figure, type NearAngle, type ReadingAspect } from './facts'

export type KeyRole = 'luminary' | 'angle' | 'chartRuler' | 'dominant'

export interface Tension {
  aspect: ReadingAspect
  /** Points of the strength, one more for each key role, one less for a quincunx and for an aspect out of sign. */
  score: number
  /** Key roles of each pole, in the order of the aspect. */
  roles: [KeyRole[], KeyRole[]]
  /** Figures that hold both poles. */
  figures: Figure[]
  /** Bodies in trine or sextile with both poles. */
  mediators: { body: string; aspects: [ReadingAspect, ReadingAspect] }[]
  /** Strong trines and sextiles of one pole, mediators left out. */
  supports: ReadingAspect[]
}

export type StructuralTension =
  | { kind: 'horizon' | 'meridian'; counts: [number, number]; fewer: PlanetId[] }
  | { kind: 'modes'; angles: Modality; luminaries: Modality }
  | { kind: 'elements'; ascendant: Element; sun: Element }
  | { kind: 'placement'; near: NearAngle; house: number }

export interface Tensions {
  ranked: Tension[]
  /** Tense aspects of Chiron or a calculated point: they carry no conclusion alone. */
  secondary: ReadingAspect[]
  structural: StructuralTension[]
}

const TENSE = ['opposition', 'square', 'quincunx']
const HARMONIOUS = ['trine', 'sextile']
export const isTense = (aspect: ReadingAspect) => TENSE.includes(aspect.type)
export const isHarmonious = (aspect: ReadingAspect) => HARMONIOUS.includes(aspect.type)

export const STRENGTH_POINTS: Readonly<Record<Strength, number>> = { veryStrong: 4, strong: 3, notable: 2, secondary: 1, loose: 0 }
/** Aspects between these planets are shared by everyone born within a few years. */
const GENERATIONAL = ['uranus', 'neptune', 'pluto']
const TOP_RANKS = 2
const MAX_SUPPORTS = 3
/** Planets of ten on one side of the horizon or of the meridian that make an imbalance. */
export const IMBALANCE = 7

function keyRoles(id: string, { chartRuler, ranking }: Facts): KeyRole[] {
  const standing = ranking.find((s) => s.id === id)
  const roles: [KeyRole, boolean][] = [
    ['luminary', id === 'sun' || id === 'moon'],
    ['angle', isAngle(id)],
    ['chartRuler', id === chartRuler],
    ['dominant', standing !== undefined && standing.rank <= TOP_RANKS && standing.spread <= ROBUST_SPREAD],
  ]
  return roles.filter(([, held]) => held).map(([role]) => role)
}

function tensionOf(aspect: ReadingAspect, facts: Facts): Tension {
  const poles = [aspect.a, aspect.b]
  const roles = poles.map((id) => keyRoles(id, facts)) as Tension['roles']
  const helping = poles.map((id) => facts.aspects.filter((x) => isHarmonious(x) && involves(x, id)))
  const mediators = helping[0].flatMap((first) => {
    const body = otherEnd(first, poles[0])
    const second = helping[1].find((x) => otherEnd(x, poles[1]) === body)
    return second ? [{ body, aspects: [first, second] as [ReadingAspect, ReadingAspect] }] : []
  })
  const mediates = (x: ReadingAspect) => mediators.some((m) => m.aspects.includes(x))
  const penalties = (aspect.type === 'quincunx' ? 1 : 0) + (aspect.outOfSign ? 1 : 0)
  return {
    aspect, roles, mediators,
    score: Math.max(0, STRENGTH_POINTS[aspect.strength] + roles[0].length + roles[1].length - penalties),
    figures: facts.figures.filter((f) => poles.every((id) => f.points.includes(id))),
    supports: helping.flatMap((own) => own.filter((x) => STRENGTH_POINTS[x.strength] >= STRENGTH_POINTS.strong && !mediates(x)).slice(0, MAX_SUPPORTS)),
  }
}

const isActive = (element: Element) => element === 'fire' || element === 'air'

function structuralTensions({ chart, timeKnown, nearAngles }: Facts): StructuralTension[] {
  if (!timeKnown) return []
  const { above, below, east, west } = hemispheres(chart)
  const sides = ([['horizon', above, below], ['meridian', east, west]] as const).flatMap(([kind, one, other]): StructuralTension[] =>
    Math.max(one.length, other.length) < IMBALANCE ? []
      : [{ kind, counts: [one.length, other.length], fewer: one.length < other.length ? one : other }])
  const sign = (id: string) => SIGNS[signIn(chart, id)]
  const [asc, mc, sun, moon] = ['asc', 'mc', 'sun', 'moon'].map(sign)
  const modes: StructuralTension[] = asc.modality === mc.modality && sun.modality === moon.modality && asc.modality !== sun.modality
    ? [{ kind: 'modes', angles: asc.modality, luminaries: sun.modality }] : []
  const elements: StructuralTension[] = isActive(asc.element) !== isActive(sun.element)
    ? [{ kind: 'elements', ascendant: asc.element, sun: sun.element }] : []
  const placements = nearAngles.flatMap((near): StructuralTension[] => {
    const { house } = chart.points[near.body]
    return isPlanet(near.body) && houseKind(house) === 'cadent' ? [{ kind: 'placement', near, house }] : []
  })
  return [...sides, ...modes, ...elements, ...placements]
}

export function readTensions(facts: Facts): Tensions {
  const tense = facts.aspects.filter(isTense)
  const secondary = tense.filter((x) => isSecondary(x.a) || isSecondary(x.b))
  const ranked = tense
    .filter((x) => !secondary.includes(x) && !(GENERATIONAL.includes(x.a) && GENERATIONAL.includes(x.b)))
    .map((x) => tensionOf(x, facts))
    .sort((x, y) => y.score - x.score || x.aspect.orb - y.aspect.orb)
  return { ranked, secondary, structural: structuralTensions(facts) }
}
