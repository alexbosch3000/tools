// Learning view: the levels of the data, the A-to-Z course linked to the other views, the glossary and the method's limits.
import type { Chart } from '../astro/chart'
import { LEVEL_REMARKS, LEVELS_QUESTION, LEVELS_TITLE, sunByLevel } from '../content/levels'
import { GLOSSARY } from '../content/meanings'
import { LESSONS, type ViewId } from '../content/lessons'
import type { BirthInput } from '../state/birth'
import { LevelScale } from './DataLevels'

const VIEW_LABELS: Record<ViewId, string> = {
  explorer: 'Explorer en 3D', chart: 'Voir la carte', aspects: 'Voir les aspects', solar: 'Voir le système solaire', analysis: 'Voir l’analyse',
  dominance: 'Voir les dominantes', evolution: 'Voir l’évolution', learn: 'Apprendre',
}

interface Props {
  /** Natal chart, whose Sun is followed from one level to the next. */
  chart: Chart
  birth: BirthInput
  onNavigate: (view: ViewId, step?: number) => void
}

export function LearnView({ chart, birth, onNavigate }: Props) {
  return (
    <div className="learn">
      <section className="learn__course" aria-labelledby="course-title">
        <h2 id="course-title">Comprendre un thème astral, de A à Z</h2>
        <article className="panel lesson">
          <h3>Avant de commencer : {LEVELS_TITLE.toLowerCase()}</h3>
          <p>
            Dans un thème, tout n’a pas la même solidité. Une question sépare les données : <strong>{LEVELS_QUESTION}</strong> Voici le Soleil de ce
            thème, d’un niveau à l’autre.
          </p>
          <LevelScale trail={sunByLevel(chart, birth)} />
          <ul className="plain-list">{LEVEL_REMARKS.map((text) => <li key={text.slice(0, 24)}>{text}</li>)}</ul>
        </article>
        {LESSONS.map((lesson) => (
          <article key={lesson.title} className="panel lesson">
            <h3>{lesson.title}</h3>
            {lesson.paragraphs.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
            <button type="button" className="button" onClick={() => onNavigate(lesson.view, lesson.step)}>
              {VIEW_LABELS[lesson.view]}{lesson.step ? ` · étape ${lesson.step}` : ''} →
            </button>
          </article>
        ))}
      </section>
      <aside className="learn__aside">
        <section className="panel" aria-labelledby="glossary-title">
          <h2 id="glossary-title">Glossaire</h2>
          <dl className="glossary">
            {GLOSSARY.map((g) => (
              <div key={g.term}>
                <dt>{g.term}</dt>
                <dd>{g.text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="panel" aria-labelledby="about-title">
          <h2 id="about-title">Précision et limites</h2>
          <ul className="plain-list">
            <li>Positions calculées par Astronomy Engine (VSOP87, théorie lunaire de Brown) : précision de l’ordre de la minute d’arc, vérifiée contre la Swiss Ephemeris.</li>
            <li>Zodiaque tropical, positions géocentriques apparentes, écliptique vraie de la date. Pas de zodiaque sidéral ni d’astéroïdes ; Chiron vient d’une table de positions de la NASA (JPL Horizons), interpolée à la seconde d’arc.</li>
            <li>Heure légale historique issue de la base IANA, avec son historique complet avant 1970 ; elle ne connaît pourtant qu’une ville par fuseau, et une région voisine a pu suivre une autre heure : vérifiez l’instant UT affiché et utilisez au besoin un décalage manuel.</li>
            <li>Les données saisies restent dans votre navigateur. Un lien partagé contient les données de naissance dans l’URL (partie après #, non transmise au serveur) ; un fichier exporté contient aussi ces données.</li>
            <li>L’astrologie est une tradition symbolique ; aucune étude contrôlée n’a démontré de pouvoir prédictif. Les textes proposés sont des mots-clés traditionnels.</li>
          </ul>
        </section>
      </aside>
    </div>
  )
}
