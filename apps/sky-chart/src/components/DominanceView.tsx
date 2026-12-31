// Dominantes view: planets ranked by a configurable profile, the reasons for each score and the angles on the wheel.
import { useMemo, useState } from 'react'
import type { Chart } from '../astro/chart'
import { PLANET_IDS, type PlanetId } from '../astro/zodiac'
import { DOMINANCE_DISCLAIMER, WARNING_TEXTS } from '../content/dominance'
import type { DominanceConfig } from '../dominance/config'
import { computeDominance } from '../dominance/engine'
import type { DominancePreferences } from '../state/storage'
import { ChartWheel } from './ChartWheel'
import { LevelBadge } from './DataLevels'
import { DispositorGraph } from './DispositorGraph'
import { DominanceBars } from './DominanceBars'
import { DominanceCompare } from './DominanceCompare'
import { DominanceConfigPanel } from './DominanceConfigPanel'
import { DominanceDetail } from './DominanceDetail'

interface Props {
  chart: Chart
  timeUnknown: boolean
  /** Local date of the moment shown when the chart is recomputed away from the birth; null for the natal chart. */
  momentLabel: string | null
  prefs: DominancePreferences
  onPrefs: (prefs: DominancePreferences) => void
  orientation: 'asc' | 'aries'
  onToast: (message: string) => void
}

export function DominanceView({ chart, timeUnknown, momentLabel, prefs, onPrefs, orientation, onToast }: Props) {
  const config = prefs.config
  const result = useMemo(() => computeDominance(chart, config, { timeUnknown }), [chart, config, timeUnknown])
  const [chosen, setChosen] = useState<PlanetId | null>(null)
  const selected = result.planets.find((p) => p.id === chosen) ?? result.planets[0]
  const select = (id: string | null) => {
    if (id && (PLANET_IDS as readonly string[]).includes(id)) setChosen(id as PlanetId)
  }
  const setConfig = (next: DominanceConfig) => onPrefs({ ...prefs, config: next })

  return (
    <div className="dominance">
      {momentLabel && (
        <p className="notice" role="note">
          Thème recalculé pour le {momentLabel} : le classement décrit cet instant, pas la naissance.
        </p>
      )}
      {result.warnings.map((w) => <p key={w.code} className="warning">{WARNING_TEXTS[w.code](w)}</p>)}
      <div className="dominance__layout">
        <DominanceConfigPanel config={config} onChange={setConfig} onToast={onToast} />
        <div className="dominance__main">
          <section className="panel" aria-labelledby="dominance-title">
            <div className="card__header">
              <h2 id="dominance-title">Planètes dominantes</h2>
              <LevelBadge level={3} />
              <span className="muted" title="Empreinte des paramètres de calcul : deux profils de même empreinte donnent les mêmes scores">
                {result.methodology.label} · v{result.methodology.version} · empreinte {result.methodology.fingerprint}
              </span>
            </div>
            <DominanceBars result={result} selected={selected.id} onSelect={select} />
            <p className="card__note">{DOMINANCE_DISCLAIMER}</p>
          </section>
          <div className="dominance__pair">
            <DominanceDetail planet={selected} result={result} chart={chart} />
            <section className="panel" aria-labelledby="dominance-wheel-title">
              <h3 id="dominance-wheel-title">Angularité</h3>
              <ChartWheel
                chart={chart} bodies={PLANET_IDS} aspects={[]} orientation={orientation} selected={selected.id} onSelect={select}
                compact showAspects={false} title="Roue du thème : zones d’orbe autour des angles"
                angularity={{ orb: config.angularity.maxOrb, weights: config.angularity.angleWeights }}
              />
              <p className="legend-note">
                Zones à moins de {config.angularity.maxOrb}° des angles, plus marquées pour les angles de poids élevé ; les planètes qui s’y trouvent sont cerclées.
              </p>
            </section>
          </div>
          <div className="dominance__pair">
            <DispositorGraph dispositors={result.dispositors} selected={selected.id} onSelect={select} />
            <DominanceCompare
              chart={chart} timeUnknown={timeUnknown} result={result}
              compareWith={prefs.compareWith} onCompareWith={(id) => onPrefs({ ...prefs, compareWith: id })}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
