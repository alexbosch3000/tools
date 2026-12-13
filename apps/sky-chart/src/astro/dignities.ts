// Essential dignities of the traditional doctrine: rulership, exaltation, triplicity, terms (bounds) and faces (decans).
import { norm360, signOf } from './angles'
import { EXALTATIONS, SIGNS, type Element, type PlanetId } from './zodiac'

/** Which ruler a sign has: Mars, Saturn and Jupiter for Scorpio, Aquarius and Pisces, or Pluto, Uranus and Neptune. */
export type RulershipSystem = 'traditional' | 'modern'

export const RULERSHIP_SYSTEMS: readonly RulershipSystem[] = ['traditional', 'modern']

export function signRuler(sign: number, system: RulershipSystem): PlanetId {
  return system === 'traditional' ? SIGNS[sign].traditionalRuler : SIGNS[sign].ruler
}

export interface TriplicityRulers {
  day: PlanetId
  night: PlanetId
  participating: PlanetId
}

/** Triplicity rulers of Dorotheus of Sidon, by element. */
export const TRIPLICITIES: Readonly<Record<Element, TriplicityRulers>> = {
  fire: { day: 'sun', night: 'jupiter', participating: 'saturn' },
  earth: { day: 'venus', night: 'moon', participating: 'mars' },
  air: { day: 'saturn', night: 'mercury', participating: 'jupiter' },
  water: { day: 'venus', night: 'mars', participating: 'moon' },
}

type Term = readonly [PlanetId, number]

/**
 * Egyptian terms (bounds), as given by Ptolemy (Tetrabiblos, book I) and Vettius Valens: for each sign,
 * the ruler of each segment and the degree where the segment ends. Over the zodiac Saturn holds 57°,
 * Jupiter 79°, Mars 66°, Venus 82° and Mercury 76°.
 */
export const EGYPTIAN_TERMS: readonly (readonly Term[])[] = [
  [['jupiter', 6], ['venus', 12], ['mercury', 20], ['mars', 25], ['saturn', 30]],
  [['venus', 8], ['mercury', 14], ['jupiter', 22], ['saturn', 27], ['mars', 30]],
  [['mercury', 6], ['jupiter', 12], ['venus', 17], ['mars', 24], ['saturn', 30]],
  [['mars', 7], ['venus', 13], ['mercury', 19], ['jupiter', 26], ['saturn', 30]],
  [['jupiter', 6], ['venus', 11], ['saturn', 18], ['mercury', 24], ['mars', 30]],
  [['mercury', 7], ['venus', 17], ['jupiter', 21], ['mars', 28], ['saturn', 30]],
  [['saturn', 6], ['mercury', 14], ['jupiter', 21], ['venus', 28], ['mars', 30]],
  [['mars', 7], ['venus', 11], ['mercury', 19], ['jupiter', 24], ['saturn', 30]],
  [['jupiter', 12], ['venus', 17], ['mercury', 21], ['saturn', 26], ['mars', 30]],
  [['mercury', 7], ['jupiter', 14], ['venus', 22], ['saturn', 26], ['mars', 30]],
  [['mercury', 7], ['venus', 13], ['jupiter', 20], ['mars', 25], ['saturn', 30]],
  [['venus', 12], ['jupiter', 16], ['mercury', 19], ['mars', 28], ['saturn', 30]],
]

/** Chaldean order, from the slowest planet to the fastest; the faces follow it from Mars at 0° Aries. */
export const CHALDEAN_ORDER: readonly PlanetId[] = ['saturn', 'jupiter', 'mars', 'sun', 'venus', 'mercury', 'moon']

/** Degrees within the sign, in [0, 30). */
const inSign = (lon: number) => norm360(lon) - signOf(lon) * 30

export function termRuler(lon: number): PlanetId {
  const degree = inSign(lon)
  return EGYPTIAN_TERMS[signOf(lon)].find(([, end]) => degree < end)?.[0] ?? EGYPTIAN_TERMS[signOf(lon)][4][0]
}

/** Ruler of the face (decan, 10° segment) of a longitude. */
export function faceRuler(lon: number): PlanetId {
  const decan = signOf(lon) * 3 + Math.min(2, Math.floor(inSign(lon) / 10))
  return CHALDEAN_ORDER[(decan + 2) % 7]
}

export interface EssentialDignities {
  domicile: boolean
  exaltation: boolean
  /** Triplicity ruler of the chart's sect (day ruler by day, night ruler by night) or participating ruler. */
  triplicity: 'sect' | 'participating' | null
  term: boolean
  face: boolean
  detriment: boolean
  fall: boolean
  /**
   * None of the dignities above, nor out-of-sect triplicity ruler. Only for the seven traditional
   * planets: Uranus, Neptune and Pluto have no place in the tables of terms, faces and triplicities.
   */
  peregrine: boolean
}

const TRADITIONAL = new Set<PlanetId>(CHALDEAN_ORDER)

/** Essential dignities of a planet at a longitude, for a diurnal or nocturnal chart and a rulership system. */
export function essentialDignities(id: PlanetId, lon: number, isDay: boolean, system: RulershipSystem): EssentialDignities {
  const sign = signOf(lon)
  const exaltation = EXALTATIONS[id]
  const rulers = TRIPLICITIES[SIGNS[sign].element]
  const triplicity = rulers[isDay ? 'day' : 'night'] === id ? 'sect' : rulers.participating === id ? 'participating' : null
  const result = {
    domicile: signRuler(sign, system) === id,
    exaltation: exaltation === sign,
    triplicity,
    term: termRuler(lon) === id,
    face: faceRuler(lon) === id,
    detriment: signRuler((sign + 6) % 12, system) === id,
    fall: exaltation !== undefined && (exaltation + 6) % 12 === sign,
  } satisfies Omit<EssentialDignities, 'peregrine'>
  const outOfSect = rulers[isDay ? 'night' : 'day'] === id
  const dignified = result.domicile || result.exaltation || triplicity !== null || outOfSect || result.term || result.face
  return { ...result, peregrine: TRADITIONAL.has(id) && !dignified }
}
