// React wrapper of the 3D celestial sphere: builds the scene state from the chart, camera presets, hover card.
import { useEffect, useRef, useState } from 'react'
import type { Chart } from '../astro/chart'
import type { Houses } from '../astro/houses'
import { localSiderealDegrees } from '../astro/houses'
import { ASPECT_COLORS, ASPECTS, BODIES, type BodyId } from '../astro/zodiac'
import type { Layers } from '../state/storage'
import { isWebGLAvailable, SkyScene, type SkyFrame, type SkyView as ViewPreset } from '../three/SkyScene'
import { bodyLabel, formatNumber, formatPosition, roman } from '../format'

interface Props {
  chart: Chart
  houses: Houses
  bodies: readonly BodyId[]
  layers: Layers
  latitudeScale: number
  selected: string | null
  onSelect: (id: string | null) => void
}

const SIZES: Partial<Record<BodyId, number>> = { sun: 1.9, moon: 1.45, node: 0.7, lilith: 0.7, fortune: 0.7 }

export function SkyView({ chart, houses, bodies, layers, latitudeScale, selected, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<SkyScene | null>(null)
  const [supported] = useState(isWebGLAvailable)
  const [frame, setFrame] = useState<SkyFrame>('sky')
  const [view, setView] = useState<ViewPreset>('overview')
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null)
  const onSelectRef = useRef(onSelect)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    if (!supported || !containerRef.current) return undefined
    const scene = new SkyScene(containerRef.current)
    scene.onSelect = (id) => onSelectRef.current(id)
    scene.onHover = (id, x, y) => {
      const rect = containerRef.current?.getBoundingClientRect()
      setHover(id && rect ? { id, x: x - rect.left, y: y - rect.top } : null)
    }
    sceneRef.current = scene
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [supported])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const visible = new Set<string>(bodies)
    scene.update({
      utcMs: chart.utcMs,
      gast: chart.sky.gast,
      lst: localSiderealDegrees(chart.sky.gast, chart.place.lon),
      latitude: chart.place.lat,
      longitude: chart.place.lon,
      obliquity: chart.sky.obliquity,
      bodies: bodies.map((id) => ({
        id, lon: chart.points[id].lon, lat: chart.points[id].lat, color: BODIES[id].color, glyph: BODIES[id].glyph, size: SIZES[id] ?? 1,
      })),
      cusps: layers.houses ? houses.cusps : null,
      angles: layers.horizon ? { asc: houses.asc, mc: houses.mc } : null,
      aspects: layers.aspects
        ? chart.aspects.filter((a) => visible.has(a.a) && visible.has(a.b) && a.type !== 'conjunction').map((a) => {
          const info = ASPECTS.find((x) => x.id === a.type)!
          return { a: a.a, b: a.b, color: ASPECT_COLORS[info.nature], major: info.major }
        })
        : [],
      layers,
      frame,
      latitudeScale,
      selected,
    })
  }, [chart, houses, bodies, layers, latitudeScale, selected, frame, view])

  const choose = (next: ViewPreset) => {
    setView(next)
    sceneRef.current?.setView(next)
  }

  if (!supported) {
    return (
      <div className="scene scene--fallback" role="note">
        <p>La vue 3D nécessite WebGL, indisponible dans ce navigateur. La roue et les tableaux restent utilisables.</p>
      </div>
    )
  }

  const hovered = hover && (BODIES as Record<string, unknown>)[hover.id] ? chart.points[hover.id as BodyId] : null
  return (
    <div className="scene">
      <div ref={containerRef} className="scene__canvas" aria-label="Sphère céleste en 3D : glisser pour tourner, molette pour zoomer" role="img" />
      <div className="scene__toolbar" role="toolbar" aria-label="Point de vue 3D">
        <div className="segmented" role="group" aria-label="Caméra">
          {([['overview', 'Vue d’ensemble'], ['ecliptic', 'Face à l’écliptique'], ['observer', 'Depuis le lieu']] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => choose(id)}>{label}</button>
          ))}
        </div>
        {view !== 'observer' && (
          <div className="segmented" role="group" aria-label="Référentiel">
            <button type="button" aria-pressed={frame === 'sky'} onClick={() => setFrame('sky')} title="Les étoiles sont fixes, la Terre et l’horizon tournent">Ciel fixe</button>
            <button type="button" aria-pressed={frame === 'local'} onClick={() => setFrame('local')} title="L’horizon est fixe, le ciel tourne autour de la Terre">Horizon fixe</button>
          </div>
        )}
      </div>
      {hovered && hover && (
        <div className="scene__tooltip" style={{ left: hover.x + 14, top: hover.y + 14 }}>
          <strong style={{ color: BODIES[hovered.id].color }}>{BODIES[hovered.id].glyph} {bodyLabel(hovered.id)}</strong>
          <span>{formatPosition(hovered.lon)}{hovered.retrograde ? ' ℞' : ''}</span>
          <span>Maison {roman(hovered.house)} · hauteur {formatNumber(hovered.altitude, 1, true)}°</span>
        </div>
      )}
      <p className="scene__hint">Glisser pour tourner · molette ou pincement pour zoomer · cliquer un astre pour le détailler</p>
    </div>
  )
}
