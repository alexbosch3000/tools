// The eight steps of the reading, in the order of the contract: each one says what it looks for, then gives the facts of the chart.
import type { ReactNode } from 'react'
import { balance, hemispheres, houseRulers, moonPhase } from '../astro/analysis'
import { zodiacPosition } from '../astro/angles'
import { CUSP_PROXIMITY, nearestCusp } from '../astro/houses'
import { ORB_SETS } from '../astro/orbs'
import { BODIES, ELEMENTS, HOUSE_SYSTEM_LABELS, MODALITIES, PLANET_IDS, SIGNS, type PlanetId } from '../astro/zodiac'
import { BODY_MEANINGS, DIGNITY_LABELS, HOUSE_MEANINGS, MOON_PHASES, PATTERN_MEANINGS, SIGN_KEYWORDS } from '../content/meanings'
import { aspectText, balanceText, linkEvidence, nearAngleText, placeText, roleText, STEPS, structuralText, traitText, unreadText } from '../content/reading'
import { bodyGlyph, bodyLabel, enumerate, formatArc, pointName, roman } from '../format'
import { DEPENDENT_SPREAD, involves, isAngle, isSecondary, ROBUST_SPREAD, type Standing } from '../reading/facts'
import type { Reading } from '../reading/reading'
import { placementOf, rulersOf } from '../reading/themes'
import { AspectList, Balance, Card, MoonIcon, Section, SignCard, Split, Unread } from './AnalysisParts'

interface Props {
  reading: Reading
  /** Local date of the moment shown when it is not the birth. */
  momentLabel: string | null
  onSelect: (id: string) => void
}

/** Degrees from the next or the previous sign below which a position can change sign with the birth time. */
const ANGLE_SIGN_MARGIN = 3
const MOON_SIGN_MARGIN = 1
/** About half a day of the Moon: noon stands for the whole day when the birth time is unknown. */
const MOON_DAY_MARGIN = 6
/** Number of lines of the lists of aspects, and of planets that the synthesis names. */
const MAIN_ASPECTS = 8
const SECONDARY_ASPECTS = 4
const MAX_RECURRING = 4
const TOP = 3

const UNKNOWN = 'non interprété : heure de naissance inconnue'

function Step({ number, summary, children }: { number: number; summary: string; children: ReactNode }) {
  const { title, guide } = STEPS[number - 1]
  return (
    <Section title={`Étape ${number} - ${title}`} summary={summary}>
      <p className="section__guide">{guide}</p>
      {children}
    </Section>
  )
}

const Facts = ({ items }: { items: ReactNode[] }) => <ul className="plain-list">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>

function DataStep({ reading: { facts } }: Props) {
  const { chart, timeKnown } = facts
  const { settings, houses } = chart
  const nearCusps = !timeKnown ? [] : PLANET_IDS.map((id) => ({ id, ...nearestCusp(chart.points[id].lon, houses.cusps) }))
    .filter(({ distance }) => Math.abs(distance) < CUSP_PROXIMITY)
    .map(({ id, house, distance }) => `${bodyLabel(id)} est à ${formatArc(distance)} de la cuspide de la maison ${roman(house)} : sa maison dépend de la précision de l’heure.`)
  const margins = [...(timeKnown ? [['asc', houses.asc, ANGLE_SIGN_MARGIN], ['mc', houses.mc, ANGLE_SIGN_MARGIN]] as const : []), ['moon', chart.points.moon.lon, timeKnown ? MOON_SIGN_MARGIN : MOON_DAY_MARGIN] as const]
  const nearSigns = margins.flatMap(([id, lon, margin]) => {
    const { sign, degree, minute } = zodiacPosition(lon)
    const inSign = degree + minute / 60
    const [distance, other] = inSign < 15 ? [inSign, (sign + 11) % 12] : [30 - inSign, (sign + 1) % 12]
    return distance < margin ? [`${bodyLabel(id)} est à ${formatArc(distance)} du signe voisin, ${SIGNS[other].name} : son signe dépend de ${timeKnown ? 'la précision de l’heure' : 'l’heure de naissance'}.`] : []
  })
  const sensitive = [...nearCusps, ...nearSigns]
  return (
    <Step number={1} summary={`${timeKnown ? 'Heure connue' : 'Heure inconnue'}, ${sensitive.length ? `${sensitive.length} position${sensitive.length > 1 ? 's' : ''} sensible${sensitive.length > 1 ? 's' : ''}` : 'aucune position sensible'}`}>
      {!timeKnown && (
        <Unread>{`${unreadText(['l’Ascendant', 'le Milieu du Ciel', 'les maisons', 'le maître du thème', 'la secte', 'les dominantes', 'la Part de Fortune'])} La Lune peut être décalée de 6° dans un sens ou dans l’autre.`}</Unread>
      )}
      {timeKnown && houses.system !== houses.requested && <p>{HOUSE_SYSTEM_LABELS[houses.requested]} n’est pas défini à cette latitude : maisons de Porphyre utilisées.</p>}
      <Facts items={sensitive.length ? sensitive : ['Aucune position proche d’une cuspide ou d’une limite de signe.']} />
      <p className="card__note">
        Réglages : {timeKnown && `maisons ${HOUSE_SYSTEM_LABELS[houses.system]}, `}{pointName('node', settings)}, {pointName('lilith', settings)}, orbes {ORB_SETS[settings.orbSet].label} × {settings.orbFactor}.
        La lecture utilise la conjonction, l’opposition, le trigone, le carré, le sextile et le quinconce, quels que soient les aspects cochés dans les réglages.
      </p>
    </Step>
  )
}

