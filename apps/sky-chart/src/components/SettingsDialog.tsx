// Display and calculation settings: house system, nodes, visible bodies, aspects and orbs, wheel and 3D layers.
import { useEffect, useRef, type ReactNode } from 'react'
import {
  ASPECTS, BODIES, BODY_IDS, CATEGORY_LABELS, HOUSE_SYSTEM_LABELS, HOUSE_SYSTEMS, type AspectId, type BodyCategory, type BodyId, type HouseSystem,
} from '../astro/zodiac'
import { ORB_SET_IDS, ORB_SETS, type OrbSetId } from '../astro/orbs'
import { LAYER_LABELS } from '../content/legend'
import { formatNumber } from '../format'
import { DEFAULT_PREFERENCES, type Layers, type Preferences } from '../state/storage'

interface Props {
  prefs: Preferences
  onChange: (prefs: Preferences) => void
  onClose: () => void
}

const orbText = (orb: number) => formatNumber(orb, Number.isInteger(orb) ? 0 : 1)

const ORB_HINTS: Readonly<Record<OrbSetId, string>> = {
  skychart: 'Aspects majeurs : orbe +2° avec le Soleil ou la Lune (+1° pour le sextile) ; ×0,6 pour Chiron, les points calculés et les angles ; ×0,3 en transit.',
  astrotheme: 'Table publiée par Astrothème, avec les orbes un peu plus larges que ses listes montrent pour le semi-sextile, le quintile et le biquintile : +0,3° pour chaque luminaire ; aucune réduction pour les angles ; 3° au plus pour Chiron et les points calculés ; ×0,3 en transit. Les listes de ce site comprennent les aspects mineurs (à cocher ci-dessus), mais pas ceux de Chiron ni des points calculés.',
  astrodienst: 'Orbes des feuilles de données d’Astro.com, déduits de cinq thèmes : les mêmes pour les luminaires, Chiron et les angles ; moitié moins pour les points calculés ; ×0,3 en transit. Ces feuilles comprennent les aspects mineurs (à cocher ci-dessus), avec le nœud moyen.',
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset className="settings__section"><legend>{title}</legend>{children}</fieldset>
}

