// Time travel model: step units, playback speeds and relative offsets from the birth moment.
import { clampUtc } from '../astro/time'

export type StepUnit = 'minute' | 'tenMinutes' | 'hour' | 'day' | 'week' | 'month' | 'year'

export const STEP_UNITS: readonly { id: StepUnit; label: string }[] = [
  { id: 'minute', label: '1 min' },
  { id: 'tenMinutes', label: '10 min' },
  { id: 'hour', label: '1 h' },
  { id: 'day', label: '1 jour' },
  { id: 'week', label: '1 sem.' },
  { id: 'month', label: '1 mois' },
  { id: 'year', label: '1 an' },
]

const MINUTE = 60000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Moves an instant by `count` units; months and years follow the calendar (UTC). */
export function shiftTime(utcMs: number, unit: StepUnit, count: number): number {
  const fixed: Partial<Record<StepUnit, number>> = { minute: MINUTE, tenMinutes: 10 * MINUTE, hour: HOUR, day: DAY, week: 7 * DAY }
  const size = fixed[unit]
  if (size !== undefined) return clampUtc(utcMs + count * size)
  const d = new Date(utcMs)
  const day = d.getUTCDate()
  if (unit === 'month') d.setUTCMonth(d.getUTCMonth() + count, 1)
  else d.setUTCFullYear(d.getUTCFullYear() + count, d.getUTCMonth(), 1)
  // Keep the day of month when it exists (31 January + 1 month = 28 or 29 February).
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, lastDay))
  return clampUtc(d.getTime())
}

/** Playback speeds: sky time elapsed per real second. */
export const SPEEDS: readonly { label: string; msPerSecond: number }[] = [
  { label: '1 min/s', msPerSecond: MINUTE },
  { label: '10 min/s', msPerSecond: 10 * MINUTE },
  { label: '1 h/s', msPerSecond: HOUR },
  { label: '6 h/s', msPerSecond: 6 * HOUR },
  { label: '1 jour/s', msPerSecond: DAY },
  { label: '1 sem./s', msPerSecond: 7 * DAY },
  { label: '1 mois/s', msPerSecond: 30.436875 * DAY },
  { label: '1 an/s', msPerSecond: 365.2425 * DAY },
]

/** "+2 h 15 min", "−3 j 4 h", "+1 an 2 mois", "naissance" for a zero offset. */
export function formatOffsetFromBirth(offsetMs: number): string {
  if (Math.abs(offsetMs) < 30000) return 'moment de naissance'
  const sign = offsetMs < 0 ? '−' : '+'
  let rest = Math.round(Math.abs(offsetMs) / MINUTE)
  const years = Math.floor(rest / (365.2425 * 1440))
  rest -= Math.round(years * 365.2425 * 1440)
  const months = Math.floor(rest / (30.436875 * 1440))
  if (years > 0) return `${sign}${years} an${years > 1 ? 's' : ''}${months > 0 ? ` ${months} mois` : ''}`
  const days = Math.floor(rest / 1440)
  const hours = Math.floor((rest % 1440) / 60)
  const minutes = rest % 60
  const parts: string[] = []
  if (days) parts.push(`${days} j`)
  if (hours) parts.push(`${hours} h`)
  if (minutes && days === 0) parts.push(`${minutes} min`)
  return `${sign}${parts.join(' ') || '0 min'}`
}