function AnglesStep({ reading: { facts }, onSelect }: Props) {
  const { chart: { houses }, timeKnown, aspects, nearAngles } = facts
  if (!timeKnown) return <Step number={2} summary={UNKNOWN}><Unread>{unreadText(['l’Ascendant', 'le Milieu du Ciel', 'les astres proches d’un angle'])}</Unread></Step>
  const near = nearAngles.filter(({ body }) => !isSecondary(body))
  const toAngles = aspects.filter((x) => (isAngle(x.a) || isAngle(x.b)) && !isSecondary(x.a) && !isSecondary(x.b))
  const signs = [houses.asc, houses.mc].map((lon) => SIGNS[zodiacPosition(lon).sign].name)
  return (
    <Step number={2} summary={`Ascendant ${signs[0]}, Milieu du Ciel ${signs[1]}`}>
      <div className="analysis__trio">
        <SignCard id="asc" title="Ascendant" lon={houses.asc} house={null} onSelect={onSelect} />
        <SignCard id="mc" title="Milieu du Ciel" lon={houses.mc} house={null} onSelect={onSelect} />
      </div>
      <h4>Astres proches d’un angle</h4>
      <Facts items={near.length ? near.map((x) => `${nearAngleText(x)}.`) : ['Aucune planète à 8° ou moins d’un angle.']} />
      {toAngles.length > 0 && <><h4>Aspects aux angles</h4><AspectList aspects={toAngles} /></>}
    </Step>
  )
}

function RulerStep({ reading: { facts } }: Props) {
  const { chart, chartRuler, aspects } = facts
  if (!chartRuler) return <Step number={3} summary={UNKNOWN}><Unread>{unreadText(['le maître du thème'])}</Unread></Step>
  const rulers = rulersOf(zodiacPosition(chart.houses.asc).sign)
  return (
    <Step number={3} summary={`${bodyLabel(chartRuler)} ${placeText(placementOf(chartRuler, facts))}`}>
      {rulers.map((id, i) => {
        const place = placementOf(id, facts)
        const own = aspects.filter((x) => involves(x, id) && !isSecondary(x.a) && !isSecondary(x.b))
        return (
          <div key={id} className="ruler">
            <h4>{i === 0 ? 'Maître d’Ascendant' : 'Maître moderne'} : {bodyLabel(id)}</h4>
            <p>
              {bodyLabel(id)} ({BODY_MEANINGS[id].keywords}) {placeText(place)}. Domaine : {HOUSE_MEANINGS[place.house! - 1].domain}.
            </p>
            {own.length ? <AspectList aspects={own} /> : <p className="muted">Aucun aspect avec une planète ou un angle.</p>}
          </div>
        )
      })}
    </Step>
  )
}

