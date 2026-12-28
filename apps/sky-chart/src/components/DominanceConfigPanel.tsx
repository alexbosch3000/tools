// Profile of the dominance engine: preset, weights, main conventions, aspect orbs, and the profile as a JSON file.
import { useState, type ChangeEvent } from 'react'
import { ASPECTS, type AspectId } from '../astro/zodiac'
import { RULERSHIP_SYSTEMS } from '../astro/dignities'
import { FAMILY_INFO, RULERSHIP_SYSTEM_LABELS } from '../content/dominance'
import {
  CONFIG_FORMAT_VERSION, FAMILIES, hasReadableVersion, matchingPreset, parseDominanceConfig, PRESETS, presetById, renameIfEdited, toConfigFile, weightShares, type DominanceConfig,
} from '../dominance/config'
import { formatNumber } from '../format'
import { copyText } from './clipboard'
import { download } from './download'

interface Props {
  config: DominanceConfig
  onChange: (config: DominanceConfig) => void
  onToast: (message: string) => void
}

/** A number typed in a field, kept only when it falls in the range. */
const inRange = (text: string, min: number, max: number): number | null => {
  const value = Number(text.replace(',', '.'))
  return text.trim() !== '' && Number.isFinite(value) && value >= min && value <= max ? value : null
}

