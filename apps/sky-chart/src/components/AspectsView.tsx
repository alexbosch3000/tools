// Aspects view: pick one or several points, see their aspects on the wheel, and read each one as a card with its signs and houses.
import { useMemo, type ReactNode } from 'react'
import type { Chart } from '../astro/chart'
import { ASPECT_COLORS, ASPECTS, BODIES, SIGNS, type BodyId } from '../astro/zodiac'
import { LINES_LEGEND, outOfSignText, pickedText, signLinkText, signNature, untickedText } from '../content/aspects'
import { itemsFor, LEVEL_ITEMS } from '../content/levels'
import { ASPECT_MEANINGS, HOUSE_MEANINGS, PATTERN_MEANINGS, STRENGTH_LABELS } from '../content/meanings'
import { aspectName, everyday, figureName } from '../content/reading'
import { bodyGlyph, bodyLabel, formatArc, roman } from '../format'
import { isShown, readAspectBoard, type AspectCard, type AspectEnd } from '../reading/aspectBoard'
import { isAngle, type Figure } from '../reading/facts'
import { ChartWheel } from './ChartWheel'
import { LevelKey } from './DataLevels'

interface Props {
  chart: Chart
  bodies: readonly BodyId[]
  orientation: 'asc' | 'aries'
  timeUnknown: boolean
  /** The time bar moves the transits: this view stays on the aspects of the birth. */
  transitMode: boolean
  picked: readonly string[]
  onPick: (ids: string[]) => void
  /** Playback controls, placed right under the animated picture. */
  timeBar: ReactNode
}

function End({ end: { id, sign, house, houseAcross } }: { end: AspectEnd }) {
  return (
    <div className="aspect-card__end">
      <h4>{bodyLabel(id)}</h4>
      <p className="muted">{everyday(id)}</p>
      <p>{SIGNS[sign].name} <span className="muted">({signNature(sign)})</span></p>
      {house !== null && <p>Maison {roman(house)} <span className="muted">({HOUSE_MEANINGS[house - 1].domain})</span></p>}
      {houseAcross !== null && <p className="near-cusp">À moins de 1° de la maison {roman(houseAcross)} : certains logiciels l’y placent.</p>}
    </div>
  )
}

function Card({ card: { aspect, ends } }: { card: AspectCard }) {
  const info = ASPECTS.find((x) => x.id === aspect.type)!
  return (
    <li className="panel aspect-card" style={{ borderLeftColor: ASPECT_COLORS[info.nature] }}>
      <header className="card__header">
        <h3><span className="glyph" style={{ color: ASPECT_COLORS[info.nature] }} aria-hidden="true">{info.glyph}</span> {aspectName(aspect)}</h3>
        <span className="badge">{STRENGTH_LABELS[aspect.strength]}</span>
      </header>
      <p className="muted">Orbe {formatArc(aspect.orb)}{aspect.applying === true ? ', appliquant' : aspect.applying === false ? ', séparant' : ''}</p>
      <div className="aspect-card__ends">{ends.map((end) => <End key={end.id} end={end} />)}</div>
      <p><strong>Signes</strong> : {signLinkText(ends[0].sign, ends[1].sign)}.</p>
      {aspect.outOfSign && <p className="warning">{outOfSignText(aspect.type)}</p>}
      <p><strong>Sens</strong> : {ASPECT_MEANINGS[aspect.type]}</p>
    </li>
  )
}

function Figures({ figures, chart, onPick }: { figures: readonly Figure[]; chart: Chart; onPick: Props['onPick'] }) {
  return (
    <section className="panel" aria-labelledby="figures-title">
      <h2 id="figures-title">Figures</h2>
      <ul className="plain-list">
        {figures.map((figure) => {
          const unticked = [...new Set(figure.aspects.map((x) => x.type))].filter((type) => !chart.settings.aspects.includes(type))
          return (
            <li key={figureName(figure)}>
              <button type="button" className="link-button" onClick={() => onPick(figure.points)} title="Choisir ces astres">{figureName(figure)}</button>{' '}
              <span className="muted">orbe le plus large {formatArc(figure.maxOrb)}</span><br />
              {PATTERN_MEANINGS[figure.type].text}
              {unticked.length > 0 && <span className="muted"> {untickedText(unticked)}</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function AspectsView({ chart, bodies, orientation, timeUnknown, transitMode, picked, onPick, timeBar }: Props) {
  const board = useMemo(() => readAspectBoard(chart, bodies, !timeUnknown), [chart, bodies, timeUnknown])
  // A point picked, then hidden in the settings, is no longer in the list.
  const chosen = board.points.filter((id) => picked.includes(id))
  const cards = board.cards.filter(({ aspect }) => isShown([aspect.a, aspect.b], chosen))
  const figures = board.figures.filter((figure) => isShown(figure.points, chosen))
  const toggle = (id: string) => onPick(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])
  return (
    <div className="chart-view aspects">
      <section className="panel aspects__picker" aria-labelledby="picker-title">
        <h2 id="picker-title">Astres</h2>
        <p>Choisissez un astre pour voir ses aspects, ou plusieurs pour voir seulement ceux qui les relient. La roue permet le même choix.</p>
        <div className="chips">
          {board.points.map((id) => (
            <button key={id} type="button" className="chip" aria-pressed={chosen.includes(id)} onClick={() => toggle(id)}>
              {!isAngle(id) && <><span className="glyph" style={{ color: BODIES[id as BodyId].color }} aria-hidden="true">{bodyGlyph(id)}</span>{' '}</>}
              {bodyLabel(id)}
            </button>
          ))}
          <button type="button" className="chip" disabled={chosen.length === 0} onClick={() => onPick([])}>Tout afficher</button>
        </div>
      </section>
      <div className="chart-view__wheel">
        <div className="chart-view__player">
          <ChartWheel
            chart={chart} bodies={bodies} aspects={cards.map((card) => card.aspect)} orientation={timeUnknown ? 'aries' : orientation}
            selected={null} onSelect={(id) => (id === null ? onPick([]) : toggle(id))} picked={chosen}
            showHouses={!timeUnknown} showAngles={!timeUnknown} title="Roue des aspects choisis"
          />
          {timeBar}
        </div>
        <p className="legend-note">{LINES_LEGEND}</p>
      </div>
      <div className="chart-view__side">
        {timeUnknown && (
          <p className="notice" role="note">
            Heure de naissance inconnue : l’Ascendant, le Milieu du Ciel, la Part de Fortune et les maisons sont laissés de côté. La Lune peut
            être décalée de ±6° : ses aspects sont à vérifier.
          </p>
        )}
        {transitMode && <p className="notice" role="note">Mode « Transits » : cette vue garde les aspects de naissance. Ceux des transits sont dans « Carte du ciel ».</p>}
        <div role="status"><h2 className="aspects__count">{pickedText(chosen, cards.length)}</h2></div>
        {cards.length > 0 && <LevelKey items={itemsFor(LEVEL_ITEMS.aspectCards, !timeUnknown)} />}
        {cards.length === 0 && <p>Les aspects et les orbes pris en compte se choisissent dans « Réglages ».</p>}
        {figures.length > 0 && <Figures figures={figures} chart={chart} onPick={onPick} />}
        {cards.length > 0 && <ul className="aspect-cards">{cards.map((card) => <Card key={`${card.aspect.a}-${card.aspect.b}`} card={card} />)}</ul>}
      </div>
    </div>
  )
}
