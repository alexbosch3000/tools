// Converts between Unix time, ISO 8601 and the wall clock of a time zone.
import { toZonedIso, wallToInstant } from '../lib/time-zone.ts'
import { ToolError, type OptionValues, type Result, type Tool } from '../tool.ts'

const MS_PER_UNIT: Record<string, number> = { s: 1000, ms: 1, us: 1e-3, ns: 1e-6 }
const ISO = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:[.,](\d+))?)?)?\s*(Z|[+-]\d\d:?\d\d)?$/i
// Dates of HTTP and mail headers: "Tue, 14 Nov 2023 22:13:20 GMT".
const HEADER_DATE = /^(?:[a-z]{3}, )?\d{1,2} [a-z]{3} \d{4} \d\d:\d\d(?::\d\d)? (?:GMT|UTC|[+-]\d{4})$/i

const UNIT_CHOICES = [
  { value: 's', label: 'Secondes' },
  { value: 'ms', label: 'Millisecondes' },
  { value: 'us', label: 'Microsecondes' },
  { value: 'ns', label: 'Nanosecondes' },
]

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_557_600_000],
  ['month', 2_629_800_000],
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
  ['second', 1000],
]

const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const zones = [...new Set(['UTC', localZone, ...Intl.supportedValuesOf('timeZone')])]

export const timestamp: Tool = {
  id: 'timestamp',
  category: 'Temps et unités',
  name: 'Timestamp',
  summary: 'Convertir un temps Unix ou une date ISO 8601. «\u00a0maintenant\u00a0» donne l\'heure courante.',
  keywords: 'unix epoch date heure iso 8601 rfc fuseau timezone utc now millisecondes',
  example: 'maintenant',
  options: [
    { id: 'zone', label: 'Fuseau horaire', choices: zones.map((zone) => ({ value: zone, label: zone })), initial: localZone },
    {
      id: 'unit',
      label: 'Unité du temps Unix',
      choices: [{ value: 'auto', label: 'Selon la grandeur' }, ...UNIT_CHOICES],
    },
  ],
  run,
}

function run(input: string, { zone, unit }: OptionValues): Result {
  const { instant, note } = parse(input.trim(), zone, unit)
  // Outside these years, ISO 8601 and the calendar of the browser stop agreeing on the notation.
  if (!(instant >= Date.UTC(1000, 0) && instant < Date.UTC(9999, 11, 31))) {
    throw new ToolError('Date hors limites : les années 1000 à 9999 sont prises en charge. Vérifier l\'unité.')
  }
  return {
    output: [
      { label: 'Unix (secondes)', value: String(Math.floor(instant / 1000)) },
      { label: 'Unix (millisecondes)', value: String(instant) },
      { label: 'ISO 8601 (UTC)', value: toZonedIso(instant, 'UTC') },
      { label: `ISO 8601 (${zone})`, value: toZonedIso(instant, zone) },
      {
        label: 'En toutes lettres',
        value: new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'long', timeZone: zone }).format(instant),
      },
      { label: 'Par rapport à maintenant', value: relative(instant - Date.now()) },
    ],
    notes: note ? [note] : [],
  }
}

function parse(input: string, zone: string, unit: string): { instant: number; note?: string } {
  if (/^(maintenant|now)$/i.test(input)) return { instant: Date.now() }
  if (/^[-+]?\d+([.,]\d+)?$/.test(input)) {
    const value = Number(input.replace(',', '.'))
    const actual = unit === 'auto' ? guessUnit(value) : unit
    return {
      // toFixed absorbs the floating-point error before the rounding: 1700000000.123 s is 123 ms, not 122.
      instant: Math.floor(Number((value * MS_PER_UNIT[actual]).toFixed(3))),
      note: unit === 'auto' ? `Unité déduite de la grandeur : ${UNIT_CHOICES.find(({ value: id }) => id === actual)!.label.toLowerCase()}.` : undefined,
    }
  }
  if (HEADER_DATE.test(input) && !Number.isNaN(Date.parse(input))) return { instant: Date.parse(input) }

  const match = input.match(ISO)
  if (!match) {
    throw new ToolError('Date non reconnue. Formats acceptés : 1767225600, 2026-01-01, 2026-01-01 08:30, 2026-01-01T08:30:00Z, maintenant.')
  }
  const [, year, month, day, hour = '00', minute = '00', second = '00', fraction = '', offset] = match
  const text = `${year}-${month}-${day}T${hour}:${minute}:${second}.${fraction.slice(0, 3).padEnd(3, '0')}Z`
  const wall = Date.parse(text)
  // Date.parse accepts February 30th and moves it to March: the round trip rejects it.
  if (Number.isNaN(wall) || new Date(wall).toISOString() !== text) throw new ToolError('Cette date n\'existe pas.')
  if (offset) return { instant: wall - offsetMs(offset) }

  const { instant, ambiguous } = wallToInstant(wall, zone)
  return {
    instant,
    note: ambiguous
      ? `Cette heure existe deux fois dans le fuseau ${zone} (changement d'heure) : la première est retenue.`
      : `Date sans décalage horaire : lue dans le fuseau ${zone}.`,
  }
}

/** Seconds stay below 1e11 until the year 5138, and each finer unit adds three digits. */
function guessUnit(value: number): string {
  const size = Math.abs(value)
  return size < 1e11 ? 's' : size < 1e14 ? 'ms' : size < 1e17 ? 'us' : 'ns'
}

function offsetMs(offset: string): number {
  if (/^z$/i.test(offset)) return 0
  const minutes = Number(offset.slice(1, 3)) * 60 + Number(offset.slice(-2))
  return (offset.startsWith('-') ? -minutes : minutes) * 60_000
}

function relative(difference: number): string {
  const [unit, size] = RELATIVE_UNITS.find(([, ms]) => Math.abs(difference) >= ms) ?? ['second', 1000]
  return new Intl.RelativeTimeFormat('fr', { numeric: 'auto' }).format(Math.trunc(difference / size), unit)
}
