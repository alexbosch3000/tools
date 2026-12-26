// Conversions between an instant and the wall clock of an IANA time zone, from the browser's own zone data.
import { ToolError } from '../tool.ts'

const DAY_MS = 86_400_000

/** Offset from UTC in milliseconds, at that instant and in that zone. */
export function offsetAt(instant: number, zone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(instant)
  const field = (type: string) => Number(parts.find((part) => part.type === type)?.value)
  const wall = Date.UTC(
    field('year'), field('month') - 1, field('day'), field('hour'), field('minute'), field('second'),
  )
  return wall - Math.floor(instant / 1000) * 1000
}

/**
 * Instant at which the clock of the zone shows `wall`, given as if it were UTC.
 * A change of offset makes some wall times happen twice (`ambiguous`, the first one is returned) or never (error).
 */
export function wallToInstant(wall: number, zone: string): { instant: number; ambiguous: boolean } {
  const offsets = new Set([offsetAt(wall - DAY_MS, zone), offsetAt(wall + DAY_MS, zone)])
  const instants = [...offsets].map((offset) => wall - offset).filter((instant) => offsetAt(instant, zone) === wall - instant)
  if (instants.length === 0) {
    throw new ToolError(`Cette heure n'existe pas dans le fuseau ${zone} : l'horloge la saute au changement d'heure.`)
  }
  return { instant: Math.min(...instants), ambiguous: instants.length > 1 }
}

/** ISO 8601 with the offset of the zone, such as 2026-07-14T10:00:00+02:00. */
export function toZonedIso(instant: number, zone: string): string {
  const offset = offsetAt(instant, zone)
  const wall = new Date(instant + offset).toISOString().replace(/(\.000)?Z$/, '')
  if (zone === 'UTC') return `${wall}Z`
  const [hours, minutes, seconds] = new Date(Math.abs(offset)).toISOString().slice(11, 19).split(':')
  return `${wall}${offset < 0 ? '-' : '+'}${hours}:${minutes}${seconds === '00' ? '' : `:${seconds}`}`
}
