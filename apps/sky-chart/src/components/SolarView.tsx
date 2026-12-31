// React wrapper of the heliocentric 3D view, with the explanation of apparent retrograde motion.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Chart } from '../astro/chart'
import { BODIES, PLANET_IDS, type BodyId, type PlanetId } from '../astro/zodiac'
import { isWebGLAvailable } from '../three/SkyScene'
import { colorName } from '../content/colors'
import { SOLAR_COLORS, solarLegend } from '../content/legend'
import { SolarScene, type SolarPreset } from '../three/SolarScene'
import { LevelBadge } from './DataLevels'
import { LegendChips } from './SceneLegend'

interface Props {
  chart: Chart
  bodies: readonly BodyId[]
  selected: string | null
  /** Playback controls, placed right under the animated picture. */
  timeBar: ReactNode
}

export function SolarView({ chart, bodies, selected, timeBar }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<SolarScene | null>(null)
  const [supported] = useState(isWebGLAvailable)
  const [preset, setPreset] = useState<SolarPreset>('inner')

  useEffect(() => {
    if (!supported || !containerRef.current) return undefined
    const scene = new SolarScene(containerRef.current)
    sceneRef.current = scene
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [supported])

  useEffect(() => {
    sceneRef.current?.update({
      utcMs: chart.utcMs,
      sunLongitude: chart.points.sun.lon,
      bodies: PLANET_IDS.filter((id) => bodies.includes(id)).map((id: PlanetId) => ({
        id, color: BODIES[id].color, glyph: BODIES[id].glyph, retrograde: chart.points[id].retrograde,
      })),
      selected,
    })
  }, [chart, bodies, selected, preset])

  const choose = (next: SolarPreset) => {
    setPreset(next)
    sceneRef.current?.setPreset(next)
  }

  const retrograde = PLANET_IDS.filter((id) => chart.points[id].retrograde)
  return (
    <div className="solar">
      <div className="solar__scene">
        {supported ? (
          <div className="scene">
            <div ref={containerRef} className="scene__canvas" role="img" aria-label="Système solaire en 3D, vu de dessus" />
            <div className="scene__toolbar" role="toolbar" aria-label="Échelle">
              <div className="segmented" role="group">
                <button type="button" aria-pressed={preset === 'inner'} onClick={() => choose('inner')}>Planètes intérieures</button>
                <button type="button" aria-pressed={preset === 'outer'} onClick={() => choose('outer')}>Système complet</button>
              </div>
            </div>
            <p className="scene__hint">Distances et orbites à l’échelle ; tailles des planètes et distance Terre-Lune exagérées.</p>
          </div>
        ) : (
          <div className="scene scene--fallback" role="note"><p>La vue 3D nécessite WebGL.</p></div>
        )}
        {timeBar}
        {supported && <LegendChips items={solarLegend(bodies)} label="Légende du système solaire" />}
      </div>
      <aside className="panel solar__explain">
        <div className="card__header">
          <h3>Lire cette vue</h3>
          <LevelBadge level={1} />
        </div>
        <p>
          Chaque ellipse colorée est l’orbite d’une planète autour du Soleil, à l’échelle (la Terre en {colorName(SOLAR_COLORS.earthOrbit)}) ;
          la petite ellipse autour de la Terre est l’orbite de la Lune, dont la distance est multipliée par 60. Le cercle extérieur
          est le zodiaque : un anneau de directions centré sur la Terre.
        </p>
        <p>
          Les traits partent de la Terre vers chaque astre et se prolongent jusqu’au zodiaque, centré sur la Terre :
          c’est ainsi qu’on obtient la position géocentrique utilisée par le thème.
        </p>
        <p>
          Faites avancer le temps : quand la Terre, plus rapide, dépasse une planète extérieure (ou qu’une planète
          intérieure la dépasse), la ligne de visée recule sur le zodiaque. C’est la <strong>rétrogradation</strong>,
          un effet de perspective. Les lignes pointillées signalent les planètes rétrogrades.
        </p>
        <p className="muted">
          {retrograde.length
            ? `Rétrogrades à cet instant : ${retrograde.map((id) => BODIES[id].name).join(', ')}.`
            : 'Aucune planète rétrograde à cet instant.'}
        </p>
      </aside>
    </div>
  )
}
