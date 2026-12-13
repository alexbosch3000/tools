// Chiron, which no analytical theory covers: interpolation in a table of JPL Horizons positions (scripts/chiron-table.mjs).
import table from './data/chiron.json'

const DAY_MS = 86400000

/** Cumulative sums of the stored differences: unwrapped longitudes and latitudes, degrees. */
function decode(deltas: readonly number[]): Float64Array {
  const values = new Float64Array(deltas.length)
  let sum = 0
  deltas.forEach((d, i) => {
    sum += d
    values[i] = sum * table.unit
  })
  return values
}

let decoded: { lon: Float64Array; lat: Float64Array } | null = null
const rows = () => (decoded ??= { lon: decode(table.lon), lat: decode(table.lat) })

const stepMs = table.stepDays * DAY_MS
/** Instants the table covers with two rows on each side, as the interpolation needs. */
export const CHIRON_RANGE = { fromMs: table.startMs + stepMs, toMs: table.startMs + (table.lon.length - 3) * stepMs }

/** Value and derivative (per row) of the cubic through four consecutive rows, at `u` in [0, 1] between the middle two. */
function cubic(values: Float64Array, i: number, u: number): { value: number; slope: number } {
  const [p0, p1, p2, p3] = [values[i - 1], values[i], values[i + 1], values[i + 2]]
  // Lagrange polynomial through the rows at -1, 0, 1, 2.
  const value = (-u * (u - 1) * (u - 2) / 6) * p0 + ((u + 1) * (u - 1) * (u - 2) / 2) * p1
    + (-(u + 1) * u * (u - 2) / 2) * p2 + ((u + 1) * u * (u - 1) / 6) * p3
  const slope = (-(3 * u * u - 6 * u + 2) / 6) * p0 + ((3 * u * u - 4 * u - 1) / 2) * p1
    + (-(3 * u * u - 2 * u - 2) / 2) * p2 + ((3 * u * u - 1) / 6) * p3
  return { value, slope }
}

/**
 * Geocentric apparent position of Chiron on the ecliptic of date: longitude and latitude in degrees,
 * speed in degrees per day. NaN outside the table (1900 to 2030 with margins).
 */
export function chironAt(utcMs: number): { lon: number; lat: number; speed: number } {
  if (!(utcMs >= CHIRON_RANGE.fromMs && utcMs <= CHIRON_RANGE.toMs)) return { lon: NaN, lat: NaN, speed: NaN }
  const position = (utcMs - table.startMs) / stepMs
  const i = Math.floor(position)
  const u = position - i
  const { lon, lat } = rows()
  const longitude = cubic(lon, i, u)
  return {
    lon: ((longitude.value % 360) + 360) % 360,
    lat: cubic(lat, i, u).value,
    speed: longitude.slope / table.stepDays,
  }
}
