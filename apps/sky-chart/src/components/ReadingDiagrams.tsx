// Diagrams of the guided reading, in everyday words: map of traits, balance of a tension, profile of tendencies and card of a theme.
import { useMemo, type ReactNode } from 'react'
import { CLEAR_LEAD } from '../astro/analysis'
import { ASPECT_COLORS, ELEMENTS, type Element } from '../astro/zodiac'
import {
  aspectText, capitalize, counterweightWords, everyday, factorText, factorWords, groupText, LINK_EFFECTS, LINK_LABELS, linkEvidence, pairWords, TENDENCIES,
  TENDENCY_GROUPS, tendencyText, traitText,
} from '../content/reading'
import { STRENGTH_LABELS } from '../content/meanings'
import { bodyLabel } from '../format'
import type { ReadingAspect } from '../reading/facts'
import type { TendencyGroup } from '../reading/tendencies'
import { IMBALANCE, STRENGTH_POINTS, type Tension } from '../reading/tensions'
import type { ThemeReading } from '../reading/themes'
import { BOX, BADGE_RADIUS, traitMapLayout } from '../reading/traitMap'
import type { Trait, TraitLink } from '../reading/traits'
import { Card } from './AnalysisParts'

/** The astrological facts behind a diagram, on demand. */
export function Evidence({ children }: { children: ReactNode }) {
  return (
    <details className="evidence">
      <summary>Voir l’appui astrologique</summary>
      <div className="evidence__body">{children}</div>
    </details>
  )
}

const LINK_KINDS = ['contradiction', 'reinforcement'] as const

/** Traits as boxes joined by numbered lines. The numbered list beside it says the same in words, so the drawing is hidden from screen readers. */
export function TraitMap({ traits, links }: { traits: Trait[]; links: TraitLink[] }) {
  const { width, height, nodes, edges } = useMemo(() => traitMapLayout(traits, links), [traits, links])
  const name = (trait: Trait) => traitText(trait.quality).name
  const linkName = (link: TraitLink) => link.traits.map(name).join(' / ')
  return (
    <div className="trait-map">
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="trait-map__drawing" aria-hidden="true">
        {edges.map(({ link, from, to, middle }, i) => (
          <g key={linkName(link)} className={`trait-map__link is-${link.kind}`}>
            <title>{`${i + 1}. ${linkName(link)} : ${LINK_LABELS[link.kind]}`}</title>
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
            <circle cx={middle.x} cy={middle.y} r={BADGE_RADIUS} />
            <text x={middle.x} y={middle.y}>{i + 1}</text>
          </g>
        ))}
        {nodes.map(({ trait, x, y }) => (
          <g key={trait.quality} className="trait-map__trait">
            <rect x={x - BOX.width / 2} y={y - BOX.height / 2} width={BOX.width} height={BOX.height} rx={6} />
            <text x={x} y={y}>{name(trait)}</text>
          </g>
        ))}
      </svg>
      <div className="trait-map__words">
        <ol className="plain-list">
          {links.map((link) => <li key={linkName(link)}><strong>{linkName(link)}</strong> : {LINK_LABELS[link.kind]}</li>)}
        </ol>
        <ul className="trait-map__legend">
          {LINK_KINDS.filter((kind) => links.some((link) => link.kind === kind)).map((kind) => (
            <li key={kind}><span className={`trait-map__key is-${kind}`} aria-hidden="true" />{capitalize(LINK_LABELS[kind])} : {LINK_EFFECTS[kind]}</li>
          ))}
        </ul>
        <Evidence>
          <ol className="plain-list">{links.map((link) => <li key={linkName(link)}>{linkEvidence(link)}</li>)}</ol>
        </Evidence>
      </div>
    </div>
  )
}

/** Two poles that pull apart, then what links both of them and what supports each one, under it. */
export function TensionBalance({ tension }: { tension: Tension }) {
  const { aspect } = tension
  const { bridges, sides } = counterweightWords(tension)
  const poles = [aspect.a, aspect.b].map(everyday)
  return (
    <>
      <h4 className="pull">
        <span className="pull__pole">{capitalize(poles[0])}</span>
        <span className="pull__rope"><span className="sr-only"> / </span></span>
        <span className="pull__pole">{poles[1]}</span>
      </h4>
      <p className="pull__strength">Force : {STRENGTH_LABELS[aspect.strength]}</p>
      <div className="counterweights">
        {bridges.length > 0 && <p className="counterweights__bridge"><span className="muted">Relie les deux :</span> {bridges.join(', ')}</p>}
        {sides.map((words, i) => words.length > 0 && (
          <p key={poles[i]} className={`counterweights__side is-${i === 0 ? 'left' : 'right'}`}>
            <span className="muted">Soutien<span className="sr-only"> de « {poles[i]} »</span> :</span> {words.join(', ')}
          </p>
        ))}
        {!bridges.length && sides.every((words) => !words.length) && <p className="counterweights__none muted">Aucun contrepoids</p>}
      </div>
    </>
  )
}

