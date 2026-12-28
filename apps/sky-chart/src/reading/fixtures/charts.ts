// Charts for the tests of the reading: the example of the application, simulated births, and charts whose only aspects are those of the test.
import { norm360, signOf } from '../../astro/angles'
import { computeChart, DEFAULT_SETTINGS, type Chart } from '../../astro/chart'
import { houseOf } from '../../astro/houses'
import { BODY_IDS, type BodyId } from '../../astro/zodiac'
import { DEFAULT_CONFIG } from '../../dominance/config'
import { readChart, type Reading } from '../reading'

export const chartAt = (utc: string, place = { lat: 48.8534, lon: 2.3488 }) => computeChart(Date.parse(utc), place, DEFAULT_SETTINGS)

/** Paris, 1 January 2000 at noon: the example that the application opens. */
export const SAMPLE = chartAt('2000-01-01T11:00:00Z')

export const read = (chart: Chart, timeUnknown = false): Reading => readChart(chart, { timeUnknown, profile: DEFAULT_CONFIG })

/** Births spread over ninety years and over latitudes 45° S to 55° N, the same at each run. */
export function simulatedCharts(count: number): Chart[] {
  let seed = 7
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  return Array.from({ length: count }, () => {
    const utc = Date.UTC(1930, 0, 1) + random() * 90 * 365.25 * 864e5
    return computeChart(utc, { lat: -45 + random() * 100, lon: -180 + random() * 360 }, DEFAULT_SETTINGS)
  })
}

/** Distance between two neighbours of a quiet chart, counted within a sign. */
const STEP = 1.85

/**
 * A chart without any aspect but those between the given longitudes: orbs are a tenth of the table, at most 1°, and every
 * other point stands at its own degree of a sign. Houses are equal from the Ascendant.
 */
export function quietChart(longitudes: Partial<Record<BodyId | 'asc' | 'mc', number>>): Chart {
  const ids = [...BODY_IDS, 'asc', 'mc'] as const
  const taken = ids.flatMap((id) => (longitudes[id] === undefined ? [] : [longitudes[id] % 30]))
  const isFree = (degree: number) => taken.every((other) => Math.min(Math.abs(degree - other), 30 - Math.abs(degree - other)) > 1)
  const free = Array.from({ length: 16 }, (_, i) => i * STEP).filter(isFree)
  const lon = Object.fromEntries(ids.map((id, i) => {
    if (longitudes[id] !== undefined) return [id, longitudes[id]]
    const degree = free.shift()
    if (degree === undefined) throw new Error('Too many longitudes given for a quiet chart')
    return [id, (i * 150 + degree) % 360]
  })) as Record<BodyId | 'asc' | 'mc', number>
  const cusps = Array.from({ length: 12 }, (_, i) => norm360(lon.asc + i * 30))
  const points = Object.fromEntries(BODY_IDS.map((id) =>
    [id, { ...SAMPLE.points[id], lon: lon[id], sign: signOf(lon[id]), house: houseOf(lon[id], cusps) }])) as Chart['points']
  return { ...SAMPLE, settings: { ...DEFAULT_SETTINGS, orbFactor: 0.1 }, houses: { ...SAMPLE.houses, asc: lon.asc, mc: lon.mc, cusps }, points }
}