function TrioStep({ reading: { facts }, momentLabel, onSelect }: Props) {
  const { chart, timeKnown, aspects } = facts
  const { sun, moon } = chart.points
  const phase = moonPhase(chart)
  const between = aspects.find((x) => involves(x, 'sun') && involves(x, 'moon'))
  return (
    <Step number={4} summary={`Soleil ${SIGNS[sun.sign].name}, Lune ${SIGNS[moon.sign].name}, ${MOON_PHASES[phase.phase].name}`}>
      {!timeKnown && <Unread>{`${unreadText(['l’Ascendant', 'les maisons', 'la secte'])} La Lune et sa phase sont approximatives.`}</Unread>}
      <div className="analysis__trio">
        <SignCard id="sun" title="Soleil" lon={sun.lon} house={timeKnown ? sun.house : null} onSelect={onSelect} />
        <SignCard id="moon" title="Lune" lon={moon.lon} house={timeKnown ? moon.house : null} onSelect={onSelect} />
        {timeKnown && <SignCard id="asc" title="Ascendant" lon={chart.houses.asc} house={null} onSelect={onSelect} />}
      </div>
      <Facts items={[
        between ? `Entre les deux luminaires : ${aspectText(between)}.` : 'Aucun aspect entre le Soleil et la Lune.',
        ...(timeKnown ? [chart.isDay
          ? 'Thème diurne : le Soleil est au-dessus de l’horizon. Selon la tradition, il est le luminaire principal, appelé luminaire de la secte.'
          : 'Thème nocturne : le Soleil est sous l’horizon. Selon la tradition, la Lune est le luminaire principal, appelé luminaire de la secte.'] : []),
      ]}
      />
      <Card title={momentLabel ? 'Phase de la Lune' : 'Phase de la Lune natale'} className="card--moon">
        <div className="moon-phase">
          <MoonIcon elongation={phase.elongation} />
          <div>
            <p className="moon-phase__name">{MOON_PHASES[phase.phase].name}</p>
            <p className="muted">Écart Lune - Soleil {Math.round(phase.elongation)}° · éclairée à {Math.round(phase.illumination * 100)} %</p>
            <p>{MOON_PHASES[phase.phase].text}</p>
          </div>
        </div>
      </Card>
    </Step>
  )
}

function BalanceStep({ reading: { facts } }: Props) {
  const { chart, timeKnown, stelliums } = facts
  const groups = balance(chart)
  const { elements, modalities } = groups
  const hemi = hemispheres(chart)
  const maxBar = Math.max(...[...elements, ...modalities].map((g) => g.members.length), 1)
  return (
    <Step number={5} summary={balanceText(groups)}>
      {!timeKnown && <Unread>{unreadText(['l’Ascendant et le Milieu du Ciel dans les comptes', 'les hémisphères', 'les concentrations par maison'])}</Unread>}
      <div className="analysis__grid">
        <Card title="Éléments"><Balance groups={elements} info={ELEMENTS} max={maxBar} withAngles={timeKnown} /></Card>
        <Card title="Modes"><Balance groups={modalities} info={MODALITIES} max={maxBar} withAngles={timeKnown} note="Cardinal : initier ; fixe : maintenir ; mutable : adapter." /></Card>
        {timeKnown && (
          <Card title="Hémisphères">
            <Split left={hemi.above} right={hemi.below} leftLabel="Au-dessus de l’horizon" rightLabel="Au-dessous" />
            <Split left={hemi.east} right={hemi.west} leftLabel="Est (côté AS)" rightLabel="Ouest (côté DS)" />
            <p className="card__note">Au-dessus : vie extérieure et sociale ; au-dessous : vie intime. Est : initiative personnelle ; Ouest : relation aux autres.</p>
          </Card>
        )}
        <Card title="Concentrations">
          <Facts items={stelliums.length
            ? stelliums.map((s) => <><strong>Stellium en {s.by === 'sign' ? SIGNS[s.index].name : `maison ${roman(s.index)}`}</strong> : {enumerate(s.members.map(bodyLabel))}</>)
            : [`Aucun stellium : pas de signe${timeKnown ? ' ni de maison' : ''} avec trois planètes ou plus.`]}
          />
        </Card>
      </div>
    </Step>
  )
}

const standingText = ({ spread }: Standing) =>
  (spread <= ROBUST_SPREAD ? 'robuste' : spread >= DEPENDENT_SPREAD ? 'dépend du profil' : 'intermédiaire') + ` (${spread} place${spread > 1 ? 's' : ''} d’écart)`

