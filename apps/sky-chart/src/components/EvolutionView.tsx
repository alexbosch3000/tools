// Evolution over time: birth time sensitivity, longitude chart with retrograde loops, and dated events.
import { useMemo, useState, type MouseEvent } from 'react'
import type { Chart, ChartSettings, GeoPlace } from '../astro/chart'
import { birthTimeSensitivity, findEvents, sampleLongitudes, type SensitivityRow, type SkyEvent } from '../astro/timeline'
import { diff180 } from '../astro/angles'
import { MAX_UTC_MS, MIN_UTC_MS } from '../astro/time'
import { ASPECTS, BODIES, ELEMENTS, PLANET_IDS, SIGNS, type BodyId, type PlanetId } from '../astro/zodiac'
import { LEVEL_ITEMS } from '../content/levels'
import { bodyGlyph, bodyLabel, formatLocal, formatLocalDate, formatLocalEvent, formatPosition, roman } from '../format'
import { formatOffsetFromBirth } from '../state/timeTravel'
import { LevelBadge, LevelKey } from './DataLevels'

interface Props {
  natal: Chart
  birthMs: number
  currentMs: number
  place: GeoPlace
  settings: ChartSettings
  bodies: readonly BodyId[]
  mode: 'recast' | 'transit'
  /** Offset from UTC used to display dates (time zone of the birth place). */
  offsetAt: (utcMs: number) => number
  onJump: (utcMs: number) => void
  /** Shows the whole chart recalculated for an instant, whatever the current mode. */
  onRecast: (utcMs: number) => void
}

const MINUTE = 60000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const SENSITIVITY_RANGES = [
  { label: '±30 min', ms: 30 * MINUTE }, { label: '±2 h', ms: 2 * HOUR }, { label: '±6 h', ms: 6 * HOUR }, { label: '±12 h', ms: 12 * HOUR },
]

function rowLabel(row: SensitivityRow): string {
  if (row.id === 'asc') return 'Ascendant'
  if (row.id === 'mc') return 'Milieu du Ciel'
  if (row.kind === 'sign') return `${BODIES[row.id].name} (signe)`
  return `${BODIES[row.id].name} (maison)`
}

