// Guided reading of the chart, in the order of the reading contract: personality traits, eight steps, twelve life themes.
import { useMemo } from 'react'
import type { Chart } from '../astro/chart'
import {
  areasText, LINK_LABELS, linkEvidence, PERSONALITY_DISCLAIMER, PERSONALITY_TITLE, STEPS_TITLE, supportStrength, supportText, THEMES_TITLE, traitText, unreadText,
} from '../content/reading'
import type { DominanceConfig } from '../dominance/config'
import { readChart, type Reading } from '../reading/reading'
import { Unread } from './AnalysisParts'
import { ReadingSteps } from './ReadingSteps'
import { ReadingThemes } from './ReadingThemes'

interface Props {
  chart: Chart
  timeUnknown: boolean
  /** Dominance profile in use: step 6 ranks the planets with it. */
  profile: DominanceConfig
  /** Local date of the moment shown when the chart is recomputed away from the birth; null for the natal chart. */
  momentLabel: string | null
  onSelect: (id: string) => void
}

function Personality({ reading: { facts, traits, links } }: { reading: Reading }) {
  return (
    <section className="panel" aria-labelledby="personality-title">
      <h2 id="personality-title">{PERSONALITY_TITLE}</h2>
      <p>{PERSONALITY_DISCLAIMER} Chaque trait cite les faits du thème sur lesquels il repose, du mieux étayé au moins étayé.</p>
      {!facts.timeKnown && <Unread>{`${unreadText(['l’Ascendant', 'le maître du thème', 'les astres proches d’un angle'])} Les traits qui viennent de la Lune sont à vérifier.`}</Unread>}
      {traits.length === 0 && <p>Aucune figure ni aucun aspect de moins de 3° ne donne un trait net dans ce thème.</p>}
      <ul className="traits">
        {traits.map(({ quality, supports }) => {
          const { name, resource, excess } = traitText(quality)
          return (
            <li key={quality} className="trait">
              <h3>{name} <span className="badge">{supportStrength(supports[0])}</span></h3>
              {areasText(supports) && <p className="trait__areas">Dans {areasText(supports)}</p>}
              <p><strong>Ressource</strong> : {resource}. <strong>Excès possible</strong> : {excess}.</p>
              <p className="muted">Appui : {supports.map((s) => supportText(s)).join(' ; ')}.</p>
            </li>
          )
        })}
      </ul>
      {traits.length > 1 && (
        <>
          <h3>Liens entre ces traits</h3>
          {links.length === 0 && <p>Aucun lien net entre ces traits.</p>}
          <ul className="plain-list">
            {links.map((link) => (
              <li key={link.traits.map((t) => t.quality).join('-')}>
                <strong>{link.traits.map((t) => traitText(t.quality).name).join(' / ')}</strong> : {LINK_LABELS[link.kind]}
                <span className="muted"> - {linkEvidence(link)}</span>
              </li>
            ))}
          </ul>
          <p className="card__note">Deux traits qui se contredisent peuvent se freiner ou alterner. Deux traits qui se renforcent peuvent s’appuyer l’un sur l’autre.</p>
        </>
      )}
    </section>
  )
}

export function AnalysisView({ chart, timeUnknown, profile, momentLabel, onSelect }: Props) {
  const reading = useMemo(() => readChart(chart, { timeUnknown, profile }), [chart, timeUnknown, profile])
  return (
    <div className="analysis">
      {momentLabel && (
        <p className="notice" role="note">
          Thème recalculé pour le {momentLabel} : les lectures ci-dessous décrivent cet instant, pas la naissance. Revenir à la naissance
          avec le bouton « Naissance » de la barre du bas, ou passer en mode transits.
        </p>
      )}
      {timeUnknown && (
        <p className="notice" role="note">
          Heure de naissance inconnue : le thème est calculé pour midi. Chaque partie dit ce qui n’est pas interprété ; la Lune peut être décalée de ±6°.
        </p>
      )}
      <Personality reading={reading} />
      <section className="analysis__part" aria-labelledby="steps-title">
        <h2 id="steps-title">{STEPS_TITLE}</h2>
        <ReadingSteps reading={reading} momentLabel={momentLabel} onSelect={onSelect} />
      </section>
      <section className="analysis__part" aria-labelledby="themes-title">
        <h2 id="themes-title">{THEMES_TITLE}</h2>
        <ReadingThemes reading={reading} />
      </section>
    </div>
  )
}
