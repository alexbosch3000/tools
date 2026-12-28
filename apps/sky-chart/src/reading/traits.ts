// Personality traits: the quality that each planet lends to a personal factor, backed by figures, close aspects and angles, and the links between them.
import type { Stellium } from '../astro/analysis'
import { STRENGTH_LIMITS, strengthOf, type Strength } from '../astro/aspects'
import type { AngleName } from '../astro/houses'
import type { PlanetId } from '../astro/zodiac'
import { apexOf, involves, isAngle, isPlanet, isSecondary, otherEnd, type Facts, type Figure, type NearAngle, type ReadingAspect } from './facts'
import { isHarmonious, isTense } from './tensions'

/** What names a trait: a planet, or the sign of a stellium. */
export type Quality = PlanetId | `sign${number}`
/** Side of the personality where a quality shows: that of a personal factor or of an angle. */
export type Area = 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'chartRuler' | AngleName

export type Support =
  | { kind: 'figure'; figure: Figure; aspect: ReadingAspect; area: Area }
  | { kind: 'aspect'; aspect: ReadingAspect; area: Area }
  | { kind: 'angle'; near: NearAngle; area: AngleName }
  | { kind: 'stellium'; stellium: Stellium }

export interface Trait {
  quality: Quality
  /** What the trait rests on, strongest first. */
  supports: Support[]
}

export interface TraitLink {
  kind: 'contradiction' | 'reinforcement'
  traits: [Trait, Trait]
  /** The aspect that joins the two traits, or the two aspects by which they mark the same factor. */
  aspects: ReadingAspect[]
  /** Figure that holds the aspect, if any. */
  figure: Figure | null
}

export interface Traits {
  traits: Trait[]
  links: TraitLink[]
}

const PERSONAL: readonly string[] = ['sun', 'moon', 'mercury', 'venus', 'mars']
const MAX_TRAITS = 6
const MAX_LINKS = 5
/** Orb below which an aspect alone gives a trait. */
const CLOSE = STRENGTH_LIMITS.strong
/** Planets from which a stellium weighs as much as a strong aspect. */
const LARGE_STELLIUM = 4

/** Points whose figures and aspects give traits: Sun to Mars, the Ascendant and the chart ruler. */
export function traitFactors({ timeKnown, chartRuler }: Facts): string[] {
  return [...PERSONAL, ...(timeKnown ? ['asc'] : []), ...(chartRuler && !PERSONAL.includes(chartRuler) ? [chartRuler] : [])]
}

/** Aspects between two factors: what can join two traits, tightest first. */
export function factorAspects(facts: Facts): ReadingAspect[] {
  const factors = traitFactors(facts)
  return facts.aspects.filter((x) => factors.includes(x.a) && factors.includes(x.b))
}

/**
 * How an aspect reads as a trait: an angle or the faster factor gives the area, the other end the quality.
 * Null when it touches no factor, or a secondary point.
 */
function traitOf(aspect: ReadingAspect, facts: Facts): { quality: PlanetId; area: Area } | null {
  const factors = traitFactors(facts)
  const ends = [aspect.a, aspect.b]
  if (ends.some(isSecondary) || !ends.some((id) => factors.includes(id))) return null
  const owner = ends.find(isAngle) ?? ends.find((id) => PERSONAL.includes(id)) ?? facts.chartRuler!
  const quality = otherEnd(aspect, owner)
  if (!isPlanet(quality)) return null
  return { quality, area: PERSONAL.includes(owner) || isAngle(owner) ? owner as Area : 'chartRuler' }
}

/** A conjunction or an opposition to an angle is a body near one end of its axis. */
const isOnAxis = (aspect: ReadingAspect) => (isAngle(aspect.a) || isAngle(aspect.b)) && ['conjunction', 'opposition'].includes(aspect.type)

function figureSupport(figure: Figure, facts: Facts): { quality: PlanetId; support: Support } | null {
  const apex = apexOf(figure)
  const readable = figure.aspects.filter((x) => traitOf(x, facts))
  const aspect = readable.find((x) => apex !== null && involves(x, apex)) ?? readable[0]
  if (!aspect) return null
  const { quality, area } = traitOf(aspect, facts)!
  return { quality, support: { kind: 'figure', figure, aspect, area } }
}

/** Orb that sets the strength of a support; a stellium has none. */
export function orbOf(support: Support): number | null {
  switch (support.kind) {
    case 'figure': return support.figure.maxOrb
    case 'aspect': return support.aspect.orb
    case 'angle': return Math.abs(support.near.offset)
    case 'stellium': return null
  }
}

const GRADES = Object.keys(STRENGTH_LIMITS) as Strength[]
function gradeOf(support: Support): number {
  const orb = orbOf(support)
  if (support.kind === 'stellium') return GRADES.indexOf(support.stellium.members.length >= LARGE_STELLIUM ? 'strong' : 'notable')
  return GRADES.indexOf(strengthOf(orb!))
}