function Sensitivity({ birthMs, currentMs, place, settings, offsetAt, onRecast }: Props) {
  const [rangeIndex, setRangeIndex] = useState(1)
  const range = SENSITIVITY_RANGES[rangeIndex].ms
  const rows = useMemo(
    () => birthTimeSensitivity(birthMs, place, settings.houseSystem, range),
    [birthMs, place, settings.houseSystem, range],
  )
  const width = 1000
  const labelWidth = 150
  const rowHeight = 22
  const top = 26
  const plot = width - labelWidth - 10
  const x = (t: number) => labelWidth + ((t - (birthMs - range)) / (2 * range)) * plot
  const height = top + rows.length * (rowHeight + 4) + 8
  const tickStep = range <= 30 * MINUTE ? 10 * MINUTE : range <= 2 * HOUR ? 30 * MINUTE : range <= 6 * HOUR ? HOUR : 3 * HOUR
  const ticks: number[] = []
  for (let t = -range; t <= range; t += tickStep) ticks.push(t)

  const asc = rows[0].segments
  const here = asc.find((s) => s.fromMs <= birthMs && birthMs < s.toMs) ?? asc[0]
  const before = asc[asc.indexOf(here) - 1]
  const after = asc[asc.indexOf(here) + 1]
  const valueAt = (row: SensitivityRow, t: number) => row.segments.find((s) => s.fromMs <= t && t <= s.toMs)?.value
  const margin = Math.min(20 * MINUTE, range)
  const uniqueShifts = rows
    .filter((r) => r.kind === 'house')
    .filter((r) => valueAt(r, birthMs - margin) !== valueAt(r, birthMs) || valueAt(r, birthMs + margin) !== valueAt(r, birthMs))
    .map((r) => r.id)

  const click = (e: MouseEvent<SVGSVGElement>) => {
    const svg = e.currentTarget
    const rect = svg.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * width
    if (px < labelWidth) return
    onRecast(birthMs - range + ((px - labelWidth) / plot) * 2 * range)
  }

  return (
    <section className="panel card">
      <header className="card__header">
        <h3>Sensibilité à l’heure de naissance</h3>
        <LevelBadge level={2} />
        <div className="segmented" role="group" aria-label="Étendue">
          {SENSITIVITY_RANGES.map((r, i) => (
            <button key={r.label} type="button" aria-pressed={i === rangeIndex} onClick={() => setRangeIndex(i)}>{r.label}</button>
          ))}
        </div>
      </header>
      <p className="card__lead">
        Ascendant en <strong>{SIGNS[here.value].name}</strong>
        {before ? <> ; il était en {SIGNS[before.value].name} si la naissance a eu lieu plus de <strong>{formatOffsetFromBirth(birthMs - here.fromMs).slice(1)}</strong> plus tôt</> : null}
        {after ? <> ; il passe en {SIGNS[after.value].name} <strong>{formatOffsetFromBirth(here.toMs - birthMs).slice(1)}</strong> plus tard</> : null}.
        {uniqueShifts.length > 0 && <> À ±20 min, changent de maison : {uniqueShifts.map((id) => bodyLabel(id)).join(', ')}.</>}
      </p>
      <div className="chart-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} className="timeline-chart" onClick={click} role="img"
          aria-label="Signe de l’Ascendant, du Milieu du Ciel et de la Lune, et maison de chaque planète selon l’heure de naissance">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(birthMs + t)} x2={x(birthMs + t)} y1={top - 6} y2={height - 6} className="grid-line" />
              <text x={x(birthMs + t)} y={top - 10} className="axis-label" textAnchor="middle">{t === 0 ? 'naissance' : formatOffsetFromBirth(t).replace(' min', '′').replace(' h', 'h')}</text>
            </g>
          ))}
          {rows.map((row, i) => {
            const y = top + i * (rowHeight + 4)
            return (
              <g key={`${row.id}-${row.kind}`}>
                <text x={labelWidth - 8} y={y + rowHeight / 2 + 4} className="row-label" textAnchor="end">{rowLabel(row)}</text>
                {row.segments.map((s, k) => {
                  const x1 = x(s.fromMs) + (k ? 1 : 0)
                  const w = Math.max(0, x(s.toMs) - x(s.fromMs) - (k ? 1 : 0) - 1)
                  const fill = row.kind === 'sign' ? ELEMENTS[SIGNS[s.value].element].color : s.value % 2 ? '#2b3c58' : '#3a5078'
                  const label = row.kind === 'sign' ? `${SIGNS[s.value].glyph} ${SIGNS[s.value].name}` : roman(s.value)
                  return (
                    <g key={k}>
                      <rect x={x1} y={y} width={w} height={rowHeight} rx={3} fill={fill} opacity={row.kind === 'sign' ? 0.75 : 1}>
                        <title>{`${rowLabel(row)} : ${label}, de ${formatLocal(s.fromMs, offsetAt(s.fromMs))} à ${formatLocal(s.toMs, offsetAt(s.toMs))}`}</title>
                      </rect>
                      {w > label.length * 7 && <text x={x1 + w / 2} y={y + rowHeight / 2 + 4} className="segment-label" textAnchor="middle">{label}</text>}
                    </g>
                  )
                })}
              </g>
            )
          })}
          {Math.abs(currentMs - birthMs) <= range && (
            <line x1={x(currentMs)} x2={x(currentMs)} y1={top - 4} y2={height - 4} className="now-line" />
          )}
          <line x1={x(birthMs)} x2={x(birthMs)} y1={top - 4} y2={height - 4} className="birth-line" />
        </svg>
      </div>
      <p className="card__note">Cliquer dans le graphique pour afficher le thème à cette heure (mode « thème recalculé »).</p>
    </section>
  )
}

const WINDOWS = [
  { label: '±7 j', ms: 7 * DAY }, { label: '±1 mois', ms: 30 * DAY }, { label: '±6 mois', ms: 182 * DAY },
  { label: '±1 an', ms: 365 * DAY }, { label: '±5 ans', ms: 5 * 365 * DAY }, { label: '±20 ans', ms: 20 * 365 * DAY },
]

