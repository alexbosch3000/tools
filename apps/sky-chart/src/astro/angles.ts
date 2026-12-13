// Angle helpers in degrees: trigonometry, normalisation, arcs and zodiac formatting.

export const RAD = Math.PI / 180

export const sind = (x: number) => Math.sin(x * RAD)
export const cosd = (x: number) => Math.cos(x * RAD)
export const tand = (x: number) => Math.tan(x * RAD)
export const asind = (x: number) => Math.asin(clamp(x, -1, 1)) / RAD
export const acosd = (x: number) => Math.acos(clamp(x, -1, 1)) / RAD
export const atand = (x: number) => Math.atan(x) / RAD
export const atan2d = (y: number, x: number) => Math.atan2(y, x) / RAD

export function clamp(x: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, x))
}

/** Angle in [0, 360). */
export function norm360(x: number): number {
  const y = x % 360
  return y < 0 ? y + 360 : y
}

/** Signed shortest difference `b - a`, in [-180, 180). */
export function diff180(a: number, b: number): number {
  const d = norm360(b - a)
  return d >= 180 ? d - 360 : d
}

/** Forward (counter-clockwise, increasing longitude) arc from `a` to `b`, in [0, 360). */
export function arc(a: number, b: number): number {
  return norm360(b - a)
}

/** Shortest angular distance between two longitudes, in [0, 180]. */
export function separation(a: number, b: number): number {
  return Math.abs(diff180(a, b))
}

/** Zodiac sign index (0 = Aries ... 11 = Pisces) of an ecliptic longitude. */
export function signOf(lon: number): number {
  return Math.floor(norm360(lon) / 30) % 12
}

export interface ZodiacPosition {
  sign: number
  degree: number
  minute: number
  second: number
}

/**
 * Splits a longitude into sign, degree, minute and second. Values are truncated, as in printed
 * ephemerides, so that 29°59'59.9" never rounds up into the next sign. Sites that round to the minute
 * can show one minute more: the seconds tell which.
 */
export function zodiacPosition(lon: number): ZodiacPosition {
  const totalSeconds = Math.floor(norm360(lon) * 3600 + 1e-6)
  const sign = Math.floor(totalSeconds / 108000) % 12
  const inSign = totalSeconds % 108000
  return { sign, degree: Math.floor(inSign / 3600), minute: Math.floor((inSign % 3600) / 60), second: inSign % 60 }
}

/** `12°05'` for a longitude, within its sign. */
export function formatDegreeInSign(lon: number): string {
  const { degree, minute } = zodiacPosition(lon)
  return `${degree}°${String(minute).padStart(2, '0')}'`
}

/** `12°05'37"` for a longitude, within its sign. */
export function formatDegreeInSignSeconds(lon: number): string {
  const { degree, minute, second } = zodiacPosition(lon)
  return `${degree}°${String(minute).padStart(2, '0')}'${String(second).padStart(2, '0')}"`
}

/** `48°51' N` style for a geographic coordinate. */
export function formatCoordinate(value: number, positive: string, negative: string): string {
  const abs = Math.abs(value)
  const totalMinutes = Math.round(abs * 60)
  return `${Math.floor(totalMinutes / 60)}°${String(totalMinutes % 60).padStart(2, '0')}' ${value < 0 ? negative : positive}`
}
