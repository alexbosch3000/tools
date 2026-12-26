// Time scans: how a chart changes when the birth time shifts, and dated events (ingresses, stations, transits).
import { diff180, signOf } from './angles'
import type { Chart, GeoPlace } from './chart'
import { planetLongitudeAt, siderealFrame } from './ephemeris'
import { computeHouses, houseOf, localSiderealDegrees } from './houses'
import { ASPECTS, PLANET_IDS, type AspectId, type HouseSystem, type PlanetId } from './zodiac'

const MINUTE = 60000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Linear interpolation of planet longitudes between coarse samples, safe across 0 Aries. */
class LongitudeTrack {
  private readonly samples: Map<PlanetId, number[]>

  constructor(private readonly from: number, private readonly step: number, count: number, ids: readonly PlanetId[]) {
    this.samples = new Map(ids.map((id) => [id, Array.from({ length: count + 1 }, (_, i) => planetLongitudeAt(id, from + i * step))]))
  }

  at(id: PlanetId, utcMs: number): number {
    const values = this.samples.get(id)!
    const x = Math.min(Math.max((utcMs - this.from) / this.step, 0), values.length - 1)
    const i = Math.min(Math.floor(x), values.length - 2)
    return values[i] + diff180(values[i], values[i + 1]) * (x - i)
  }
}

export interface Segment {
  fromMs: number
  toMs: number
  /** Sign index (0-11) or house number (1-12). */
  value: number
}

export interface SensitivityRow {
  id: 'asc' | 'mc' | PlanetId
  kind: 'sign' | 'house'
  segments: Segment[]
}

/** Splits [from, to] into constant segments of `valueAt`, with boundaries refined to `precision` ms. */
function segmentize(from: number, to: number, step: number, precision: number, valueAt: (t: number) => number): Segment[] {
  const segments: Segment[] = []
  let start = from
  let current = valueAt(from)
  for (let t = from + step; t <= to + 1e-6; t += step) {
    const value = valueAt(Math.min(t, to))
    if (value === current) continue
    let lo = t - step
    let hi = Math.min(t, to)
    while (hi - lo > precision) {
      const mid = (lo + hi) / 2
      if (valueAt(mid) === current) lo = mid
      else hi = mid
    }
    segments.push({ fromMs: start, toMs: hi, value: current })
    start = hi
    current = value
  }
  segments.push({ fromMs: start, toMs: to, value: current })
  return segments
}

/**
 * How the Ascendant, the Midheaven, the Moon's sign and the house of every planet change when the
 * birth time moves within ±`rangeMs`: the chart is recast at each instant for the same place.
 */
export function birthTimeSensitivity(
  birthMs: number, place: GeoPlace, system: HouseSystem, rangeMs: number,
): SensitivityRow[] {
  const from = birthMs - rangeMs
  const to = birthMs + rangeMs
  const coarse = 20 * MINUTE
  const track = new LongitudeTrack(from, coarse, Math.ceil((to - from) / coarse), PLANET_IDS)
  const cache = new Map<number, number[]>()
  const cuspsAt = (t: number) => {
    const key = Math.round(t / 1000)
    let cusps = cache.get(key)
    if (!cusps) {
      const frame = siderealFrame(t)
      const h = computeHouses(system, localSiderealDegrees(frame.gast, place.lon), place.lat, frame.obliquity)
      cusps = [...h.cusps, h.asc, h.mc]
      cache.set(key, cusps)
    }
    return cusps
  }
  const step = 2 * MINUTE
  const precision = 5000
  const rows: SensitivityRow[] = [
    { id: 'asc', kind: 'sign', segments: segmentize(from, to, step, precision, (t) => signOf(cuspsAt(t)[12])) },
    { id: 'mc', kind: 'sign', segments: segmentize(from, to, step, precision, (t) => signOf(cuspsAt(t)[13])) },
    { id: 'moon', kind: 'sign', segments: segmentize(from, to, step, precision, (t) => signOf(track.at('moon', t))) },
  ]
  for (const id of PLANET_IDS) {
    rows.push({
      id, kind: 'house',
      segments: segmentize(from, to, step, precision, (t) => houseOf(track.at(id, t), cuspsAt(t).slice(0, 12))),
    })
  }
  return rows
}

export type EventKind = 'ingress' | 'station' | 'angle' | 'house' | 'aspect'

/** How finely the time of an event is known, hence how it is written. */
export type EventPrecision = 'minute' | 'hour' | 'day'

export interface SkyEvent {
  utcMs: number
  precision: EventPrecision
  kind: EventKind
  body: PlanetId | 'asc' | 'mc'
  /** New sign (ingress, angle) or natal house entered (house). */
  value?: number
  /** Station: the planet turns retrograde (true) or direct (false). */
  retrograde?: boolean
  aspect?: AspectId
  /** Natal point aspected by a transit. */
  target?: string
}

/** Largest gap in longitude from the Swiss Ephemeris, arc minutes, over 3,000 instants from 1900 to 2030. */
const LONGITUDE_GAP: Readonly<Record<PlanetId, number>> = {
  sun: 0.03, moon: 0.09, mercury: 0.14, venus: 0.33, mars: 0.14, jupiter: 0.16, saturn: 0.19, uranus: 0.21, neptune: 0.31, pluto: 0.06,
}

