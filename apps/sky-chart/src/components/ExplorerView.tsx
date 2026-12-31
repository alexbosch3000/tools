// Explorer view: builds the chart step by step on the 3D sphere and the wheel, with explanations drawn from the chart itself.
import type { ReactNode } from 'react'
import type { Aspect } from '../astro/aspects'
import type { Chart } from '../astro/chart'
import { signOf } from '../astro/angles'
import { SIGNS, type BodyId } from '../astro/zodiac'
import { CONSTRUCTION_STEPS, layersForStep } from '../content/lessons'
import { explainStep } from '../content/steps'
import { formatPosition } from '../format'
import type { Layers } from '../state/storage'
import { BodyDetails } from './BodyDetails'
import { ChartWheel } from './ChartWheel'
import { LevelBadge } from './DataLevels'
import { SceneLegend } from './SceneLegend'
import { SkyView } from './SkyView'

interface Props {
  /** Chart drawn in 3D: the displayed moment. */
  chart: Chart
  /** Inner chart of the wheel: the moving chart in recast mode, the natal chart in transit mode. */
  wheelChart: Chart
  transit: Chart | null
  aspects: readonly Aspect[]
  crossAspects: readonly Aspect[]
  bodies: readonly BodyId[]
  layers: Layers
  onLayers: (layers: Layers) => void
  latitudeScale: number
  orientation: 'asc' | 'aries'
  timeUnknown: boolean
  step: number
  onStep: (step: number) => void
  selected: string | null
  onSelect: (id: string | null) => void
  /** Playback controls, placed right under the animated picture. */
  timeBar: ReactNode
}

export function ExplorerView(props: Props) {
  const {
    chart, wheelChart, transit, aspects, crossAspects, bodies, layers, onLayers, latitudeScale, orientation, timeUnknown, step, onStep, selected, onSelect, timeBar,
  } = props
  const last = CONSTRUCTION_STEPS.length
  const { level } = CONSTRUCTION_STEPS[step - 1]
  const effective = layersForStep(step, layers)
  const explanation = explainStep(step, { chart, bodies, latitudeScale, transitMode: transit !== null })
  const shown: readonly string[] = [...bodies, 'asc', 'mc']
  const detail: ReactNode = selected
    ? <BodyDetails chart={chart} id={selected} aspects={chart.aspects} hidden={!shown.includes(selected)} onClose={() => onSelect(null)} />
    : null

  return (
    <div className="explorer">
      <nav className="stepper" aria-label="Construction du thème">
        <ol>
          {CONSTRUCTION_STEPS.map((s, i) => (
            <li key={s.short}>
              <button type="button" aria-current={step === i + 1 ? 'step' : undefined} onClick={() => onStep(i + 1)} title={s.title}>
                <span className="stepper__number">{i + 1}</span> {s.short}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className="explorer__main">
        <div className="explorer__scene">
          <SkyView chart={chart} houses={chart.houses} bodies={bodies} layers={effective} latitudeScale={latitudeScale} selected={selected} onSelect={onSelect} />
          {timeBar}
          <SceneLegend layers={effective} onToggle={step >= last ? (layer) => onLayers({ ...layers, [layer]: !layers[layer] }) : undefined} />
        </div>
        <aside className="explorer__side">
          <section className="panel explain" aria-live="polite">
            <div className="card__header">
              <h2>{step}. {CONSTRUCTION_STEPS[step - 1].title}</h2>
              {level !== null && <LevelBadge level={level} />}
            </div>
            {explanation.paragraphs.map((paragraph, i) => (
              typeof paragraph === 'string'
                ? <p key={i}>{paragraph}</p>
                : <p key={i}><strong>{paragraph.strong}</strong> {paragraph.text}</p>
            ))}
            {explanation.warnings.map((warning) => <p key={warning} className="warning">{warning}</p>)}
            {timeUnknown && step >= 3 && step < last && <p className="warning">Heure de naissance inconnue : angles et maisons calculés pour midi, à titre indicatif.</p>}
            <div className="explain__nav">
              <button type="button" className="button" disabled={step <= 1} onClick={() => onStep(step - 1)}>← Précédent</button>
              <button type="button" className="button button--primary" disabled={step >= last} onClick={() => onStep(step + 1)}>Suivant →</button>
            </div>
          </section>
          <ChartWheel
            chart={wheelChart} transit={transit} bodies={bodies} aspects={aspects} crossAspects={crossAspects}
            orientation={orientation} selected={selected} onSelect={onSelect} compact
            showAngles={step >= 3} showHouses={step >= 4} showAspects={step >= 5}
            title={`Roue du thème, position du Soleil ${formatPosition(chart.points.sun.lon)}, Ascendant en ${SIGNS[signOf(chart.houses.asc)].name}`}
          />
          {detail}
        </aside>
      </div>
    </div>
  )
}
