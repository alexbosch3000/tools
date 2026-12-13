// Ranking of the planets as stacked bars, one segment per family, with a legend and the same numbers as a table.
import { BODIES } from '../astro/zodiac'
import { FAMILY_INFO } from '../content/dominance'
import { FAMILIES, weightShares, type DominanceConfig } from '../dominance/config'
import type { DominanceResult } from '../dominance/engine'
import { formatNumber } from '../format'

interface Props {
  result: DominanceResult
  selected: string
  onSelect: (id: string) => void
}

export function FamilyLegend({ config }: { config: DominanceConfig }) {
  const shares = weightShares(config)
  return (
    <ul className="family-legend" aria-label="Familles de critères et leur poids">
      {FAMILIES.map((f) => (
        <li key={f} title={FAMILY_INFO[f].text}>
          <span className="family-legend__swatch" style={{ background: FAMILY_INFO[f].color }} aria-hidden="true" />
          {FAMILY_INFO[f].name} <span className="muted">{formatNumber(shares[f], 0)} %</span>
        </li>
      ))}
    </ul>
  )
}

export function DominanceBars({ result, selected, onSelect }: Props) {
  return (
    <>
      <FamilyLegend config={result.config} />
      <ol className="dominance-bars">
        {result.planets.map((p) => {
          const body = BODIES[p.id]
          const label = `${body.name}, rang ${p.rank}, ${formatNumber(p.total, 1)} sur 100`
          return (
            <li key={p.id}>
              <button type="button" className="dominance-bars__row" aria-pressed={selected === p.id} aria-label={label} onClick={() => onSelect(p.id)}>
                <span className="dominance-bars__rank">{p.rank}</span>
                <span className="dominance-bars__name"><span className="glyph" style={{ color: body.color }}>{body.glyph}</span> {body.name}</span>
                <span className="dominance-bars__track" aria-hidden="true">
                  {FAMILIES.filter((f) => p.families[f].weighted > 0).map((f) => (
                    <span key={f} className="dominance-bars__seg" style={{ width: `${p.families[f].weighted}%`, background: FAMILY_INFO[f].color }}
                      title={`${FAMILY_INFO[f].name} : ${formatNumber(p.families[f].weighted, 1)} sur 100 (points bruts ${formatNumber(p.families[f].raw, 2)})`} />
                  ))}
                  <span className="dominance-bars__value">{formatNumber(p.total, 1)}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <details className="dominance-table">
        <summary>Voir le tableau des scores</summary>
        <div className="table-wrap">
          <table className="data-table data-table--compact">
            <thead>
              <tr>
                <th scope="col">Rang</th><th scope="col">Planète</th><th scope="col">Score</th>
                {FAMILIES.map((f) => <th key={f} scope="col">{FAMILY_INFO[f].name} (brut → part)</th>)}
              </tr>
            </thead>
            <tbody>
              {result.planets.map((p) => (
                <tr key={p.id} aria-selected={selected === p.id} onClick={() => onSelect(p.id)}>
                  <td>{p.rank}</td>
                  <th scope="row">{BODIES[p.id].name}</th>
                  <td>{formatNumber(p.total, 2)}</td>
                  {FAMILIES.map((f) => <td key={f}>{formatNumber(p.families[f].raw, 2)} → {formatNumber(p.families[f].weighted, 2)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}
