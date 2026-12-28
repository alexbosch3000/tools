// Converts data sizes, transfer rates and durations; the unit is read from the input.
import { ToolError, type Result, type Row, type Tool } from '../tool.ts'

/** A name, the other spellings accepted in the input, and the value in the base unit (byte or second). */
type Unit = [name: string, aliases: string[], factor: number]

// Case matters: Mb is a megabit and MB a megabyte. A bare k, M, Mi... is a Kubernetes quantity, in bytes.
const SIZES: Unit[] = [
  ['octets', ['o', 'B', 'octet', 'byte', 'bytes'], 1],
  ['ko', ['Ko', 'kB', 'KB', 'k'], 1e3],
  ['Mo', ['MB', 'M'], 1e6],
  ['Go', ['GB', 'G'], 1e9],
  ['To', ['TB', 'T'], 1e12],
  ['Kio', ['KiB', 'Ki'], 2 ** 10],
  ['Mio', ['MiB', 'Mi'], 2 ** 20],
  ['Gio', ['GiB', 'Gi'], 2 ** 30],
  ['Tio', ['TiB', 'Ti'], 2 ** 40],
  ['bits', ['b', 'bit'], 1 / 8],
  ['kbit', ['kb', 'Kb', 'Kbit'], 1e3 / 8],
  ['Mbit', ['Mb'], 1e6 / 8],
  ['Gbit', ['Gb'], 1e9 / 8],
]

const DURATIONS: Unit[] = [
  ['ns', [], 1e-9],
  ['µs', ['us', '\u03bcs'], 1e-6],
  ['ms', [], 1e-3],
  ['s', ['sec'], 1],
  ['min', ['m', 'mn'], 60],
  ['h', [], 3600],
  ['j', ['d'], 86_400],
  ['semaines', ['sem', 'w'], 604_800],
]

export const units: Tool = {
  id: 'units',
  category: 'Temps et unités',
  name: 'Unités',
  summary: 'Tailles (10 Gio, 512Mi), débits (100 Mbit/s, 1 Gbps) et durées (90 min, 1h30, 1d12h).',
  keywords: 'octets bytes bits taille débit bande passante durée ko mo go kib mib gib mbps gbps conversion secondes heures jours',
  example: '10 Gio',
  options: [],
  run,
}

function run(input: string): Result {
  // The comma is a decimal separator; spaces and underscores separate thousands.
  const text = input.trim().replace(/(\d)[\s_]+(?=\d)/g, '$1').replace(/(\d),(?=\d)/g, '$1.')
  if (/^\d+(\.\d+)?$/.test(text)) return { output: rows(SIZES, Number(text)), notes: ['Nombre sans unité : lu en octets.'] }

  const seconds = parseDuration(text)
  if (seconds !== undefined) {
    return { output: [{ label: 'Lisible', value: readable(seconds) }, ...rows(DURATIONS, seconds)] }
  }

  const [, number, name, perSecond] = text.match(/^(\d+(?:\.\d+)?)\s*(\p{L}+?)(ps|\/s)?$/u) ?? []
  const size = findUnit(SIZES, name)
  if (!size) {
    throw new ToolError('Valeur non reconnue. Exemples : 1536, 10 Gio, 512Mi, 1.5 TB, 100 Mbit/s, 1 Gbps, 90 min, 1h30, 250 ms.')
  }
  return { output: rows(SIZES, Number(number) * size[2], perSecond ? '/s' : '') }
}

/** Sum of "number unit" pairs; a last number without unit takes the next smaller unit, as in 1h30. */
function parseDuration(text: string): number | undefined {
  if (!/^(\d+(\.\d+)?\s*\p{L}+\s*)+(\d+)?$/u.test(text)) return undefined
  let total = 0
  let previous = 0
  for (const [, number, name] of text.matchAll(/(\d+(?:\.\d+)?)\s*(\p{L}*)/gu)) {
    const unit = name ? findUnit(DURATIONS, name) : DURATIONS[previous - 1]
    if (!unit) return undefined
    previous = DURATIONS.indexOf(unit)
    total += Number(number) * unit[2]
  }
  return total
}

function findUnit(units: Unit[], name: string): Unit | undefined {
  return units.find(([main, aliases]) => main === name || aliases.includes(name))
}

function rows(units: Unit[], value: number, suffix = ''): Row[] {
  return units.map(([name, , factor]) => ({ label: name + suffix, value: format(value / factor) }))
}

/** Plain digits, ready to paste: no thousands separator, no exponent, no floating-point noise. */
function format(value: number): string {
  if (Number.isInteger(value)) return BigInt(value).toString()
  return value.toLocaleString('en-US', { useGrouping: false, maximumSignificantDigits: 12 })
}

function readable(seconds: number): string {
  let rest = seconds
  const parts: string[] = []
  for (const [name, , factor] of [DURATIONS[6], DURATIONS[5], DURATIONS[4]]) {
    const count = Math.floor(rest / factor)
    if (count > 0) parts.push(`${count} ${name}`)
    rest -= count * factor
  }
  if (rest > 0 || parts.length === 0) parts.push(`${format(rest)} s`)
  return parts.join(' ')
}
