// Tabular views: positions of the bodies, angles and cusps, and the aspect grid.
import type { Aspect } from '../astro/aspects'
import type { Chart } from '../astro/chart'
import { dignityOf } from '../astro/analysis'
import { ASPECT_COLORS, ASPECTS, BODIES, HOUSE_SYSTEM_LABELS, PLANET_IDS, type BodyId, type PlanetId } from '../astro/zodiac'
import { DIGNITY_LABELS } from '../content/meanings'
import { angleOfCusp, CUSP_PROXIMITY, nearestCusp, type AngleName } from '../astro/houses'
import { ANGLE_SYMBOLS, bodyGlyph, bodyLabel, formatArc, formatNumber, formatPosition, formatPositionPrecise, pointName, roman } from '../format'

interface PositionsProps {
  chart: Chart
  transit?: Chart | null
  bodies: readonly BodyId[]
  selected: string | null
  onSelect: (id: string | null) => void
}

export function PositionsTable({ chart, transit, bodies, selected, onSelect }: PositionsProps) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <caption className="sr-only">Positions des astres</caption>
        <thead>
          <tr>
            <th scope="col">Astre</th>
            <th scope="col">Position</th>
            <th scope="col">Maison</th>
            <th scope="col" title="Vitesse en degrés par jour">Vitesse</th>
            <th scope="col" title="Hauteur au-dessus de l’horizon du lieu">Hauteur</th>
            {transit ? <th scope="col">En transit</th> : <th scope="col">Dignité</th>}
          </tr>
        </thead>
        <tbody>
          {bodies.map((id) => {
            const p = chart.points[id]
            const dignity = PLANET_IDS.includes(id as PlanetId) ? dignityOf(id as PlanetId, p.sign) : null
            const t = transit?.points[id]
            const near = nearestCusp(p.lon, chart.houses.cusps)
            const close = Math.abs(near.distance) < CUSP_PROXIMITY
            return (
              <tr key={id} className={selected === id ? 'is-selected' : undefined} onClick={() => onSelect(selected === id ? null : id)}>
                <th scope="row">
                  <button type="button" className="link-button" aria-pressed={selected === id}>
                    <span className="glyph" style={{ color: BODIES[id].color }}>{BODIES[id].glyph}</span> {pointName(id, chart.settings)}
                  </button>
                </th>
                <td className="num-text">{formatPositionPrecise(p.lon)}{p.retrograde ? <span className="retro" title="Rétrograde"> ℞</span> : null}</td>
                <td>
                  {roman(p.house)}
                  {close && (
                    <span className="near-cusp" title={`À ${formatArc(near.distance)} ${near.distance < 0 ? 'avant' : 'après'} la cuspide de la maison ${roman(near.house)} : certains logiciels le placent ${near.distance < 0 ? 'déjà dans cette maison' : 'encore dans la précédente'}.`}>
                      {' '}≈ {roman(near.distance < 0 ? near.house : near.house === 1 ? 12 : near.house - 1)}
                    </span>
                  )}
                </td>
                <td className="num">{Number.isFinite(p.speed) ? `${formatNumber(p.speed, 3, true)}°` : '-'}</td>
                <td className={`num ${p.altitude >= 0 ? 'up' : 'down'}`}>{formatNumber(p.altitude, 1, true)}°</td>
                {transit
                  ? <td>{t ? <>{formatPosition(t.lon, false)}{t.retrograde ? ' ℞' : ''} · {roman(t.house)}</> : '-'}</td>
                  : <td>{dignity ? DIGNITY_LABELS[dignity].name : ''}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function AnglesTable({ chart }: { chart: Chart }) {
  const { houses } = chart
  const angles: [AngleName, number][] = [['asc', houses.asc], ['ic', houses.mc + 180], ['dsc', houses.asc + 180], ['mc', houses.mc]]
  const marks = houses.cusps.map((_, i) => angleOfCusp(i + 1, houses.system))
  return (
    <div className="table-wrap">
      <table className="data-table data-table--compact">
        <caption>
          Maisons ({HOUSE_SYSTEM_LABELS[houses.system]}
          {houses.system !== houses.requested ? `, au lieu de ${HOUSE_SYSTEM_LABELS[houses.requested]} : non défini à cette latitude` : ''})
        </caption>
        <tbody>
          {houses.cusps.map((cusp, i) => (
            <tr key={i}>
              <th scope="row">{[roman(i + 1), ...(marks[i] ? [ANGLE_SYMBOLS[marks[i]]] : [])].join(' · ')}</th>
              <td className="num-text">{formatPositionPrecise(cusp)}</td>
            </tr>
          ))}
          {angles.filter(([angle]) => !marks.includes(angle)).map(([angle, lon]) => (
            <tr key={angle}><th scope="row">{ANGLE_SYMBOLS[angle]}</th><td className="num-text">{formatPositionPrecise(lon)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

interface GridProps {
  aspects: readonly Aspect[]
  ids: readonly string[]
  selected: string | null
  onSelect: (id: string | null) => void
}

/** Triangular aspect grid ("aspectarian"): one cell per pair, with the aspect glyph and orb. */
export function AspectGrid({ aspects, ids, selected, onSelect }: GridProps) {
  const find = (a: string, b: string) => aspects.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a))
  return (
    <div className="table-wrap">
      <table className="aspect-grid">
        <caption className="sr-only">Grille des aspects</caption>
        <tbody>
          {ids.map((row, i) => (
            <tr key={row}>
              {ids.slice(0, i).map((col) => {
                const aspect = find(row, col)
                const info = aspect ? ASPECTS.find((x) => x.id === aspect.type)! : null
                const active = selected !== null && (selected === row || selected === col)
                return (
                  <td key={col} className={`${aspect ? 'has-aspect' : ''}${active ? ' is-active' : ''}`}
                    title={aspect && info ? `${bodyLabel(row)} ${info.name.toLowerCase()} ${bodyLabel(col)}, orbe ${formatArc(aspect.orb)}${aspect.applying === true ? ', appliquant' : aspect.applying === false ? ', séparant' : ''}` : undefined}>
                    {aspect && info && (
                      <>
                        <span className="aspect-grid__glyph" style={{ color: ASPECT_COLORS[info.nature] }}>{info.glyph}</span>
                        <span className="aspect-grid__orb">{formatArc(aspect.orb)}{aspect.applying === true ? 'a' : aspect.applying === false ? 's' : ''}</span>
                      </>
                    )}
                  </td>
                )
              })}
              <th scope="row" className={selected === row ? 'is-active' : undefined}>
                <button type="button" className="link-button" onClick={() => onSelect(selected === row ? null : row)} title={bodyLabel(row)}
                  style={{ color: (BODIES as Record<string, { color: string }>)[row]?.color }}>
                  {bodyGlyph(row)}
                </button>
              </th>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="legend-note">Orbe en degrés et minutes ; « a » appliquant, « s » séparant.</p>
    </div>
  )
}