function DominantsStep({ reading: { facts: { ranking, roles, timeKnown } } }: Props) {
  const order = timeKnown ? ranking.map((s) => s.id) : PLANET_IDS.filter((id) => roles[id].length)
  return (
    <Step number={6} summary={timeKnown ? `En tête : ${enumerate(order.slice(0, TOP).map(bodyLabel))}` : 'classement non interprété : heure de naissance inconnue'}>
      {!timeKnown && <Unread>{unreadText(['le classement des planètes, qui dépend des angles', 'les rôles liés à l’Ascendant et à la secte'])}</Unread>}
      <div className="table-wrap">
        <table className="data-table data-table--compact">
          <thead><tr>{timeKnown && <th scope="col">Rang</th>}<th scope="col">Planète</th>{timeKnown && <th scope="col">Selon les profils</th>}<th scope="col">Rôles dans le thème</th></tr></thead>
          <tbody>
            {order.map((id, i) => (
              <tr key={id}>
                {timeKnown && <td>{ranking[i].rank}</td>}
                <th scope="row">{bodyLabel(id)}</th>
                {timeKnown && <td>{standingText(ranking[i])}</td>}
                <td className="roles">{roles[id].map(roleText).join(' ; ') || 'aucun rôle particulier'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="card__note">
        {timeKnown && 'Rangs du profil choisi dans l’onglet Dominantes, qui détaille le calcul. Robuste : 2 places d’écart au plus entre les profils ; dépend du profil : 4 places ou plus. '}
        Le dispositeur d’une planète est le maître du signe où elle se trouve.
      </p>
    </Step>
  )
}

function PlanetReading({ id, reading: { facts }, momentLabel, onSelect }: Props & { id: PlanetId }) {
  const { sign, house, retrograde } = facts.chart.points[id]
  const { dignity } = placementOf(id, facts)
  const inHouse = facts.timeKnown ? `, maison ${roman(house)}` : ''
  return (
    <article className="reading">
      <h4>
        <button type="button" className="link-button" onClick={() => onSelect(id)}>
          <span className="glyph" style={{ color: BODIES[id].color }}>{bodyGlyph(id)}</span> {bodyLabel(id)} en {SIGNS[sign].name}{inHouse}{retrograde ? ' ℞' : ''}
        </button>
      </h4>
      <p>
        {bodyLabel(id)} ({BODY_MEANINGS[id].keywords}) s’exprime sur le mode du {SIGNS[sign].name} ({SIGN_KEYWORDS[sign]})
        {facts.timeKnown && ` dans le domaine de la maison ${roman(house)} : ${HOUSE_MEANINGS[house - 1].domain}`}.
        {dignity && ` ${DIGNITY_LABELS[dignity].name} : ${DIGNITY_LABELS[dignity].text}.`}
        {retrograde && ` Rétrograde ${momentLabel ? 'à cet instant' : 'à la naissance'} : une expression plus intériorisée selon la tradition.`}
      </p>
    </article>
  )
}

function PlanetsStep(props: Props) {
  const { facts } = props.reading
  const { chart, timeKnown, figures } = facts
  const read = facts.aspects.filter((x) => !involves(x, 'fortune'))
  const secondary = read.filter((x) => isSecondary(x.a) || isSecondary(x.b))
  const main = read.filter((x) => !secondary.includes(x))
  const points = (['node', 'lilith', 'chiron', 'fortune'] as const).filter((id) => timeKnown || id !== 'fortune')
  return (
    <Step number={7} summary={`10 planètes, ${figures.length ? `${figures.length} figure${figures.length > 1 ? 's' : ''}` : 'aucune figure'}`}>
      {!timeKnown && <Unread>{unreadText(['les maisons et leurs maîtres', 'les aspects aux angles', 'la Part de Fortune'])}</Unread>}
      <div className="readings">{PLANET_IDS.map((id) => <PlanetReading key={id} id={id} {...props} />)}</div>
      <p className="card__note">
        Ces textes assemblent les mots-clés traditionnels de la planète{timeKnown ? ', du signe et de la maison' : ' et du signe'} : un point de départ pour la réflexion,
        pas une interprétation personnalisée. L’astrologie est une tradition symbolique sans validation scientifique.
      </p>

      <h4>Aspects les plus serrés</h4>
      <AspectList aspects={main.slice(0, MAIN_ASPECTS)} />
      {secondary.length > 0 && (
        <>
          <h4>Avec Chiron, le Nœud Nord ou Lilith</h4>
          <AspectList aspects={secondary.slice(0, SECONDARY_ASPECTS)} />
          <p className="card__note">Des points secondaires : ces aspects complètent les précédents, ils ne portent pas une conclusion seuls.</p>
        </>
      )}

      <h4>Points secondaires</h4>
      <Facts items={points.map((id) => <><strong>{pointName(id, chart.settings)}</strong> {placeText(placementOf(id, facts))} : {BODY_MEANINGS[id].keywords}</>)} />

      <h4>Figures</h4>
      <Facts items={figures.length
        ? figures.map((f) => (
          <><strong>{PATTERN_MEANINGS[f.type].name}</strong> : {enumerate(f.points.map(bodyLabel))}, orbe le plus large {formatArc(f.maxOrb)}<span className="muted"> - {PATTERN_MEANINGS[f.type].text}</span></>
        ))
        : ['Aucune figure majeure.']}
      />

      {timeKnown && <HouseRulers reading={props.reading} />}
    </Step>
  )
}

function HouseRulers({ reading: { facts } }: { reading: Reading }) {
  return (
    <>
      <h4>Maîtres des maisons</h4>
      <p className="card__note">Le maître d’une maison relie son domaine à celui où il se trouve. Le maître traditionnel vient d’abord, puis le maître moderne quand il diffère.</p>
      <div className="table-wrap">
        <table className="data-table data-table--compact">
          <thead><tr><th scope="col">Maison</th><th scope="col">Cuspide</th><th scope="col">Maître</th><th scope="col">Domaine</th></tr></thead>
          <tbody>
            {houseRulers(facts.chart).map(({ house, cuspSign }) => (
              <tr key={house}>
                <th scope="row">{roman(house)}</th>
                <td>{SIGNS[cuspSign].glyph} {SIGNS[cuspSign].name}</td>
                <td>{rulersOf(cuspSign).map((id, i) => <div key={id}>{i > 0 && 'Moderne : '}{bodyLabel(id)} {placeText(placementOf(id, facts))}</div>)}</td>
                <td className="muted">{HOUSE_MEANINGS[house - 1].domain}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function SynthesisStep({ reading: { facts, links, tensions } }: Props) {
  const { roles, ranking, timeKnown } = facts
  const rankOf = (id: PlanetId) => ranking.find((s) => s.id === id)
  const reasons = (id: PlanetId) => {
    const standing = rankOf(id)
    return [...(standing && standing.rank <= TOP && standing.spread <= ROBUST_SPREAD ? [`rang ${standing.rank}, robuste`] : []), ...roles[id].map(roleText)]
  }
  const recurring = PLANET_IDS.map((id) => ({ id, reasons: reasons(id) }))
    .filter((x) => x.reasons.length > 1)
    .sort((a, b) => b.reasons.length - a.reasons.length || (rankOf(a.id)?.rank ?? 0) - (rankOf(b.id)?.rank ?? 0))
    .slice(0, MAX_RECURRING)
  const contradictions = links.filter((link) => link.kind === 'contradiction')
  const opposed = [
    ...contradictions.map((link) => <><strong>{link.traits.map((t) => traitText(t.quality).name).join(' / ')}</strong> : {linkEvidence(link)}.</>),
    ...tensions.structural.map(structuralText),
  ]
  return (
    <Step number={8} summary={recurring.length ? `Ce qui revient : ${enumerate(recurring.map((x) => bodyLabel(x.id)))}` : 'Aucune planète ne revient par plusieurs voies'}>
      {!timeKnown && <Unread>{unreadText(['tout ce qui vient des angles, des maisons et du classement des planètes'])}</Unread>}
      <h4>Ce qui revient</h4>
      <Facts items={recurring.length
        ? recurring.map((x) => <><strong>{bodyLabel(x.id)}</strong>, {traitText(x.id).name.toLowerCase()} : {x.reasons.join(' ; ')}.</>)
        : ['Aucune planète n’a deux rôles dans ce thème.']}
      />
      <h4>Ce qui se contredit</h4>
      <Facts items={opposed.length ? opposed : ['Aucune contradiction nette.']} />
    </Step>
  )
}

export function ReadingSteps(props: Props) {
  return (
    <>
      <DataStep {...props} />
      <AnglesStep {...props} />
      <RulerStep {...props} />
      <TrioStep {...props} />
      <BalanceStep {...props} />
      <DominantsStep {...props} />
      <PlanetsStep {...props} />
      <SynthesisStep {...props} />
    </>
  )
}
