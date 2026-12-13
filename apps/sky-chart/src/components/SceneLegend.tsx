// Legends of the 3D scenes: swatches of what is drawn, and layer toggles when the sphere view is free.
import { LAYER_LABELS, LEGEND, legendFor, type LegendItem, type LegendSwatch } from '../content/legend'
import type { Layers } from '../state/storage'

function Swatch({ swatch }: { swatch: LegendSwatch }) {
  const style = swatch.shape === 'dot' || swatch.shape === 'band' ? { background: swatch.color } : { borderTopColor: swatch.color }
  return (
    <span className="swatch-group">
      <span className={`swatch swatch--${swatch.shape}`} style={style} aria-hidden="true" />
      {swatch.caption && <span className={`swatch__caption${swatch.glyph ? ' glyph' : ''}`}>{swatch.caption}</span>}
    </span>
  )
}

const Swatches = ({ items }: { items: LegendSwatch[] }) => <>{items.map((s, i) => <Swatch key={i} swatch={s} />)}</>

/** Chips of the given items, with a collapsible detail of what each one means. */
export function LegendChips({ items, label }: { items: readonly LegendItem[]; label: string }) {
  return (
    <div className="scene-legend">
      <ul className="scene-legend__list" aria-label={label}>
        {items.map((item) => (
          <li key={item.id} title={item.text}>
            <Swatches items={item.swatches} />
            {item.label}
          </li>
        ))}
      </ul>
      <LegendDetails items={items} />
    </div>
  )
}

function LegendDetails({ items }: { items: readonly LegendItem[] }) {
  return (
    <details className="scene-legend__details">
      <summary>Détail de la légende</summary>
      <dl>
        {items.map((item) => (
          <div key={item.id}>
            <dt><Swatches items={item.swatches} />{item.label}</dt>
            <dd>{item.text}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

interface Props {
  /** Layers drawn by the scene. */
  layers: Layers
  /** When given, the legend lists every layer and toggles it; otherwise it lists what is drawn. */
  onToggle?: (layer: keyof Layers) => void
}

/** Legend of the celestial sphere; in the free view it doubles as the layer switches. */
export function SceneLegend({ layers, onToggle }: Props) {
  if (!onToggle) return <LegendChips items={legendFor(layers)} label="Légende de la vue 3D" />
  const toggles = (Object.keys(LAYER_LABELS) as (keyof Layers)[]).filter((layer) => LEGEND.some((e) => e.layer === layer))
  return (
    <div className="scene-legend">
      <ul className="scene-legend__list" aria-label="Couches de la vue 3D">
        {toggles.map((layer) => (
          <li key={layer}>
            <button type="button" aria-pressed={layers[layer]} onClick={() => onToggle(layer)} title={`Afficher ou masquer : ${LAYER_LABELS[layer]}`}>
              <Swatches items={LEGEND.filter((e) => e.layer === layer).flatMap((e) => e.swatches)} />
              {LAYER_LABELS[layer]}
            </button>
          </li>
        ))}
      </ul>
      <LegendDetails items={legendFor(layers, true)} />
    </div>
  )
}
