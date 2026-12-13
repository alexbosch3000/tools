// Birth data as entered by the user, its validation and its conversion to an instant.
import { isInRange, isValidZone, parseLocalDateTime, resolveLocalTime, type ResolvedTime, type ZoneMode } from '../astro/time'

export interface BirthInput {
  name: string
  /** Local civil date, `YYYY-MM-DD`. */
  date: string
  /** Local civil time, `HH:MM`. */
  time: string
  /** The time is not known: noon is used and houses are not meaningful. */
  timeUnknown: boolean
  placeLabel: string
  lat: number
  lon: number
  zone: ZoneMode
}

export interface ResolvedBirth extends ResolvedTime {
  input: BirthInput
}

export type BirthError = 'date' | 'range' | 'place' | 'zone'

export function validateBirth(input: BirthInput): BirthError | null {
  if (!parseLocalDateTime(input.date, input.time)) return 'date'
  if (!isInRange(input.date)) return 'range'
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lon) || Math.abs(input.lat) > 90 || Math.abs(input.lon) > 180) return 'place'
  if (input.zone.kind === 'iana' && !isValidZone(input.zone.zone)) return 'zone'
  if (input.zone.kind === 'offset' && !(Math.abs(input.zone.minutes) <= 14 * 60)) return 'zone'
  return null
}

export function resolveBirth(input: BirthInput): ResolvedBirth | null {
  if (validateBirth(input)) return null
  const local = parseLocalDateTime(input.date, input.time)!
  return { ...resolveLocalTime(local, input.zone, input.lon), input }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function parseZone(value: unknown): ZoneMode | null {
  if (!isRecord(value)) return null
  if (value.kind === 'iana' && typeof value.zone === 'string' && value.zone.length < 64) return { kind: 'iana', zone: value.zone }
  if (value.kind === 'offset' && typeof value.minutes === 'number') return { kind: 'offset', minutes: value.minutes }
  if (value.kind === 'lmt') return { kind: 'lmt' }
  return null
}

/** Rebuilds a birth from untrusted data (storage, shared link); null when anything is missing or invalid. */
export function parseBirth(value: unknown): BirthInput | null {
  if (!isRecord(value)) return null
  const zone = parseZone(value.zone)
  const { name, date, time, timeUnknown, placeLabel, lat, lon } = value
  if (!zone || typeof date !== 'string' || typeof time !== 'string' || typeof lat !== 'number' || typeof lon !== 'number') return null
  const birth: BirthInput = {
    name: typeof name === 'string' ? name.slice(0, 80) : '',
    date, time,
    timeUnknown: timeUnknown === true,
    placeLabel: typeof placeLabel === 'string' ? placeLabel.slice(0, 120) : '',
    lat, lon, zone,
  }
  return validateBirth(birth) ? null : birth
}

/** Shared links carry the birth in the URL fragment, which browsers never send to the server. */
export function encodeShare(birth: BirthInput): string {
  const bytes = new TextEncoder().encode(JSON.stringify(birth))
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeShare(token: string): BirthInput | null {
  try {
    const base64 = token.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(base64)
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    return parseBirth(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return null
  }
}

/** Starting point of the form for a new chart: nothing typed, the place to be chosen. */
export const BLANK_BIRTH: BirthInput = {
  name: '',
  date: '',
  time: '',
  timeUnknown: false,
  placeLabel: '',
  lat: NaN,
  lon: NaN,
  zone: { kind: 'iana', zone: 'Europe/Paris' },
}

/** Values the birth form opens with: the current birth to edit it, a blank form for a new chart or over the example. */
export function birthFormStart(current: BirthInput, editing: boolean, isExample: boolean): BirthInput {
  return editing && !isExample ? current : BLANK_BIRTH
}

export const EXAMPLE_BIRTH: BirthInput = {
  name: 'Exemple',
  date: '2000-01-01',
  time: '12:00',
  timeUnknown: false,
  placeLabel: 'Paris (75), France',
  lat: 48.8534,
  lon: 2.3488,
  zone: { kind: 'iana', zone: 'Europe/Paris' },
}