/**
 * Precision of the moment a body crosses a longitude: the time it takes to cover its gap at its speed, in
 * degrees per day. The Moon needs seconds, Neptune hours, and any planet close to a station up to a day.
 */
export function crossingPrecision(body: PlanetId, speed: number): EventPrecision {
  const gapMs = (LONGITUDE_GAP[body] / 60 / Math.abs(speed)) * DAY
  if (gapMs <= 10 * MINUTE) return 'minute'
  return gapMs <= HOUR ? 'hour' : 'day'
}

export interface EventOptions {
  place: GeoPlace
  system: HouseSystem
  bodies: readonly PlanetId[]
  /** Angles of the moving chart change sign: only meaningful over a few days. */
  angles: boolean
  /** Natal chart for transits: house entries and exact aspects to natal points. */
  natal?: Chart
  aspects: readonly AspectId[]
  /** Natal points to test for transit aspects (planet ids, `asc`, `mc`). */
  natalTargets?: readonly string[]
}

/** Sampling step per body, short enough not to miss a sign change or a station. */
function stepFor(id: PlanetId): number {
  if (id === 'moon') return 2 * HOUR
  if (id === 'sun' || id === 'mercury' || id === 'venus' || id === 'mars') return 12 * HOUR
  return 2 * DAY
}

/** Lists the events between two instants, sorted by time. */
export function findEvents(fromMs: number, toMs: number, options: EventOptions): SkyEvent[] {
  const events: SkyEvent[] = []
  const natal = options.natal
  for (const id of options.bodies) {
    const step = stepFor(id)
    // Every scan below samples the same grid: memoize the longitudes.
    const memo = new Map<number, number>()
    const lon = (t: number) => {
      let value = memo.get(t)
      if (value === undefined) {
        value = planetLongitudeAt(id, t)
        memo.set(t, value)
      }
      return value
    }
    const precision = MINUTE / 2
    const speedAt = (t: number) => diff180(lon(t - 6 * HOUR), lon(t + 6 * HOUR)) * 2
    const crossing = (t: number) => ({ utcMs: t, precision: crossingPrecision(id, speedAt(t)) })

    for (const s of segmentize(fromMs, toMs, step, precision, (t) => signOf(lon(t))).slice(1)) {
      events.push({ ...crossing(s.fromMs), kind: 'ingress', body: id, value: s.value })
    }

    if (id !== 'sun' && id !== 'moon') {
      const speedSign = (t: number) => (speedAt(t) < 0 ? 1 : 0)
      for (const s of segmentize(fromMs, toMs, step, 5 * MINUTE, speedSign).slice(1)) {
        events.push({ utcMs: s.fromMs, precision: 'hour', kind: 'station', body: id, retrograde: s.value === 1 })
      }
    }

    if (!natal) continue
    for (const s of segmentize(fromMs, toMs, step, precision, (t) => houseOf(lon(t), natal.houses.cusps)).slice(1)) {
      events.push({ ...crossing(s.fromMs), kind: 'house', body: id, value: s.value })
    }
    for (const target of options.natalTargets ?? []) {
      const natalLon = target === 'asc' ? natal.houses.asc : target === 'mc' ? natal.houses.mc
        : natal.points[target as PlanetId]?.lon
      if (natalLon === undefined || target === id) continue
      for (const info of ASPECTS) {
        if (!options.aspects.includes(info.id)) continue
        const goals = info.angle === 0 || info.angle === 180 ? [natalLon + info.angle] : [natalLon + info.angle, natalLon - info.angle]
        for (const goal of goals) {
          const side = (t: number) => (diff180(goal, lon(t)) < 0 ? 0 : 1)
          for (const s of segmentize(fromMs, toMs, step, precision, side).slice(1)) {
            // The side also flips half a circle away from the goal: only a small gap is an exact aspect.
            if (Math.abs(diff180(goal, lon(s.fromMs))) < 1) {
              events.push({ ...crossing(s.fromMs), kind: 'aspect', body: id, aspect: info.id, target })
            }
          }
        }
      }
    }
  }

  if (options.angles) {
    const angle = (t: number, index: 0 | 1) => {
      const frame = siderealFrame(t)
      const h = computeHouses(options.system, localSiderealDegrees(frame.gast, options.place.lon), options.place.lat, frame.obliquity)
      return index === 0 ? h.asc : h.mc
    }
    for (const [body, index] of [['asc', 0], ['mc', 1]] as const) {
      for (const s of segmentize(fromMs, toMs, 10 * MINUTE, 10000, (t) => signOf(angle(t, index))).slice(1)) {
        events.push({ utcMs: s.fromMs, precision: 'minute', kind: 'angle', body, value: s.value })
      }
    }
  }
  return events.sort((a, b) => a.utcMs - b.utcMs)
}

/** Longitudes of a body sampled over a window, for the ephemeris chart. */
export function sampleLongitudes(id: PlanetId, fromMs: number, toMs: number, count: number): { t: number; lon: number }[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = fromMs + ((toMs - fromMs) * i) / count
    return { t, lon: planetLongitudeAt(id, t) }
  })
}

/** Signed arc the body travelled over a window, to tell a full lap from a back-and-forth. */
export function travelled(samples: readonly { lon: number }[]): number {
  let total = 0
  for (let i = 1; i < samples.length; i++) total += diff180(samples[i - 1].lon, samples[i].lon)
  return total
}

