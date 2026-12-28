// The twelve life themes of the reading: eleven with their factors and what agrees or disagrees with them, then the tensions and what balances them.
import type { ReactNode } from 'react'
import { balance } from '../astro/analysis'
import {
  aspectText, balanceText, counterweightText, factorText, figureName, polesText, rolesText, structuralText, TENSIONS_QUESTION, TENSIONS_TITLE, THEME_TEXTS,
  themeUnread, unreadText,
} from '../content/reading'
import type { ReadingAspect } from '../reading/facts'
import type { Reading } from '../reading/reading'
import type { ThemeReading } from '../reading/themes'
import { Section, Unread } from './AnalysisParts'

const MAX_TENSIONS = 6

function Side({ title, aspects }: { title: string; aspects: ReadingAspect[] }) {
  return (
    <div>
      <h4>{title}</h4>
      {aspects.length ? <ul className="plain-list">{aspects.map((x) => <li key={`${x.a}-${x.b}`}>{aspectText(x)}</li>)}</ul> : <p className="muted">Aucun aspect notable.</p>}
    </div>
  )
}

function Theme({ theme, balanceSummary }: { theme: ThemeReading; balanceSummary: string }) {
  const { title, question } = THEME_TEXTS[theme.id]
  return (
    <Section title={title} summary={question}>
      {theme.unread.length > 0 && <Unread>{themeUnread(theme.unread)}</Unread>}
      <h4>Facteurs</h4>
      <dl className="factors">
        {theme.factors.map((factor, i) => {
          const { label, text } = factorText(factor, balanceSummary)
          return <div key={i}><dt>{label}</dt><dd>{text}</dd></div>
        })}
      </dl>
      <div className="sides">
        <Side title="Concordances" aspects={theme.agreeing} />
        <Side title="Discordances" aspects={theme.disagreeing} />
      </div>
    </Section>
  )
}

const Line = ({ label, children }: { label: string; children: ReactNode }) => <div><dt>{label}</dt><dd>{children}</dd></div>

function TensionsTheme({ reading: { facts, tensions: { ranked, secondary, structural } } }: { reading: Reading }) {
  const shown = ranked.slice(0, MAX_TENSIONS)
  return (
    <Section title={TENSIONS_TITLE} summary={TENSIONS_QUESTION}>
      {!facts.timeKnown && <Unread>{unreadText(['les angles', 'le maître du thème', 'les hémisphères'])}</Unread>}
      {shown.length === 0 && <p>Aucun aspect tendu entre planètes{facts.timeKnown && ' ou avec un angle'}.</p>}
      <ol className="tensions">
        {shown.map((t) => (
          <li key={`${t.aspect.a}-${t.aspect.b}`}>
            <h4>{polesText(t)}</h4>
            <dl className="factors">
              <Line label="Fait">{aspectText(t.aspect)}</Line>
              {rolesText(t) && <Line label="Poids">{rolesText(t)}</Line>}
              {t.figures.length > 0 && <Line label="Figure">{t.figures.map(figureName).join(' ; ')}</Line>}
              <Line label="Contrepoids">{counterweightText(t)}</Line>
            </dl>
          </li>
        ))}
      </ol>
      {structural.length > 0 && <><h4>Dans la répartition</h4><ul className="plain-list">{structural.map((t, i) => <li key={i}>{structuralText(t)}</li>)}</ul></>}
      {secondary.length > 0 && <><h4>Avec un point secondaire</h4><ul className="plain-list">{secondary.map((x) => <li key={`${x.a}-${x.b}`}>{aspectText(x)}</li>)}</ul></>}
      <p className="card__note">
        De la plus forte à la plus faible{ranked.length > shown.length && `, les ${MAX_TENSIONS} premières sur ${ranked.length}`} : la force de l’aspect, puis le rôle de ses deux pôles.
        Un aspect tendu n’est pas mauvais : il demande un effort, et cet effort peut devenir une ressource. Les aspects entre Uranus, Neptune et Pluton sont laissés de côté : ils valent pour toute une génération.
        Un point secondaire ne porte pas une conclusion seul.
      </p>
    </Section>
  )
}

export function ReadingThemes({ reading }: { reading: Reading }) {
  const summary = balanceText(balance(reading.facts.chart))
  return (
    <>
      {reading.themes.map((theme) => <Theme key={theme.id} theme={theme} balanceSummary={summary} />)}
      <TensionsTheme reading={reading} />
    </>
  )
}
