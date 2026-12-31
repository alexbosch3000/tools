// Export dialog: the whole chart as Markdown or JSON, to copy or download, for a later analysis by hand or by an AI assistant.
import { useEffect, useMemo, useRef, useState } from 'react'
import { DATA_LEVELS, type DataLevel } from '../content/levels'
import type { ChartExport, ExportLevel } from '../export/exportTypes'
import { exportFileName } from '../export/files'
import { toMarkdown } from '../export/markdown'
import { copyText } from './clipboard'
import { LevelTag } from './DataLevels'
import { download } from './download'

export type ExportPeriod = 0 | 3 | 12

export interface ExportOptions {
  /** Highest level of the data exported. */
  maxLevel: ExportLevel
  withMoment: boolean
  /** Months of transit events after the displayed moment; 0 for none. */
  months: ExportPeriod
  withPrompt: boolean
  withDominance: boolean
}

interface Props {
  /** Builds the data set; called with the options chosen in the dialog. */
  build: (options: ExportOptions) => ChartExport
  name: string
  localDate: string
  /** Local date of the displayed moment when it differs from the birth, otherwise null. */
  momentLabel: string | null
  /** Name of the dominance profile in use, shown next to its option. */
  dominanceLabel: string
  onToast: (message: string) => void
  onClose: () => void
}

type Format = 'md' | 'json'

/** Level reached when the box of a level is ticked, or cleared: each level rests on the one before it. */
const levelAfter = (level: DataLevel, checked: boolean) => Math.max(2, checked ? level : level - 1) as ExportLevel

const PERIODS: readonly { months: ExportPeriod; label: string }[] = [
  { months: 0, label: 'Aucun' }, { months: 3, label: '3 mois' }, { months: 12, label: '1 an' },
]

export function ExportDialog({ build, name, localDate, momentLabel, dominanceLabel, onToast, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  // The data is frozen at the moment the dialog opens: a playing time bar must not change it under the reader.
  const [frozenBuild] = useState(() => build)
  const [format, setFormat] = useState<Format>('md')
  const [maxLevel, setMaxLevel] = useState<ExportLevel>(3)
  const [withMoment, setWithMoment] = useState(momentLabel !== null)
  const [months, setMonths] = useState<ExportPeriod>(0)
  const [withPrompt, setWithPrompt] = useState(true)
  const [withDominance, setWithDominance] = useState(true)

  const text = useMemo(() => {
    const data = frozenBuild({ maxLevel, withMoment: withMoment && momentLabel !== null, months, withPrompt, withDominance })
    return format === 'md' ? toMarkdown(data) : `${JSON.stringify(data, null, 2)}\n`
  }, [frozenBuild, format, maxLevel, withMoment, momentLabel, months, withPrompt, withDominance])

  const kilobytes = Math.max(1, Math.round(new Blob([text]).size / 1024))
  const fileName = exportFileName(name, localDate, format)

  const copy = () => {
    copyText(text).then((copied) => onToast(copied
      ? 'Export copié dans le presse-papiers.'
      : 'Copie impossible : autorisez l’accès au presse-papiers ou téléchargez le fichier.'))
  }

  return (
    <dialog ref={ref} className="dialog dialog--drawer" aria-labelledby="export-title" onClose={onClose} onCancel={onClose}>
      <div className="dialog__body">
        <header className="dialog__header">
          <h2 id="export-title">Exporter le thème</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fermer">×</button>
        </header>
        <p className="muted">
          Toutes les données utiles à une analyse, chacune avec son niveau : du fait déclaré à l’interprétation. Le fichier est produit dans votre
          navigateur ; il contient les données de naissance.
        </p>

        <fieldset className="settings__section">
          <legend>Format</legend>
          <div className="segmented" role="radiogroup" aria-label="Format">
            <button type="button" role="radio" aria-checked={format === 'md'} onClick={() => setFormat('md')}>Markdown (lisible, à coller dans une IA)</button>
            <button type="button" role="radio" aria-checked={format === 'json'} onClick={() => setFormat('json')}>JSON (structuré)</button>
          </div>
          <p className="field__hint">
            Pour un assistant IA équipé du skill natal-chart-reading, choisissez JSON et cochez les cinq niveaux : ce skill ne lit pas le Markdown et part
            des traits de SkyChart. Pour les autres, choisissez Markdown avec la consigne d’analyse.
          </p>
        </fieldset>

        <fieldset className="settings__section">
          <legend>Niveaux de données</legend>
          <ul className="export__levels">
            {DATA_LEVELS.map(({ level, examples }) => (
              <li key={level}>
                <label className="check">
                  <input type="checkbox" checked={level <= maxLevel} disabled={level <= 2} onChange={(e) => setMaxLevel(levelAfter(level, e.target.checked))} />
                  <LevelTag level={level} /> <span>{examples}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="field__hint">
            Les niveaux 0 à 2 forment le thème : ils sont toujours présents. Sans le niveau 4, l’assistant IA interprète seul, à partir des données et non
            des mots de SkyChart. Sans le niveau 3, il déduit aussi les maîtres, les éléments et les dignités, avec plus de risques d’erreur.
          </p>
        </fieldset>

        <fieldset className="settings__section">
          <legend>Contenu</legend>
          <label className="check">
            <input type="checkbox" checked={withMoment && momentLabel !== null} disabled={momentLabel === null} onChange={(e) => setWithMoment(e.target.checked)} />
            Moment affiché{momentLabel ? ` (${momentLabel})` : ''}, lu avec les maisons natales
          </label>
          {momentLabel === null && <p className="field__hint">Avancez ou reculez le temps avec la barre de temps pour inclure un autre moment.</p>}
          <div className="export__period">
            <span id="export-period">Événements de transit après le moment affiché</span>
            <div className="segmented segmented--small" role="radiogroup" aria-labelledby="export-period">
              {PERIODS.map((p) => (
                <button key={p.months} type="button" role="radio" aria-checked={months === p.months} onClick={() => setMonths(p.months)}>{p.label}</button>
              ))}
            </div>
          </div>
          <p className="field__hint">Changements de signe, stations, entrées en maison et aspects exacts des planètes (Lune exclue) aux points natals.</p>
          <label className="check">
            <input type="checkbox" checked={withDominance && maxLevel > 2} disabled={maxLevel === 2} onChange={(e) => setWithDominance(e.target.checked)} />
            Dominantes planétaires du thème natal (niveau 3) : détail du profil « {dominanceLabel} », scores et rangs selon chaque profil fourni
          </label>
          <label className="check">
            <input type="checkbox" checked={withPrompt} onChange={(e) => setWithPrompt(e.target.checked)} />
            Ajouter une consigne d’analyse pour un assistant IA
          </label>
          <p className="field__hint">La consigne s’adapte aux niveaux et au contenu cochés.</p>
        </fieldset>

        <label htmlFor="export-preview">Aperçu ({kilobytes} Ko)</label>
        <textarea id="export-preview" className="export__preview" readOnly rows={12} value={text} spellCheck={false} />

        <footer className="dialog__footer">
          <button type="button" className="button button--primary" onClick={copy}>Copier</button>
          <button type="button" className="button" onClick={() => download(fileName, text, format === 'md' ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8')}>
            Télécharger {fileName}
          </button>
          <span className="spacer" />
          <button type="button" className="button button--ghost" onClick={onClose}>Fermer</button>
        </footer>
      </div>
    </dialog>
  )
}
