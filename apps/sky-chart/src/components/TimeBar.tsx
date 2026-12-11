// Time travel bar: displayed moment, steps, playback, scrubber, jump to a date, and recast/transit mode.
import { useState } from 'react'
import { MAX_UTC_MS, MIN_UTC_MS, parseLocalDateTime, resolveLocalTime, toLocalStrings, type ZoneMode } from '../astro/time'
import { formatLocal, formatOffset, formatUtc } from '../format'
import { formatOffsetFromBirth, shiftTime, SPEEDS, STEP_UNITS, type StepUnit } from '../state/timeTravel'
import type { TimeTravel } from '../state/useTimeTravel'

export type Mode = 'recast' | 'transit'

interface Props {
  birthMs: number
  currentMs: number
  travel: TimeTravel
  mode: Mode
  onMode: (mode: Mode) => void
  zone: ZoneMode
  longitude: number
  offsetAt: (utcMs: number) => number
  unit: StepUnit
  onUnit: (unit: StepUnit) => void
}

const SCALES = [
  { label: '±3 h', ms: 3 * 3600000 },
  { label: '±2 j', ms: 2 * 86400000 },
  { label: '±2 mois', ms: 61 * 86400000 },
  { label: '±2 ans', ms: 2 * 365.25 * 86400000 },
  { label: '1900-2030', ms: 0 },
]

export function TimeBar({ birthMs, currentMs, travel, mode, onMode, zone, longitude, offsetAt, unit, onUnit }: Props) {
  const [scaleIndex, setScaleIndex] = useState(1)
  const offset = offsetAt(currentMs)
  const local = toLocalStrings(currentMs, offset)
  const scale = SCALES[scaleIndex]
  const min = scale.ms ? Math.max(MIN_UTC_MS, birthMs - scale.ms) : MIN_UTC_MS
  const max = scale.ms ? Math.min(MAX_UTC_MS, birthMs + scale.ms) : MAX_UTC_MS
  const sliderStep = scale.ms ? Math.max(60000, Math.round(scale.ms / 2000 / 60000) * 60000) : 86400000

  const jump = (utcMs: number) => {
    travel.setPlaying(false)
    travel.setOffset(utcMs - birthMs)
  }
  const step = (count: number) => jump(shiftTime(currentMs, unit, count))
  const goTo = (date: string, time: string) => {
    const parsed = parseLocalDateTime(date, time)
    if (parsed) jump(resolveLocalTime(parsed, zone, longitude).utcMs)
  }

  return (
    <section className="timebar" aria-label="Voyage dans le temps">
      <div className="timebar__moment">
        <span className="timebar__label">Moment affiché</span>
        <strong className="timebar__date">{formatLocal(currentMs, offset)}</strong>
        <span className="timebar__sub">{formatOffset(offset)} · {formatUtc(currentMs)}</span>
        <span className={`badge${travel.offsetMs === 0 ? '' : ' badge--active'}`}>{formatOffsetFromBirth(travel.offsetMs)}</span>
      </div>

      <div className="timebar__controls">
        <div className="timebar__row">
          <button type="button" className="icon-button" onClick={() => step(-1)} aria-label={`Reculer de ${STEP_UNITS.find((u) => u.id === unit)!.label}`} title="Reculer (←)">◀</button>
          <label className="sr-only" htmlFor="step-unit">Pas</label>
          <select id="step-unit" value={unit} onChange={(e) => onUnit(e.target.value as StepUnit)} title="Pas des flèches">
            {STEP_UNITS.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
          </select>
          <button type="button" className="icon-button" onClick={() => step(1)} aria-label={`Avancer de ${STEP_UNITS.find((u) => u.id === unit)!.label}`} title="Avancer (→)">▶</button>
          <span className="timebar__sep" aria-hidden="true" />
          <button type="button" className="icon-button" aria-pressed={travel.direction === -1}
            onClick={() => travel.setDirection(travel.direction === 1 ? -1 : 1)}
            title="Sens de lecture" aria-label={travel.direction === 1 ? 'Lecture vers le futur' : 'Lecture vers le passé'}>
            {travel.direction === 1 ? '⇢' : '⇠'}
          </button>
          <button type="button" className="button button--primary" onClick={() => travel.setPlaying(!travel.playing)} title="Lecture / pause (espace)">
            {travel.playing ? '❚❚ Pause' : '► Lecture'}
          </button>
          <label className="sr-only" htmlFor="speed">Vitesse</label>
          <select id="speed" value={travel.speedIndex} onChange={(e) => travel.setSpeedIndex(Number(e.target.value))} title="Vitesse de lecture">
            {SPEEDS.map((s, i) => <option key={s.label} value={i}>{s.label}</option>)}
          </select>
        </div>
        <div className="timebar__row timebar__row--slider">
          <label className="sr-only" htmlFor="scrubber">Position dans le temps</label>
          <input id="scrubber" type="range" min={min} max={max} step={sliderStep}
            value={Math.min(max, Math.max(min, currentMs))}
            onChange={(e) => jump(Number(e.target.value))}
            aria-valuetext={formatLocal(currentMs, offset)} />
          <div className="segmented segmented--small" role="group" aria-label="Étendue du curseur">
            {SCALES.map((s, i) => (
              <button key={s.label} type="button" aria-pressed={i === scaleIndex} onClick={() => setScaleIndex(i)}>{s.label}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="timebar__side">
        <div className="segmented" role="group" aria-label="Mode de lecture">
          <button type="button" aria-pressed={mode === 'recast'} onClick={() => onMode('recast')}
            title="Le thème entier est recalculé pour le moment affiché, au lieu de naissance : maisons comprises">Thème recalculé</button>
          <button type="button" aria-pressed={mode === 'transit'} onClick={() => onMode('transit')}
            title="Le thème natal reste fixe ; les planètes du moment affiché circulent autour (bi-roue)">Transits</button>
        </div>
        <div className="timebar__row">
          <button type="button" className="button" onClick={() => jump(birthMs)} title="Revenir au moment de naissance (Début)">Naissance</button>
          <button type="button" className="button" onClick={() => jump(Math.min(MAX_UTC_MS, Math.max(MIN_UTC_MS, Date.now())))}>Maintenant</button>
          <label className="sr-only" htmlFor="goto-date">Aller à la date</label>
          <input id="goto-date" type="date" min="1900-01-01" max="2030-12-31" value={local.date}
            onChange={(e) => goTo(e.target.value, local.time)} />
          <label className="sr-only" htmlFor="goto-time">Heure</label>
          <input id="goto-time" type="time" value={local.time} onChange={(e) => goTo(local.date, e.target.value)} />
        </div>
      </div>
    </section>
  )
}
