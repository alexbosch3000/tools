// Chart view: the full wheel with positions, angles, cusps and the aspect grid.
import type { ReactNode } from 'react'
import type { Aspect } from '../astro/aspects'
import type { Chart } from '../astro/chart'
import type { BodyId } from '../astro/zodiac'
import { LEVEL_ITEMS } from '../content/levels'
import { BodyDetails } from './BodyDetails'
import { ChartWheel } from './ChartWheel'
import { LevelBadge, LevelKey } from './DataLevels'
import { AnglesTable, AspectGrid, PositionsTable } from './Tables'

interface Props {
  wheelChart: Chart
  transit: Chart | null
  aspects: readonly Aspect[]
  crossAspects: readonly Aspect[]
  bodies: readonly BodyId[]
  orientation: 'asc' | 'aries'
  timeUnknown: boolean
  selected: string | null
  onSelect: (id: string | null) => void
  /** Playback controls, placed right under the animated picture. */
  timeBar: ReactNode
}

export function ChartView({ wheelChart, transit, aspects, crossAspects, bodies, orientation, timeUnknown, selected, onSelect, timeBar }: Props) {
  const gridIds: readonly string[] = [...bodies, 'asc', 'mc']
  const detailChart = transit ?? wheelChart
  return (
    <div className="chart-view">
      <div className="chart-view__wheel">
        <div className="chart-view__player">
          <ChartWheel
            chart={wheelChart} transit={transit} bodies={bodies} aspects={aspects} crossAspects={crossAspects}
            orientation={orientation} selected={selected} onSelect={onSelect}
            title={transit ? 'Thème natal (intérieur) et transits (couronne extérieure)' : 'Roue du thème'}
          />
          {timeBar}
        </div>
        {transit && (
          <p className="legend-note">Intérieur : thème natal. Couronne extérieure : positions au moment affiché, reliées au natal par les aspects de transit (orbes réduits).</p>
        )}
        {timeUnknown && <p className="warning">Heure de naissance inconnue : midi est utilisé ; Ascendant, maisons et Lune sont indicatifs.</p>}
      </div>
      <div className="chart-view__side">
        {selected && (
          <BodyDetails
            chart={detailChart} id={selected}
            aspects={transit ? crossAspects : aspects} hidden={!gridIds.includes(selected)} onClose={() => onSelect(null)}
          />
        )}
        <section className="panel" aria-labelledby="positions-title">
          <h2 id="positions-title">Positions</h2>
          <LevelKey items={LEVEL_ITEMS.positions.filter(([level]) => level < 3 || !transit)} />
          <PositionsTable chart={wheelChart} transit={transit} bodies={bodies} selected={selected} onSelect={onSelect} />
        </section>
        <section className="panel" aria-labelledby="angles-title">
          <div className="card__header">
            <h2 id="angles-title">Angles et maisons</h2>
            <LevelBadge level={2} />
          </div>
          <AnglesTable chart={wheelChart} />
        </section>
        <section className="panel" aria-labelledby="grid-title">
          <h2 id="grid-title">Aspects {transit ? 'natals' : ''}</h2>
          <LevelKey items={LEVEL_ITEMS.aspectGrid} />
          <AspectGrid aspects={aspects} ids={gridIds} selected={selected} onSelect={onSelect} />
        </section>
      </div>
    </div>
  )
}
