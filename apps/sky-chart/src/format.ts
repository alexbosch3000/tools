// French display formats for instants, positions and bodies.
import { formatDegreeInSign, formatDegreeInSignSeconds, zodiacPosition } from './astro/angles'
import type { ChartSettings } from './astro/chart'
import { BODIES, SIGNS, type BodyId } from './astro/zodiac'
import { formatOffset } from './astro/time'

const dateTime = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
})
const dateOnly = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
const dateLong = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
const timeOnly = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' })

/** Wall-clock date and time for an offset in minutes; the offset is applied before formatting in UTC. */
export function formatLocal(utcMs: number, offsetMinutes: number): string {
  return dateTime.format(new Date(utcMs + offsetMinutes * 60000))
}

export function formatLocalDate(utcMs: number, offsetMinutes: number, long = false): string {
  return (long ? dateLong : dateOnly).format(new Date(utcMs + offsetMinutes * 60000))
}

export function formatLocalTime(utcMs: number, offsetMinutes: number): string {
  return timeOnly.format(new Date(utcMs + offsetMinutes * 60000))
}

export function formatUtc(utcMs: number): string {
  return `${dateTime.format(new Date(utcMs))} UT`
}

export { formatOffset }

/** "12°05' ♌ Lion" */
export function formatPosition(lon: number, withName = true): string {
  const sign = SIGNS[zodiacPosition(lon).sign]
  return `${formatDegreeInSign(lon)} ${sign.glyph}${withName ? ` ${sign.name}` : ''}`
}

/** "12°05'37" ♌ Lion": to the second, for tables and details. */
export function formatPositionPrecise(lon: number, withName = true): string {
  const sign = SIGNS[zodiacPosition(lon).sign]
  return `${formatDegreeInSignSeconds(lon)} ${sign.glyph}${withName ? ` ${sign.name}` : ''}`
}

/** Name of a body with the variant the settings chose: "Nœud Nord vrai", "Lilith moyenne". */
export function pointName(id: string, settings: Pick<ChartSettings, 'nodeType' | 'lilithType'>): string {
  if (id === 'node') return settings.nodeType === 'mean' ? 'Nœud Nord moyen' : 'Nœud Nord vrai'
  if (id === 'lilith') return settings.lilithType === 'true' ? 'Lilith vraie' : 'Lilith moyenne'
  return bodyLabel(id)
}

export function signName(index: number): string {
  return SIGNS[index].name
}

export function bodyLabel(id: string): string {
  if (id === 'asc') return 'Ascendant'
  if (id === 'mc') return 'Milieu du Ciel'
  return BODIES[id as BodyId]?.name ?? id
}

export function bodyGlyph(id: string): string {
  if (id === 'asc') return 'AS'
  if (id === 'mc') return 'MC'
  return BODIES[id as BodyId]?.glyph ?? id
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

export function roman(house: number): string {
  return ROMAN[house - 1] ?? String(house)
}

const numberFormats = new Map<string, Intl.NumberFormat>()

/** French decimal notation with a fixed number of decimals; `signed` adds "+" to positive values. */
export function formatNumber(value: number, digits: number, signed = false): string {
  const key = `${digits}:${signed}`
  let format = numberFormats.get(key)
  if (!format) {
    format = new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: signed ? 'exceptZero' : 'auto',
    })
    numberFormats.set(key, format)
  }
  return format.format(value)
}

/** Distance in degrees and minutes, e.g. an orb: 2°07'. */
export function formatArc(value: number): string {
  const minutes = Math.round(Math.abs(value) * 60)
  return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, '0')}'`
}