/** By strength, a figure before a lone aspect, then by orb. */
const compareSupports = (a: Support, b: Support) =>
  gradeOf(a) - gradeOf(b) || Number(b.kind === 'figure') - Number(a.kind === 'figure') || (orbOf(a) ?? Infinity) - (orbOf(b) ?? Infinity)

function allTraits(facts: Facts): Trait[] {
  const byQuality = new Map<Quality, Support[]>()
  const add = (quality: Quality, support: Support) => byQuality.set(quality, [...(byQuality.get(quality) ?? []), support])
  const founding = new Set<ReadingAspect>()
  for (const figure of facts.figures) {
    const found = figureSupport(figure, facts)
    if (!found) continue
    add(found.quality, found.support)
    if (found.support.kind === 'figure') founding.add(found.support.aspect)
  }
  for (const aspect of facts.aspects) {
    if (aspect.orb >= CLOSE || founding.has(aspect) || isOnAxis(aspect)) continue
    const trait = traitOf(aspect, facts)
    if (trait) add(trait.quality, { kind: 'aspect', aspect, area: trait.area })
  }
  for (const near of facts.nearAngles) if (isPlanet(near.body)) add(near.body, { kind: 'angle', near, area: near.angle })
  const factors = traitFactors(facts)
  for (const stellium of facts.stelliums) {
    if (stellium.by === 'sign' && stellium.members.some((id) => factors.includes(id))) add(`sign${stellium.index}`, { kind: 'stellium', stellium })
  }
  return [...byQuality].map(([quality, supports]) => ({ quality, supports: supports.sort(compareSupports) }))
}

/** By the strongest support, then by the number of supports, then by orb. */
const compareTraits = (a: Trait, b: Trait) =>
  gradeOf(a.supports[0]) - gradeOf(b.supports[0]) || b.supports.length - a.supports.length || compareSupports(a.supports[0], b.supports[0])

const supportAspects = (trait: Trait) => trait.supports.flatMap((s) => (s.kind === 'figure' || s.kind === 'aspect' ? [s.aspect] : []))

/** Factors that a trait marks, its own planet left out. */
const markedBy = (trait: Trait, factors: string[]) =>
  supportAspects(trait).flatMap((x) => [x.a, x.b]).filter((id) => id !== trait.quality && factors.includes(id))

/** Aspects that can join two traits, the most direct first: between their planets, between their factors, on the same factor. */
function joiningAspects(a: Trait, b: Trait, facts: Facts): ReadingAspect[][] {
  const factors = traitFactors(facts)
  const own = [...supportAspects(a), ...supportAspects(b)]
  const [marksA, marksB] = [markedBy(a, factors), markedBy(b, factors)]
  const joins = (x: ReadingAspect, from: string[], to: string[]) => (from.includes(x.a) && to.includes(x.b)) || (from.includes(x.b) && to.includes(x.a))
  const reach = (trait: Trait, marks: string[]) => [...marks, ...(factors.includes(trait.quality) ? [trait.quality] : [])]
  const shared = supportAspects(a).flatMap((x) => supportAspects(b)
    .filter((y) => x !== y && marksA.some((id) => marksB.includes(id) && involves(x, id) && involves(y, id)))
    .map((y) => [x, y]))
  return [
    ...facts.aspects.filter((x) => joins(x, [a.quality], [b.quality])).map((x) => [x]),
    ...factorAspects(facts).filter((x) => !own.includes(x) && joins(x, reach(a, marksA), reach(b, marksB))).map((x) => [x]),
    ...shared.filter((pair) => pair.every((x) => isTense(x) || isHarmonious(x))),
  ]
}

/** One tense aspect opposes the two traits; two aspects of the same nature on one factor agree. */
const linkKind = (aspects: ReadingAspect[]): TraitLink['kind'] => (aspects.filter(isTense).length === 1 ? 'contradiction' : 'reinforcement')

const widest = (aspects: ReadingAspect[]) => Math.max(...aspects.map((x) => x.orb))

function readLinks(traits: Trait[], facts: Facts): TraitLink[] {
  const used = new Set<ReadingAspect>()
  const links = traits.flatMap((a, i) => traits.slice(i + 1).flatMap((b): TraitLink[] => {
    const aspects = joiningAspects(a, b, facts).find((found) => !found.some((x) => used.has(x)))
    if (!aspects) return []
    aspects.forEach((x) => used.add(x))
    const figure = aspects.length === 1 ? facts.figures.find((f) => f.aspects.includes(aspects[0])) ?? null : null
    return [{ kind: linkKind(aspects), traits: [a, b], aspects, figure }]
  }))
  return links.sort((x, y) => widest(x.aspects) - widest(y.aspects)).slice(0, MAX_LINKS)
}

export function readTraits(facts: Facts): Traits {
  const traits = allTraits(facts).sort(compareTraits).slice(0, MAX_TRAITS)
  return { traits, links: readLinks(traits, facts) }
}
