// Level of each field of the chart export, and the export reduced to the levels chosen.
import type { DataLevel } from '../content/levels'

type Levels = Readonly<Record<string, DataLevel>>

/** A body or an angle: its direction can be observed; the sign, the house and the dignity are ways to read it. */
const POINT: Levels = {
  '': 1,
  'position.sign': 2, 'position.signName': 2, 'position.degree': 2, 'position.minute': 2, 'position.second': 2, 'position.text': 2, 'position.textSeconds': 2,
  house: 2, nearCusp: 2, dignity: 3,
}
const ASPECT: Levels = { '': 2, nature: 3 }

const under = (field: string, levels: Levels): Levels =>
  Object.fromEntries(Object.entries(levels).map(([path, level]) => [path ? `${field}.${path}` : field, level]))

/**
 * Level by path, without the indexes of the lists. A field that is absent has the level of the closest field above it.
 * No field is lower than the one that holds it, so that a level can be left out without losing a lower one.
 */
export const FIELD_LEVELS: Levels = {
  birth: 0,
  settings: 2,
  sky: 1,
  ...under('angles', POINT),
  houses: 2, 'houses.ruler': 3, 'houses.traditionalRuler': 3, 'houses.rulerSign': 3, 'houses.rulerHouse': 3,
  ...under('points', POINT),
  ...under('aspects', ASPECT),
  patterns: 2,
  stelliums: 2,
  balance: 2, 'balance.elements': 3, 'balance.modalities': 3, 'balance.dominantElements': 3, 'balance.dominantModalities': 3,
  moonPhase: 1, 'moonPhase.name': 2,
  ascendantRuler: 3,
  reading: 2,
  'reading.quincunxes.text': 3,
  'reading.factorAspects': 3,
  'reading.tensions': 3, 'reading.tensions.poles': 4,
  'reading.secondaryTensions': 3,
  // The counts and the signs behind them are in `balance`, `angles` and `points`: what is left is their wording.
  'reading.structuralTensions': 4,
  'reading.traits': 4,
  'reading.traitLinks': 4,
  dominance: 3,
  moment: 1, ...under('moment.points', POINT), ...under('moment.aspectsToNatal', ASPECT),
  events: 2,
}

/** The value without the fields above a level. */
export function keepLevels<T>(value: T, max: DataLevel, path = ''): T {
  if (Array.isArray(value)) return value.map((item) => keepLevels(item, max, path)) as T
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).flatMap(([key, child]) => {
    const at = path ? `${path}.${key}` : key
    return (FIELD_LEVELS[at] ?? 0) > max ? [] : [[key, keepLevels(child, max, at)]]
  })) as T
}
