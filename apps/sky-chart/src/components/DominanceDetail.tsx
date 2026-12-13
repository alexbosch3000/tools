// Why a planet has its score: each family's points and the contributions behind them, with the data each rule read.
import { BODIES, SIGNS } from '../astro/zodiac'
import { contributionLabel, describeContribution, FAMILY_INFO } from '../content/dominance'
import { FAMILIES } from '../dominance/config'
import { familyBounds, type DominanceResult, type PlanetDominance } from '../dominance/engine'
import { formatNumber, roman } from '../format'
import type { Chart } from '../astro/chart'

interface Props {
  planet: PlanetDominance
  result: DominanceResult
  chart: Chart
}

export function DominanceDetail({ planet, result, chart }: Props) {
  const body = BODIES[planet.id]
  const point = chart.points[planet.id]
  return (
    <section className="panel dominance-detail" aria-labelledby="dominance-detail-title">
      <h3 id="dominance-detail-title">
        <span className="glyph" style={{ color: body.color }}>{body.glyph}</span> {body.name} : rang {planet.rank}, {formatNumber(planet.total, 2)} sur 100
      </h3>
      <p className="muted">{SIGNS[point.sign].name}, maison {roman(point.house)}{point.retrograde ? ', rétrograde' : ''}</p>
      {FAMILIES.map((family) => {
        const score = planet.families[family]
        const { floor, cap } = familyBounds(result.config, family)
        const items = planet.contributions.filter((c) => c.family === family)
        return (
          <div key={family} className="dominance-detail__family">
            <h4>
              <span className="family-legend__swatch" style={{ background: FAMILY_INFO[family].color }} aria-hidden="true" />
              {FAMILY_INFO[family].name} <span className="muted">· {formatNumber(score.weighted, 2)} sur 100</span>
            </h4>
            <p className="field__hint">
              {formatNumber(score.raw, 2)} points bruts sur une échelle de {formatNumber(floor, 0)} à {formatNumber(cap, 0)} : {formatNumber(score.normalized * 100, 0)} %
              {score.raw > cap ? ' (plafond atteint)' : ''}
            </p>
            {items.length === 0 ? <p className="muted">Aucune contribution.</p> : (
              <ul className="contributions">
                {items.map((c, i) => (
                  <li key={i}>
                    <span>{contributionLabel(c)}</span>
                    <span className="muted">{describeContribution(c)}</span>
                    <span className={`contributions__points${c.points < 0 ? ' is-negative' : ''}`}>{formatNumber(c.points, 2, true)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </section>
  )
}