export function SettingsDialog({ prefs, onChange, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  const chart = prefs.chart
  const setChart = (patch: Partial<Preferences['chart']>) => onChange({ ...prefs, chart: { ...chart, ...patch } })
  const toggleBody = (id: BodyId) => onChange({
    ...prefs, bodies: prefs.bodies.includes(id) ? prefs.bodies.filter((b) => b !== id) : BODY_IDS.filter((b) => b === id || prefs.bodies.includes(b)),
  })
  const toggleAspect = (id: AspectId) => setChart({
    aspects: chart.aspects.includes(id) ? chart.aspects.filter((a) => a !== id) : ASPECTS.map((a) => a.id).filter((a) => a === id || chart.aspects.includes(a)),
  })
  const categories = [...new Set(BODY_IDS.map((id) => BODIES[id].category))] as BodyCategory[]

  return (
    <dialog ref={ref} className="dialog dialog--drawer" aria-labelledby="settings-title" onClose={onClose} onCancel={onClose}>
      <div className="dialog__body">
        <header className="dialog__header">
          <h2 id="settings-title">Réglages</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fermer">×</button>
        </header>

        <Section title="Calcul">
          <label htmlFor="house-system">Système de maisons</label>
          <select id="house-system" value={chart.houseSystem} onChange={(e) => setChart({ houseSystem: e.target.value as HouseSystem })}>
            {HOUSE_SYSTEMS.map((s) => <option key={s} value={s}>{HOUSE_SYSTEM_LABELS[s]}</option>)}
          </select>
          <label htmlFor="node-type">Nœud lunaire</label>
          <select id="node-type" value={chart.nodeType} onChange={(e) => setChart({ nodeType: e.target.value === 'mean' ? 'mean' : 'true' })}>
            <option value="true">Nœud vrai (osculateur)</option>
            <option value="mean">Nœud moyen</option>
          </select>
          <label htmlFor="lilith-type">Lilith (Lune noire)</label>
          <select id="lilith-type" value={chart.lilithType} onChange={(e) => setChart({ lilithType: e.target.value === 'true' ? 'true' : 'mean' })}>
            <option value="mean">Lilith moyenne (apogée moyen)</option>
            <option value="true">Lilith vraie (apogée osculateur)</option>
          </select>
          <p className="field__hint">La Lilith vraie oscille jusqu’à 30° autour de la moyenne. Calculée ici à moins de 1′ en général (4′ au plus) de la Swiss Ephemeris.</p>
        </Section>

        <Section title="Astres et points affichés">
          {categories.map((category) => (
            <div key={category} className="settings__group">
              <span className="settings__group-title">{CATEGORY_LABELS[category]}</span>
              <div className="checks">
                {BODY_IDS.filter((id) => BODIES[id].category === category).map((id) => (
                  <label key={id} className="check">
                    <input type="checkbox" checked={prefs.bodies.includes(id)} onChange={() => toggleBody(id)} />
                    <span className="glyph" style={{ color: BODIES[id].color }}>{BODIES[id].glyph}</span> {BODIES[id].name}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </Section>

        <Section title="Aspects">
          {[true, false].map((major) => (
            <div key={String(major)} className="settings__group">
              <span className="settings__group-title">{major ? 'Majeurs' : 'Mineurs'}</span>
              <div className="checks">
                {ASPECTS.filter((a) => a.major === major).map((a) => (
                  <label key={a.id} className="check">
                    <input type="checkbox" checked={chart.aspects.includes(a.id)} onChange={() => toggleAspect(a.id)} />
                    <span className="glyph">{a.glyph}</span> {a.name} <span className="muted">{a.angle}° · orbe {orbText(ORB_SETS[chart.orbSet].orbs[a.id])}°</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          <label htmlFor="orb-set">Jeu d’orbes</label>
          <select id="orb-set" value={chart.orbSet} onChange={(e) => setChart({ orbSet: e.target.value as OrbSetId })}>
            {ORB_SET_IDS.map((id) => <option key={id} value={id}>{ORB_SETS[id].label}</option>)}
          </select>
          <label htmlFor="orb-factor">Tolérance des orbes : ×{formatNumber(chart.orbFactor, 2)}</label>
          <input id="orb-factor" type="range" min={0.5} max={1.5} step={0.05} value={chart.orbFactor}
            onChange={(e) => setChart({ orbFactor: Number(e.target.value) })} />
          <p className="field__hint">{ORB_HINTS[chart.orbSet]}</p>
        </Section>

        <Section title="Roue">
          <div className="segmented" role="radiogroup" aria-label="Orientation">
            <button type="button" role="radio" aria-checked={prefs.wheelOrientation === 'asc'} onClick={() => onChange({ ...prefs, wheelOrientation: 'asc' })}>Ascendant à gauche</button>
            <button type="button" role="radio" aria-checked={prefs.wheelOrientation === 'aries'} onClick={() => onChange({ ...prefs, wheelOrientation: 'aries' })}>0° Bélier à gauche</button>
          </div>
        </Section>

        <Section title="Vue 3D (vue libre)">
          <div className="checks">
            {(Object.keys(LAYER_LABELS) as (keyof Layers)[]).map((key) => (
              <label key={key} className="check">
                <input type="checkbox" checked={prefs.layers[key]} onChange={(e) => onChange({ ...prefs, layers: { ...prefs.layers, [key]: e.target.checked } })} />
                {LAYER_LABELS[key]}
              </label>
            ))}
          </div>
          <label htmlFor="lat-scale">Latitudes écliptiques amplifiées : ×{prefs.latitudeScale}</label>
          <input id="lat-scale" type="range" min={1} max={8} step={1} value={prefs.latitudeScale}
            onChange={(e) => onChange({ ...prefs, latitudeScale: Number(e.target.value) })} />
          <p className="field__hint">×1 montre les latitudes réelles ; l’amplification ne sert qu’à rendre visible l’écart à l’écliptique.</p>
        </Section>

        <footer className="dialog__footer">
          <button type="button" className="button button--ghost" onClick={() => onChange(DEFAULT_PREFERENCES)}>Réglages par défaut</button>
          <span className="spacer" />
          <button type="button" className="button button--primary" onClick={onClose}>Fermer</button>
        </footer>
      </div>
    </dialog>
  )
}
