// Level of the data shown: a tag, a badge that opens the scale, the key of a panel, and the scale itself.
import { DATA_LEVELS, LEVELS_QUESTION, LEVELS_TITLE, type DataLevel, type LevelItems } from '../content/levels'

const HELP_ID = 'levels-help'

const Label = ({ level }: { level: DataLevel }) => <><span className="sr-only">Niveau </span>{level} {DATA_LEVELS[level].name}</>

/** Plain label, for a place that cannot hold a button or that already shows the scale. */
export const LevelTag = ({ level }: { level: DataLevel }) => <span className={`level level--${level}`}><Label level={level} /></span>

/** Label that opens the scale (`LevelsHelp`), from any view and without leaving it. */
export const LevelBadge = ({ level }: { level: DataLevel }) => (
  <button type="button" className={`level level--${level}`} popoverTarget={HELP_ID} title={DATA_LEVELS[level].definition}><Label level={level} /></button>
)

/** What a panel shows at each level, on one line. */
export function LevelKey({ items }: { items: LevelItems }) {
  if (items.length === 0) return null
  return (
    <ul className="level-key" aria-label="Niveau des données">
      {items.map(([level, what]) => <li key={level}><LevelBadge level={level} /> {what}</li>)}
    </ul>
  )
}

/** The five levels; `trail` replaces the examples by what one chart says at each of them. */
export function LevelScale({ trail }: { trail?: readonly string[] }) {
  return (
    <ol className="level-scale">
      {DATA_LEVELS.map(({ level, definition, examples }) => (
        <li key={level}>
          <LevelTag level={level} />
          <span>{definition}</span>
          <span className={trail ? 'level-scale__trail' : 'muted'}>{trail ? trail[level] : `Exemples : ${examples}.`}</span>
        </li>
      ))}
    </ol>
  )
}

/** The scale over the current view, opened by every badge; it closes with Escape or a click outside. */
export function LevelsHelp() {
  return (
    <div id={HELP_ID} popover="auto" className="levels-help" role="dialog" aria-labelledby="levels-help-title">
      <header className="dialog__header">
        <h2 id="levels-help-title">{LEVELS_TITLE}</h2>
        <button type="button" className="icon-button" popoverTarget={HELP_ID} popoverTargetAction="hide" aria-label="Fermer">×</button>
      </header>
      <p>{LEVELS_QUESTION} Au niveau 1, oui. À partir du niveau 2, non.</p>
      <LevelScale />
      <p className="muted">L’onglet « Apprendre » suit le Soleil du thème d’un niveau à l’autre.</p>
    </div>
  )
}
