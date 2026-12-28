// Where the ten planets gather: by element, by mode, and on each side of the horizon and of the meridian.
import { balance, clearLeader, hemispheres, weakGroups, type Weighted } from '../astro/analysis'
import type { Element, Modality } from '../astro/zodiac'
import { isPlanet, type Facts } from './facts'
import { IMBALANCE } from './tensions'

export type Side = 'above' | 'below' | 'east' | 'west'

export interface Tendency<K extends string = Element | Modality | Side> {
  key: K
  /** Planets of the ten. */
  count: number
  /** The planets, then the Ascendant and the Midheaven where they count. */
  members: string[]
  /** A clear lead over the others of the group, or a weak share; null for neither. */
  lean: 'clear' | 'weak' | null
}

export type TendencyGroup =
  | { id: 'elements'; tendencies: Tendency<Element>[] }
  | { id: 'modes'; tendencies: Tendency<Modality>[] }
  | { id: 'horizon' | 'meridian'; tendencies: Tendency<Side>[] }

function fromBalance<K extends string>(groups: Weighted<K>[], timeKnown: boolean): Tendency<K>[] {
  const leader = clearLeader(groups)
  const weak = weakGroups(groups)
  return groups.map(({ key, members }) => {
    const planets = members.filter(isPlanet)
    return { key, count: planets.length, members: timeKnown ? members : planets, lean: key === leader ? 'clear' : weak.includes(key) ? 'weak' : null }
  })
}

/** Without a birth time, neither the angles nor the hemispheres count. */
export function readTendencies({ chart, timeKnown }: Facts): TendencyGroup[] {
  const { elements, modalities } = balance(chart)
  const sides = hemispheres(chart)
  const side = (key: Side): Tendency<Side> => ({ key, count: sides[key].length, members: sides[key], lean: sides[key].length >= IMBALANCE ? 'clear' : null })
  return [
    { id: 'elements', tendencies: fromBalance(elements, timeKnown) },
    { id: 'modes', tendencies: fromBalance(modalities, timeKnown) },
    ...(timeKnown ? [
      { id: 'horizon' as const, tendencies: [side('above'), side('below')] },
      { id: 'meridian' as const, tendencies: [side('east'), side('west')] },
    ] : []),
  ]
}
