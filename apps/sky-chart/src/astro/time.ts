// Local civil time to UTC with historical time zones (IANA database), manual offsets or local mean time.
import zoneHistory from './data/zone-history.json'

export const MIN_DATE = '1900-01-01'
export const MAX_DATE = '2030-12-31'
/** Supported range in UTC milliseconds, one day of margin on each side for extreme time zones. */
export const MIN_UTC_MS = Date.UTC(1899, 11, 31, 0, 0)
export const MAX_UTC_MS = Date.UTC(2031, 0, 1, 23, 59)

export interface LocalDateTime {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

export type ZoneMode =
  | { kind: 'iana'; zone: string }
  | { kind: 'offset'; minutes: number }
  | { kind: 'lmt' }

export interface ResolvedTime {
  utcMs: number
  /** Offset from UTC in minutes (local = UTC + offset); fractional for local mean time. */
  offsetMinutes: number
  /** Several instants match the wall-clock time (end of daylight saving time). */
  ambiguous: boolean
  /** The wall-clock time was skipped (start of daylight saving time); the instant after the gap is used. */
  skipped: boolean
}

export function parseLocalDateTime(date: string, time: string): LocalDateTime | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const t = /^(\d{2}):(\d{2})/.exec(time)
  if (!d || !t) return null
  const value = { year: +d[1], month: +d[2], day: +d[3], hour: +t[1], minute: +t[2] }
  const check = new Date(Date.UTC(value.year, value.month - 1, value.day))
  if (check.getUTCMonth() !== value.month - 1 || check.getUTCDate() !== value.day) return null
  if (value.hour > 23 || value.minute > 59) return null
  return value
}

export function isInRange(date: string): boolean {
  return date >= MIN_DATE && date <= MAX_DATE
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatterFor(zone: string): Intl.DateTimeFormat {
  let f = formatters.get(zone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    })
    formatters.set(zone, f)
  }
  return f
}

export function isValidZone(zone: string): boolean {
  try {
    formatterFor(zone)
    return true
  } catch {
    return false
  }
}

/** Wall-clock fields of an instant in a zone. */
function wallClock(utcMs: number, zone: string): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const parts: Record<string, number> = {}
  for (const p of formatterFor(zone).formatToParts(new Date(utcMs))) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value)
  }
  return { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour, minute: parts.minute, second: parts.second }
}

/** Changes of offset `[instant in seconds, seconds east of UTC]`, in order. */
type ZoneSteps = readonly (readonly [number, number])[]
const RECORDED_ZONES = zoneHistory.zones as unknown as Readonly<Record<string, ZoneSteps>>
const RECORDED_LINKS: Readonly<Record<string, string>> = zoneHistory.links

/**
 * Offset before 1970 of the zones that browsers merge with a neighbour, Stockholm with Berlin for example: they only
 * guarantee the time since 1970. Null for the other zones, on which browsers are right (scripts/zone-history.py).
 */
function recordedOffset(utcMs: number, zone: string): number | null {
  if (utcMs >= 0) return null
  const steps = RECORDED_ZONES[RECORDED_LINKS[zone] ?? zone]
  if (!steps) return null
  const step = steps.findLast(([from]) => from * 1000 <= utcMs) ?? steps[0]
  return step[1] / 60
}

/** Offset of a zone from UTC at an instant, in minutes, seconds included (e.g. 9.35 for Paris mean time). */
export function zoneOffsetMinutes(utcMs: number, zone: string): number {
  const recorded = recordedOffset(utcMs, zone)
  if (recorded !== null) return recorded
  const w = wallClock(utcMs, zone)
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second)
  const truncated = Math.floor(utcMs / 1000) * 1000
  return (asUtc - truncated) / 60000
}

const wallMs = (t: LocalDateTime) => Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute)

/** Converts a wall-clock time in an IANA zone to UTC, detecting daylight saving gaps and overlaps. */
export function zonedToUtc(local: LocalDateTime, zone: string): ResolvedTime {
  const naive = wallMs(local)
  const DAY = 86400000
  const offsets = new Set([zoneOffsetMinutes(naive - DAY, zone), zoneOffsetMinutes(naive, zone), zoneOffsetMinutes(naive + DAY, zone)])
  const matches: { utcMs: number; offset: number }[] = []
  for (const offset of offsets) {
    const candidate = naive - offset * 60000
    if (Math.abs(zoneOffsetMinutes(candidate, zone) - offset) < 1e-9) matches.push({ utcMs: candidate, offset })
  }
  matches.sort((a, b) => a.utcMs - b.utcMs)
  if (matches.length > 0) {
    const first = matches[0]
    return { utcMs: first.utcMs, offsetMinutes: first.offset, ambiguous: matches.length > 1, skipped: false }
  }
  // Inside a gap: the clock jumped forward, read the time with the offset in force before the jump.
  const before = zoneOffsetMinutes(naive - DAY, zone)
  const utcMs = naive - before * 60000
  return { utcMs, offsetMinutes: zoneOffsetMinutes(utcMs, zone), ambiguous: false, skipped: true }
}

/** Offset of local mean (solar) time: 4 minutes per degree of longitude east of Greenwich. */
export function localMeanTimeOffset(longitudeEast: number): number {
  return longitudeEast * 4
}

export function resolveLocalTime(local: LocalDateTime, mode: ZoneMode, longitudeEast: number): ResolvedTime {
  if (mode.kind === 'iana') return zonedToUtc(local, mode.zone)
  const offset = mode.kind === 'offset' ? mode.minutes : localMeanTimeOffset(longitudeEast)
  return { utcMs: wallMs(local) - offset * 60000, offsetMinutes: offset, ambiguous: false, skipped: false }
}

/** Offset in force at an instant, for displaying a moment other than the birth in local time. */
export function offsetAt(utcMs: number, mode: ZoneMode, longitudeEast: number): number {
  if (mode.kind === 'iana') return zoneOffsetMinutes(utcMs, mode.zone)
  return mode.kind === 'offset' ? mode.minutes : localMeanTimeOffset(longitudeEast)
}

export function clampUtc(utcMs: number): number {
  return Math.min(MAX_UTC_MS, Math.max(MIN_UTC_MS, utcMs))
}

/** `UTC+01:00`, `UTC-03:30`, `UTC+00:09:21` (seconds only when present). */
export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+'
  const totalSeconds = Math.round(Math.abs(minutes) * 60)
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  const base = `UTC${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  return s ? `${base}:${String(s).padStart(2, '0')}` : base
}

/** Parses `+2`, `-3:30`, `+05:45` into minutes; null when invalid or beyond ±14 hours. */
export function parseOffset(text: string): number | null {
  const m = /^\s*([+-])?\s*(\d{1,2})(?::?(\d{2}))?\s*$/.exec(text)
  if (!m) return null
  const minutes = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0))
  return Math.abs(minutes) <= 14 * 60 && Number(m[3] ?? 0) < 60 ? minutes : null
}

/** Wall-clock date and time of an instant shifted by an offset, as `YYYY-MM-DD` and `HH:MM`. */
export function toLocalStrings(utcMs: number, offsetMinutes: number): { date: string; time: string } {
  const d = new Date(utcMs + offsetMinutes * 60000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    date: `${String(d.getUTCFullYear()).padStart(4, '0')}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
  }
}
