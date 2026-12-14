// Comparator: ranks and scores of the planets under the current profile and under a preset of reference.
import { useMemo } from 'react'
import type { Chart } from '../astro/chart'
import { BODIES } from '../astro/zodiac'
import { compareResults } from '../dominance/compare'
import { DEFAULT_CONFIG, PRESETS, presetById } from '../dominance/config'
import { computeDominance, type DominanceResult } from '../dominance/engine'
import { formatNumber } from '../format'

interface Props {
  chart: Chart
  timeUnknown: boolean
  result: DominanceResult
  compareWith: string
  onCompareWith: (id: string) => void
}

function shiftText(shift: number): string {
  if (shift === 0) return '='
  const places = Math.abs(shift) === 1 ? 'place' : 'places'
  return `${shift > 0 ? '↑' : '↓'} ${Math.abs(shift)} ${places}`
}

export function DominanceCompare({ chart, timeUnknown, result, compareWith, onCompareWith }: Props) {
  const preset = presetById(compareWith) ?? DEFAULT_CONFIG
  const other = useMemo(() => computeDominance(chart, preset, { timeUnknown }), [chart, preset, timeUnknown])
  const rows = compareResults(result, other)
  const same = other.methodology.fingerprint === result.methodology.fingerprint
  const moved = rows.filter((r) => Math.abs(r.shift) >= 2).sort((a, b) => Math.abs(b.shift) - Math.abs(a.shift))
  return (
    <section className="panel dominance-compare" aria-labelledby="dominance-compare-title">
      <div className="card__header">
        <h3 id="dominance-compare-title">Comparer les profils</h3>
        <label className="dominance-compare__pick">
          Comparer avec
          <select value={preset.id} onChange={(e) => onCompareWith(e.target.value)}>
            {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
      </div>
      <p className="legend-note">
        {same
          ? 'Le profil courant a les mêmes paramètres que ce profil : les classements sont identiques.'
          : moved.length === 0
            ? 'Aucune planète ne change de plus d’une place : le classement tient d’un profil à l’autre.'
            : `Plus grands écarts : ${moved.map((r) => `${BODIES[r.id].name} (${r.rank}ᵉ → ${r.otherRank}ᵉ)`).join(', ')}. Ce qui change d’un profil à l’autre dépend des pondérations, pas du ciel.`}
      </p>
      <ul className="dominance-compare__legend" aria-hidden="true">
        <li><span className="dumbbell__dot" /> Profil courant</li>
        <li><span className="dumbbell__dot is-other" /> {preset.label}</li>
      </ul>
      <div className="table-wrap">
        <table className="data-table data-table--compact dominance-compare__table">
          <thead>
            <tr>
              <th scope="col">Planète</th>
              <th scope="col">Profil courant</th>
              <th scope="col">Profil comparé</th>
              <th scope="col">Écart</th>
              <th scope="col" className="dominance-compare__plot-head">Score sur 100</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const low = Math.min(r.total, r.otherTotal)
              const high = Math.max(r.total, r.otherTotal)
              return (
                <tr key={r.id}>
                  <th scope="row">{BODIES[r.id].name}</th>
                  <td>{r.rank}ᵉ · {formatNumber(r.total, 1)}</td>
                  <td>{r.otherRank}ᵉ · {formatNumber(r.otherTotal, 1)}</td>
                  <td className={r.shift === 0 ? 'muted' : undefined}>{shiftText(r.shift)}</td>
                  <td className="dominance-compare__plot" aria-hidden="true">
                    <span className="dumbbell">
                      <span className="dumbbell__bar" style={{ left: `${low}%`, width: `${high - low}%` }} />
                      <span className="dumbbell__dot is-other" style={{ left: `${r.otherTotal}%` }} />
                      <span className="dumbbell__dot" style={{ left: `${r.total}%` }} />
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