export function DominanceConfigPanel({ config, onChange, onToast }: Props) {
  const [pasted, setPasted] = useState('')
  const [report, setReport] = useState<{ error?: string; issues?: string[] } | null>(null)
  const preset = matchingPreset(config)
  const shares = weightShares(config)
  const json = `${JSON.stringify(toConfigFile(config), null, 2)}\n`

  const edit = (change: (draft: DominanceConfig) => void) => {
    const draft = structuredClone(config)
    change(draft)
    onChange(renameIfEdited(draft))
  }
  const apply = (text: string) => {
    let value: unknown
    try {
      value = JSON.parse(text)
    } catch {
      setReport({ error: 'Ce texte n’est pas du JSON valide.' })
      return
    }
    const parsed = parseDominanceConfig(value)
    if (!parsed) {
      setReport({ error: 'Ce fichier n’est pas un profil de dominantes.' })
      return
    }
    if (!hasReadableVersion(value)) {
      setReport({ error: `Ce profil est écrit dans une autre version du format : seule la version ${CONFIG_FORMAT_VERSION} est lue.` })
      return
    }
    const imported = renameIfEdited(parsed.config)
    onChange(imported)
    setReport({ issues: parsed.issues })
    onToast(`Profil « ${imported.label} » importé.`)
  }
  const importFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 100_000) {
      setReport({ error: 'Fichier trop volumineux pour un profil (100 Ko au plus).' })
      return
    }
    file.text().then(apply, () => setReport({ error: 'Lecture du fichier impossible.' }))
  }
  const copy = () => copyText(json).then((copied) => onToast(copied
    ? 'Profil copié dans le presse-papiers.'
    : 'Copie impossible : autorisez l’accès au presse-papiers ou téléchargez le fichier.'))

  return (
    <aside className="panel dominance-config" aria-labelledby="dominance-config-title">
      <h3 id="dominance-config-title">Profil d’analyse</h3>
      <label htmlFor="dominance-preset">Profil</label>
      <select id="dominance-preset" value={preset?.id ?? 'custom'} onChange={(e) => { const next = presetById(e.target.value); if (next) onChange(next) }}>
        {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        {!preset && <option value="custom" disabled>{config.label}</option>}
      </select>
      <p className="field__hint">Version {config.version}. Exemples de pondération, pas des méthodes officielles.</p>
      {(config.dignities.term !== 0 || config.dignities.triplicity !== 0) && (
        <p className="field__hint">Termes égyptiens et triplicités de Dorothée de Sidon : Lilly, dont le profil traditionnel reprend une partie des points, emploie d’autres tables. Ne sont pas comptées : la marche directe, la distance qui libère des rayons du Soleil, la position orientale ou occidentale.</p>
      )}

      <fieldset className="field">
        <legend>Pondérations</legend>
        {FAMILIES.map((f) => (
          <div key={f} className="weight">
            <label htmlFor={`weight-${f}`}>
              <span className="family-legend__swatch" style={{ background: FAMILY_INFO[f].color }} aria-hidden="true" />
              {FAMILY_INFO[f].name} <span className="muted">{config.weights[f]} → {formatNumber(shares[f], 0)} %</span>
            </label>
            <input id={`weight-${f}`} type="range" min={0} max={100} step={5} value={config.weights[f]}
              onChange={(e) => edit((d) => { d.weights[f] = Number(e.target.value) })} />
          </div>
        ))}
      </fieldset>

      <fieldset className="field">
        <legend>Système de maîtrises</legend>
        <div className="segmented segmented--small" role="radiogroup" aria-label="Système de maîtrises">
          {RULERSHIP_SYSTEMS.map((system) => (
            <button key={system} type="button" role="radio" aria-checked={config.rulershipSystem === system}
              onClick={() => edit((d) => { d.rulershipSystem = system })}>{RULERSHIP_SYSTEM_LABELS[system]}</button>
          ))}
        </div>
        <p className="field__hint">Qui gouverne le Scorpion, le Verseau et les Poissons. Agit sur les maîtrises, les domiciles et exils, et les dispositeurs.</p>
      </fieldset>

      <label htmlFor="angular-orb">Orbe des angles : {formatNumber(config.angularity.maxOrb, 0)}°</label>
      <input id="angular-orb" type="range" min={1} max={30} step={1} value={config.angularity.maxOrb}
        onChange={(e) => edit((d) => { d.angularity.maxOrb = Number(e.target.value) })} />

      <details>
        <summary>Aspects comptés, orbes et points</summary>
        <table className="data-table data-table--compact aspect-rules">
          <thead><tr><th scope="col">Aspect</th><th scope="col">Orbe (°)</th><th scope="col">Points</th></tr></thead>
          <tbody>
            {ASPECTS.map((a) => {
              const rule = config.aspects.types[a.id]
              const set = (key: 'orb' | 'weight', text: string) => {
                const value = inRange(text, 0, key === 'orb' ? 30 : 10)
                if (value !== null) edit((d) => { d.aspects.types[a.id as AspectId] = { orb: rule?.orb ?? 0, weight: rule?.weight ?? 1, [key]: value } })
              }
              return (
                <tr key={a.id}>
                  <th scope="row"><span className="glyph">{a.glyph}</span> {a.name}</th>
                  <td><input type="number" min={0} max={30} step={0.5} aria-label={`Orbe ${a.name}`} value={rule?.orb ?? 0} onChange={(e) => set('orb', e.target.value)} /></td>
                  <td><input type="number" min={0} max={10} step={0.1} aria-label={`Points ${a.name}`} value={rule?.weight ?? 0} onChange={(e) => set('weight', e.target.value)} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="field__hint">Orbe 0 : aspect non compté. Les points décroissent jusqu’à 0 à la limite de l’orbe. Les autres paramètres se règlent dans le fichier JSON.</p>
      </details>

      <div className="dominance-config__actions">
        <button type="button" className="button" onClick={copy}>Copier le JSON</button>
        <button type="button" className="button" onClick={() => download(`profil-dominantes-${config.id}.json`, json, 'application/json;charset=utf-8')}>Télécharger</button>
        <label className="button">
          Importer un fichier
          <input type="file" accept="application/json,.json" className="sr-only" onChange={importFile} />
        </label>
      </div>
      <details>
        <summary>Importer depuis un texte</summary>
        <label htmlFor="dominance-paste" className="sr-only">Profil JSON</label>
        <textarea id="dominance-paste" rows={6} className="export__preview" value={pasted} spellCheck={false} onChange={(e) => setPasted(e.target.value)} />
        <button type="button" className="button" disabled={!pasted.trim()} onClick={() => apply(pasted)}>Appliquer</button>
      </details>
      {report?.error && <p className="warning" role="alert">{report.error}</p>}
      {report?.issues && report.issues.length > 0 && (
        <div className="notice" role="status">
          Valeurs remplacées par celles du profil par défaut :
          <ul className="plain-list">{report.issues.map((i) => <li key={i}>{i}</li>)}</ul>
        </div>
      )}
    </aside>
  )
}