function Ephemeris({ birthMs, currentMs, bodies, offsetAt, onJump }: Props) {
  const [windowIndex, setWindowIndex] = useState(3)
  const [hoverMs, setHoverMs] = useState<number | null>(null)
  const span = WINDOWS[windowIndex].ms
  const from = Math.max(MIN_UTC_MS, currentMs - span)
  const to = Math.min(MAX_UTC_MS, currentMs + span)
  const planets = useMemo(() => PLANET_IDS.filter((id) => bodies.includes(id) && (id !== 'moon' || span <= 30 * DAY)), [bodies, span])
  const series = useMemo(
    () => planets.map((id) => ({ id, samples: sampleLongitudes(id, from, to, id === 'moon' ? 360 : 240) })),
    [planets, from, to],
  )
  const width = 1000
  const height = 380
  const left = 34
  const right = 30
  const top = 10
  const bottom = 26
  const x = (t: number) => left + ((t - from) / (to - from)) * (width - left - right)
  const y = (lon: number) => top + (1 - lon / 360) * (height - top - bottom)
  const tickCount = 6
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => from + ((to - from) * i) / tickCount)

  const paths = series.map(({ id, samples }) => {
    let d = ''
    const retro: string[] = []
    samples.forEach((s, i) => {
      const prev = samples[i - 1]
      const jump = prev && Math.abs(s.lon - prev.lon) > 180
      d += `${i === 0 || jump ? 'M' : 'L'}${x(s.t).toFixed(1)},${y(s.lon).toFixed(1)}`
      if (prev && !jump && diff180(prev.lon, s.lon) < 0 && id !== 'sun' && id !== 'moon') {
        retro.push(`M${x(prev.t).toFixed(1)},${y(prev.lon).toFixed(1)}L${x(s.t).toFixed(1)},${y(s.lon).toFixed(1)}`)
      }
    })
    return { id, d, retro: retro.join('') }
  })

  const move = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * width
    if (px < left || px > width - right) { setHoverMs(null); return }
    setHoverMs(from + ((px - left) / (width - left - right)) * (to - from))
  }
  const hoverValues = hoverMs === null ? [] : series.map(({ id, samples }) => {
    const i = Math.round(((hoverMs - from) / (to - from)) * (samples.length - 1))
    return { id, lon: samples[Math.max(0, Math.min(samples.length - 1, i))].lon }
  })

  return (
    <section className="panel card">
      <header className="card__header">
        <h3>Longitudes dans le temps</h3>
        <LevelBadge level={1} />
        <div className="segmented" role="group" aria-label="Fenêtre">
          {WINDOWS.map((w, i) => (
            <button key={w.label} type="button" aria-pressed={i === windowIndex} onClick={() => setWindowIndex(i)}>{w.label}</button>
          ))}
        </div>
      </header>
      <p className="card__lead">
        Chaque courbe suit la longitude d’une planète autour du moment affiché. Les boucles épaissies sont les rétrogradations.
        {span > 30 * DAY && ' La Lune, trop rapide à cette échelle, est masquée.'}
      </p>
      <div className="chart-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} className="ephemeris-chart" onMouseMove={move} onMouseLeave={() => setHoverMs(null)}
          onClick={() => hoverMs !== null && onJump(hoverMs)} role="img" aria-label="Longitude écliptique des planètes en fonction du temps">
          {SIGNS.map((sign, i) => (
            <g key={sign.id}>
              <rect x={left} y={y((i + 1) * 30)} width={width - left - right} height={y(i * 30) - y((i + 1) * 30)} className={i % 2 ? 'band band--odd' : 'band'} />
              <text x={left - 6} y={y(i * 30 + 15) + 4} className="axis-glyph" textAnchor="end" fill={ELEMENTS[sign.element].color}>{sign.glyph}</text>
            </g>
          ))}
          {ticks.map((t, i) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={top} y2={height - bottom} className="grid-line" />
              <text x={x(t)} y={height - 8} className="axis-label" textAnchor={i === 0 ? 'start' : i === tickCount ? 'end' : 'middle'}>
                {formatLocalDate(t, offsetAt(t))}
              </text>
            </g>
          ))}
          {paths.map((p) => (
            <g key={p.id}>
              <path d={p.retro} className="ephemeris-chart__retro" stroke={BODIES[p.id].color} />
              <path d={p.d} className="ephemeris-chart__line" stroke={BODIES[p.id].color} />
            </g>
          ))}
          {series.map(({ id, samples }) => {
            const last = samples[samples.length - 1]
            return <text key={id} x={width - right + 4} y={y(last.lon) + 4} className="end-label" fill={BODIES[id].color}>{BODIES[id].glyph}</text>
          })}
          {birthMs >= from && birthMs <= to && <line x1={x(birthMs)} x2={x(birthMs)} y1={top} y2={height - bottom} className="birth-line" />}
          <line x1={x(currentMs)} x2={x(currentMs)} y1={top} y2={height - bottom} className="now-line" />
          {hoverMs !== null && <line x1={x(hoverMs)} x2={x(hoverMs)} y1={top} y2={height - bottom} className="crosshair" />}
        </svg>
      </div>
      <ul className="legend" aria-label="Légende">
        {planets.map((id) => <li key={id}><span className="legend__swatch" style={{ background: BODIES[id].color }} />{BODIES[id].glyph} {BODIES[id].name}</li>)}
        <li><span className="legend__line legend__line--now" />Moment affiché</li>
        <li><span className="legend__line legend__line--birth" />Naissance</li>
      </ul>
      {hoverMs !== null && (
        <div className="hover-readout" aria-live="polite">
          <strong>{formatLocal(hoverMs, offsetAt(hoverMs))}</strong>
          {hoverValues.map((v) => <span key={v.id}>{BODIES[v.id].glyph} {formatPosition(v.lon, false)}</span>)}
        </div>
      )}
    </section>
  )
}

