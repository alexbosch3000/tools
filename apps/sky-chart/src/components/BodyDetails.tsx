// Detail card of the selected body or angle: position, house, dignity, aspects and traditional meaning.
import type { Aspect } from '../astro/aspects'
import type { Chart } from '../astro/chart'
import { dignityOf } from '../astro/analysis'
import { signOf } from '../astro/angles'
import { ASPECTS, BODIES, PLANET_IDS, SIGNS, type BodyId, type PlanetId } from '../astro/zodiac'
import { LEVEL_ITEMS } from '../content/levels'
import { ASPECT_MEANINGS, BODY_MEANINGS, DIGNITY_LABELS, HOUSE_MEANINGS, SIGN_KEYWORDS, TRUE_LILITH_TEXT } from '../content/meanings'
import { bodyGlyph, bodyLabel, formatArc, formatNumber, formatPositionPrecise, pointName, roman } from '../format'
import { CUSP_PROXIMITY, houseOf, nearestCusp } from '../astro/houses'
import { LevelKey } from './DataLevels'

interface Props {
  chart: Chart
  id: string
  aspects: readonly Aspect[]
  /** The settings hide this body: the view beside the card does not draw it. */
  hidden: boolean
  onClose: () => void
}

export function BodyDetails({ chart, id, aspects, hidden, onClose }: Props) {
  const isAngle = id === 'asc' || id === 'mc'
  const lon = id === 'asc' ? chart.houses.asc : id === 'mc' ? chart.houses.mc : chart.points[id as BodyId]?.lon
  if (lon === undefined) return null
  const sign = signOf(lon)
  const point = isAngle ? null : chart.points[id as BodyId]
  const house = point ? point.house : houseOf(lon, chart.houses.cusps)
  const dignity = point && PLANET_IDS.includes(id as PlanetId) ? dignityOf(id as PlanetId, sign) : null
  const own = aspects.filter((a) => a.a === id || a.b === id)
  const color = (BODIES as Record<string, { color: string }>)[id]?.color ?? '#8bcaff'
  const near = point ? nearestCusp(lon, chart.houses.cusps) : null
  const meaning = id === 'lilith' && chart.settings.lilithType === 'true' ? TRUE_LILITH_TEXT : BODY_MEANINGS[id as BodyId]?.text

  return (
    <section className="panel details" aria-labelledby="details-title">
      <header className="details__header">
        <h3 id="details-title"><span className="glyph" style={{ color }}>{bodyGlyph(id)}</span> {isAngle ? bodyLabel(id) : pointName(id, chart.settings)}</h3>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Fermer le détail">×</button>
      </header>
      <p className="details__position">
        {formatPositionPrecise(lon)}{point?.retrograde ? ' · rétrograde ℞' : ''} · maison {roman(house)}
      </p>
      <LevelKey items={LEVEL_ITEMS.details.filter(([level]) => (level !== 1 || point) && (level !== 3 || dignity))} />
      {hidden && <p className="details__note">Masqué dans les réglages : cet astre n’est pas dessiné.</p>}
      {near && Math.abs(near.distance) < CUSP_PROXIMITY && (
        <p className="details__note">
          {near.distance < 0
            ? `À ${formatArc(near.distance)} avant la cuspide de la maison ${roman(near.house)} : certains logiciels le placent déjà dans cette maison.`
            : `À ${formatArc(near.distance)} après la cuspide de la maison ${roman(near.house)} : certains logiciels le placent encore dans la maison précédente.`}
        </p>
      )}
      {point && (
        <dl className="details__facts">
          <div><dt>Latitude écliptique</dt><dd>{formatNumber(point.lat, 2, true)}°</dd></div>
          <div><dt>Déclinaison</dt><dd>{formatNumber(point.dec, 2, true)}°</dd></div>
          <div><dt>Hauteur sur l’horizon</dt><dd>{formatNumber(point.altitude, 1, true)}° {point.altitude >= 0 ? '(au-dessus)' : '(au-dessous)'}</dd></div>
          {point.dist > 0 && <div><dt>Distance</dt><dd>{point.id === 'moon' ? `${Math.round(point.dist * 149597870.7).toLocaleString('fr-FR')} km` : `${formatNumber(point.dist, 3)} UA`}</dd></div>}
          {Number.isFinite(point.speed) && <div><dt>Vitesse</dt><dd>{formatNumber(point.speed, 3, true)}°/jour</dd></div>}
        </dl>
      )}
      <div className="details__reading">
        {isAngle ? (
          <p>
            {id === 'asc'
              ? 'L’Ascendant est le degré qui se levait à l’Est : il décrit la manière d’aborder le monde.'
              : 'Le Milieu du Ciel est le degré qui culminait au méridien : il décrit les aspirations et la vie sociale.'}
            {' '}En {SIGNS[sign].name} : {SIGN_KEYWORDS[sign]}.
          </p>
        ) : (
          <>
            <p><strong>{pointName(id, chart.settings)}</strong> ({BODY_MEANINGS[id as BodyId].keywords}). {meaning}</p>
            <p>En <strong>{SIGNS[sign].name}</strong> : {SIGN_KEYWORDS[sign]}. En <strong>{HOUSE_MEANINGS[house - 1].title}</strong> : {HOUSE_MEANINGS[house - 1].domain}.</p>
            {dignity && <p>{DIGNITY_LABELS[dignity].name} : {DIGNITY_LABELS[dignity].text}.</p>}
          </>
        )}
      </div>
      {own.length > 0 && (
        <>
          <h4>Aspects</h4>
          <ul className="details__aspects">
            {own.map((a) => {
              const info = ASPECTS.find((x) => x.id === a.type)!
              const other = a.a === id ? a.b : a.a
              return (
                <li key={`${a.a}-${a.b}`} title={ASPECT_MEANINGS[a.type]}>
                  <span className="glyph">{info.glyph}</span> {info.name} {bodyGlyph(other)} {bodyLabel(other)}
                  <span className="muted"> · orbe {formatArc(a.orb)}{a.applying === true ? ', appliquant' : a.applying === false ? ', séparant' : ''}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
