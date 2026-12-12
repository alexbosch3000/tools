// Explorer view: builds the chart step by step on the 3D sphere and the wheel, with explanations drawn from the chart itself.
import type { ReactNode } from 'react'
import type { Aspect } from '../astro/aspects'
import type { Chart } from '../astro/chart'
import { signOf } from '../astro/angles'
import { ASPECTS, BODIES, HOUSE_SYSTEM_LABELS, PLANET_IDS, SIGNS, type BodyId } from '../astro/zodiac'
import { CONSTRUCTION_STEPS, layersForStep } from '../content/lessons'
import { PATTERN_MEANINGS } from '../content/meanings'
import { bodyLabel, formatArc, formatNumber, formatPosition, roman } from '../format'
import type { Layers } from '../state/storage'
import { BodyDetails } from './BodyDetails'
import { ChartWheel } from './ChartWheel'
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
  latitudeScale: number
  orientation: 'asc' | 'aries'
  timeUnknown: boolean
  step: number
  onStep: (step: number) => void
  selected: string | null
  onSelect: (id: string | null) => void
}

const list = (items: string[]) => items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`

function StepText({ step, chart, bodies, aspects }: { step: number; chart: Chart; bodies: readonly BodyId[]; aspects: readonly Aspect[] }) {
  const planets = bodies.filter((id) => (PLANET_IDS as readonly string[]).includes(id))
  const p = chart.points
  switch (step) {
    case 1: {
      const up = planets.filter((id) => p[id].altitude > 0).map((id) => BODIES[id].name)
      return (
        <>
          <p>Chaque astre est représenté par sa direction vue depuis le centre de la Terre, projetée sur la sphère céleste. Les étoiles brillantes servent de repère fixe.</p>
          <p>
            À cet instant, le Soleil est à {Math.round(Math.abs(p.sun.altitude))}° {p.sun.altitude >= 0 ? 'au-dessus' : 'au-dessous'} de l’horizon : c’est un thème
            {chart.isDay ? ' diurne' : ' nocturne'}. {up.length ? `Au-dessus de l’horizon : ${list(up)}.` : 'Aucune planète n’est au-dessus de l’horizon.'}
          </p>
        </>
      )
    }
    case 2: {
      const farthest = planets.reduce((best, id) => (Math.abs(p[id].lat) > Math.abs(p[best].lat) ? id : best), planets[0] ?? 'sun')
      return (
        <>
          <p>Le cercle coloré est l’écliptique, découpé en 12 signes de 30° ; la couleur indique l’élément du signe. Chaque astre est rabattu sur l’écliptique (trait pointillé) : seule sa longitude compte.</p>
          <p>
            Soleil en {SIGNS[p.sun.sign].name}, Lune en {SIGNS[p.moon.sign].name}.
            {' '}{BODIES[farthest].name} est l’astre le plus éloigné de l’écliptique ({formatNumber(p[farthest].lat, 1, true)}° de latitude, amplifiée en 3D).
          </p>
        </>
      )
    }
    case 3: {
      const { asc, mc } = chart.houses
      return (
        <>
          <p>Le plan gris est l’horizon du lieu. Il coupe l’écliptique à l’Ascendant (Est) et au Descendant (Ouest) ; le méridien la coupe au Milieu du Ciel et au Fond du Ciel.</p>
          <p>Ascendant {formatPosition(asc)}, Milieu du Ciel {formatPosition(mc)}. Ces points dépendent de l’heure exacte : faites avancer le temps de quelques minutes pour voir l’Ascendant glisser.</p>
        </>
      )
    }
    case 4: {
      const counts = Array.from({ length: 12 }, (_, i) => planets.filter((id) => p[id].house === i + 1))
      const max = Math.max(...counts.map((c) => c.length))
      const busiest = counts.map((c, i) => ({ c, i })).filter((x) => x.c.length === max && max > 0)
      const fallback = chart.houses.system !== chart.houses.requested
      return (
        <>
          <p>Les maisons découpent le ciel local en 12 secteurs à partir des angles (système {HOUSE_SYSTEM_LABELS[chart.houses.system]}). La maison I commence à l’Ascendant ; les maisons I à VI sont sous l’horizon.</p>
          {busiest.length > 0 && <p>Maison la plus occupée : {busiest.map((x) => `${roman(x.i + 1)} (${list(x.c.map((id) => BODIES[id].name))})`).join(' ; ')}.</p>}
          {fallback && <p className="warning">{HOUSE_SYSTEM_LABELS[chart.houses.requested]} n’est pas défini à cette latitude : maisons de Porphyre utilisées.</p>}
        </>
      )
    }
    case 5: {
      const sorted = [...aspects].sort((a, b) => a.orb - b.orb)
      const tight = sorted[0]
      const name = (a: Aspect) => ASPECTS.find((x) => x.id === a.type)!.name.toLowerCase()
      return (
        <>
          <p>Les cordes relient les astres en aspect : bleu pour les aspects harmoniques, rouge pour les tendus. Leur épaisseur grandit quand l’orbe se resserre.</p>
          <p>
            {aspects.length} aspects avec les orbes actuels.
            {tight && ` Le plus serré : ${name(tight)} ${bodyLabel(tight.a)} - ${bodyLabel(tight.b)} (orbe ${formatArc(tight.orb)}).`}
          </p>
          {chart.patterns.map((pattern, i) => (
            <p key={i}><strong>{PATTERN_MEANINGS[pattern.type].name}</strong> : {list(pattern.points.map(bodyLabel))}.</p>
          ))}
        </>
      )
    }
    default:
      return <p>Toutes les couches choisies dans les réglages sont affichées. Cliquez un astre pour le détailler, faites varier le temps avec la barre du bas.</p>
  }
}

export function ExplorerView(props: Props) {
  const { chart, wheelChart, transit, aspects, crossAspects, bodies, layers, latitudeScale, orientation, timeUnknown, step, onStep, selected, onSelect } = props
  const last = CONSTRUCTION_STEPS.length
  const effective = layersForStep(step, layers)
  const detail: ReactNode = selected && (selected === 'asc' || selected === 'mc' || (bodies as readonly string[]).includes(selected))
    ? <BodyDetails chart={chart} id={selected} aspects={chart.aspects} onClose={() => onSelect(null)} />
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
        <SkyView chart={chart} houses={chart.houses} bodies={bodies} layers={effective} latitudeScale={latitudeScale} selected={selected} onSelect={onSelect} />
        <aside className="explorer__side">
          <section className="panel explain" aria-live="polite">
            <h2>{step}. {CONSTRUCTION_STEPS[step - 1].title}</h2>
            <StepText step={step} chart={chart} bodies={bodies} aspects={aspects} />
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