const NEUTRAL_BAR = '#7f95b8'

/** Where the planets gather: one bar for each tendency, all at the same scale, paler for the Ascendant and the Midheaven. */
export function TendencyProfile({ groups, timeKnown }: { groups: TendencyGroup[]; timeKnown: boolean }) {
  const max = Math.max(...groups.flatMap(({ tendencies }) => tendencies.map((t) => t.members.length)))
  return (
    <>
      <div className="profile">
        {groups.map((group) => (
          <Card key={group.id} title={TENDENCY_GROUPS[group.id].title}>
            <p className="card__lead">{capitalize(groupText(group))}.</p>
            <ul className="bars">
              {group.tendencies.map(({ key, count, members }) => {
                const width = (n: number) => ({ width: `${(n / max) * 100}%`, background: ELEMENTS[key as Element]?.color ?? NEUTRAL_BAR })
                return (
                  <li key={key} className="bars__row" title={members.map(bodyLabel).join(', ') || 'Aucune planète'}>
                    <span className="bars__label">{capitalize(TENDENCIES[key].word)} <span className="muted">{TENDENCIES[key].name}</span></span>
                    <span className="bars__track">
                      <span className="bars__bar" style={width(count)} />
                      {members.length > count && <span className="bars__bar bars__bar--angles" style={width(members.length - count)} />}
                      <span className="bars__value">{count}{members.length > count && ` (${members.length})`}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </Card>
        ))}
      </div>
      <p className="card__note">
        Nombre de planètes sur dix{timeKnown && ' ; entre parenthèses, avec l’Ascendant et le Milieu du Ciel'}.
        Dominante nette : {CLEAR_LEAD} planètes d’avance{timeKnown && `, ou ${IMBALANCE} planètes et plus d’un même côté`}. Faible : une planète ou aucune.
      </p>
      <Evidence>
        {groups.map((group) => (
          <div key={group.id}>
            <h5>{TENDENCY_GROUPS[group.id].source}</h5>
            <ul className="plain-list">{group.tendencies.map((t) => <li key={t.key}>{tendencyText(t)}</li>)}</ul>
          </div>
        ))}
      </Evidence>
    </>
  )
}

const MAX_POINTS = STRENGTH_POINTS.veryStrong

function ThemeSide({ title, aspects, agrees }: { title: string; aspects: ReadingAspect[]; agrees: boolean }) {
  const color = ASPECT_COLORS[agrees ? 'harmonious' : 'tense']
  return (
    <div>
      <h4>{title}</h4>
      {aspects.length === 0 && <p className="muted">Rien de notable.</p>}
      <ul className="theme-side">
        {aspects.map((x) => (
          <li key={`${x.a}-${x.b}`}>
            {pairWords(x, agrees)}
            <span className="theme-side__strength">
              <span className="theme-side__track" aria-hidden="true">
                <span className="theme-side__bar" style={{ width: `${((STRENGTH_POINTS[x.strength] + 1) / (MAX_POINTS + 1)) * 100}%`, background: color }} />
              </span>
              {STRENGTH_LABELS[x.strength]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const Factors = ({ items }: { items: { label: string; text: string }[] }) => (
  <dl className="factors">{items.map(({ label, text }, i) => <div key={i}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
)
const AspectFacts = ({ aspects }: { aspects: ReadingAspect[] }) => (
  aspects.length ? <ul className="plain-list">{aspects.map((x) => <li key={`${x.a}-${x.b}`}>{aspectText(x)}</li>)}</ul> : <p className="muted">Aucun aspect notable.</p>
)

/** What colours a theme, then what agrees and what disagrees on it, with a bar for the strength of each link. */
export function ThemeCard({ theme, tendencies, balanceSummary }: { theme: ThemeReading; tendencies: TendencyGroup[]; balanceSummary: string }) {
  return (
    <>
      <h4>Ce qui colore ce thème</h4>
      <Factors items={theme.factors.flatMap((factor) => factorWords(factor, tendencies))} />
      <div className="sides">
        <ThemeSide title="Ce qui s’accorde" aspects={theme.agreeing} agrees />
        <ThemeSide title="Ce qui se contrarie" aspects={theme.disagreeing} agrees={false} />
      </div>
      <Evidence>
        <h5>Facteurs</h5>
        <Factors items={theme.factors.map((factor) => factorText(factor, balanceSummary))} />
        <h5>Concordances</h5>
        <AspectFacts aspects={theme.agreeing} />
        <h5>Discordances</h5>
        <AspectFacts aspects={theme.disagreeing} />
      </Evidence>
    </>
  )
}