const EVENT_WINDOWS = [
  { label: '±1 jour', ms: DAY }, { label: '±7 jours', ms: 7 * DAY }, { label: '±30 jours', ms: 30 * DAY }, { label: '±1 an', ms: 365 * DAY },
]
const KIND_LABELS: Record<SkyEvent['kind'], string> = {
  ingress: 'Changements de signe', station: 'Stations', angle: 'Angles', house: 'Entrées en maison', aspect: 'Aspects exacts',
}

function describe(e: SkyEvent): string {
  const who = e.body === 'asc' ? 'L’Ascendant' : e.body === 'mc' ? 'Le Milieu du Ciel' : `${BODIES[e.body].glyph} ${BODIES[e.body].name}`
  switch (e.kind) {
    case 'ingress':
    case 'angle':
      return `${who} entre en ${SIGNS[e.value!].glyph} ${SIGNS[e.value!].name}`
    case 'station':
      return `${who} ${e.retrograde ? 'devient rétrograde' : 'reprend son mouvement direct'}`
    case 'house':
      return `${who} entre en maison natale ${roman(e.value!)}`
    case 'aspect': {
      const info = ASPECTS.find((a) => a.id === e.aspect)!
      return `${who} ${info.glyph} ${info.name.toLowerCase()} ${bodyGlyph(e.target!)} ${bodyLabel(e.target!)} natal`
    }
  }
}

function Events({ natal, currentMs, place, settings, bodies, mode, offsetAt, onJump }: Props) {
  const [windowIndex, setWindowIndex] = useState(1)
  const [hidden, setHidden] = useState<Set<SkyEvent['kind']>>(new Set())
  const span = EVENT_WINDOWS[windowIndex].ms
  const from = Math.max(MIN_UTC_MS, currentMs - span)
  const to = Math.min(MAX_UTC_MS, currentMs + span)
  const planets = useMemo(
    () => PLANET_IDS.filter((id): id is PlanetId => bodies.includes(id) && (id !== 'moon' || span <= 30 * DAY)),
    [bodies, span],
  )
  const events = useMemo(() => findEvents(from, to, {
    place, system: settings.houseSystem, bodies: planets, angles: mode === 'recast' && span <= DAY,
    natal: mode === 'transit' ? natal : undefined,
    aspects: settings.aspects.filter((a) => ASPECTS.find((x) => x.id === a)?.major),
    natalTargets: [...PLANET_IDS, 'asc', 'mc'],
  }), [from, to, place, settings, planets, mode, natal, span])
  const kinds = [...new Set(events.map((e) => e.kind))]
  const shown = events.filter((e) => !hidden.has(e.kind)).slice(0, 400)
  const toggle = (kind: SkyEvent['kind']) => setHidden((h) => {
    const next = new Set(h)
    if (next.has(kind)) next.delete(kind)
    else next.add(kind)
    return next
  })

  return (
    <section className="panel card">
      <header className="card__header">
        <h3>Événements autour du moment affiché</h3>
        <div className="segmented" role="group" aria-label="Fenêtre">
          {EVENT_WINDOWS.map((w, i) => (
            <button key={w.label} type="button" aria-pressed={i === windowIndex} onClick={() => setWindowIndex(i)}>{w.label}</button>
          ))}
        </div>
      </header>
      <p className="card__lead">
        {mode === 'transit'
          ? 'Mode transits : changements de signe, stations, entrées des planètes dans les maisons natales et aspects exacts aux points natals.'
          : 'Mode thème recalculé : changements de signe et stations ; sur ±1 jour, changements de signe de l’Ascendant et du MC.'}
        {' '}Plus l’astre est lent, moins l’instant est précis : l’heure est alors arrondie (« vers 14 h »), ou seule la date est donnée.
      </p>
      <LevelKey items={LEVEL_ITEMS.events} />
      <div className="chips" role="group" aria-label="Types d’événements">
        {kinds.map((k) => (
          <button key={k} type="button" className="chip" aria-pressed={!hidden.has(k)} onClick={() => toggle(k)}>
            {KIND_LABELS[k]} ({events.filter((e) => e.kind === k).length})
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="muted">Aucun événement dans cette fenêtre.</p> : (
        <ol className="events">
          {shown.map((e, i) => (
            <li key={i} className={`events__item events__item--${e.kind}${e.utcMs < currentMs ? ' is-past' : ''}`}>
              <button type="button" onClick={() => onJump(e.utcMs)} title="Afficher ce moment">
                <time dateTime={new Date(e.utcMs).toISOString()}>{formatLocalEvent(e.utcMs, offsetAt(e.utcMs), e.precision)}</time>
                <span>{describe(e)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export function EvolutionView(props: Props) {
  return (
    <div className="evolution">
      <Sensitivity {...props} />
      <Ephemeris {...props} />
      <Events {...props} />
    </div>
  )
}
