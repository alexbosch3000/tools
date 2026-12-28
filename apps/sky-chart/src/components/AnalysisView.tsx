// Chart synthesis in the order of the reading contract: angles and ruler, luminaries, balances, planets, aspects, figures, house rulers.
import type { ReactNode } from 'react'
import type { Chart } from '../astro/chart'
import { balance, CLEAR_LEAD, clearLeader, dignityOf, hemispheres, houseRulers, moonPhase, planetCount, stelliums, type Weighted } from '../astro/analysis'
import { signOf } from '../astro/angles'
import { strengthOf, type Aspect } from '../astro/aspects'
import { ASPECTS, ASPECT_COLORS, BODIES, ELEMENTS, MODALITIES, PLANET_IDS, SIGNS, type BodyId, type PlanetId } from '../astro/zodiac'
import {
  ASPECT_MEANINGS, BODY_MEANINGS, DIGNITY_LABELS, HOUSE_MEANINGS, MOON_PHASES, PATTERN_MEANINGS, SIGN_KEYWORDS, STRENGTH_LABELS,
} from '../content/meanings'
import { bodyGlyph, bodyLabel, formatArc, formatPosition, roman } from '../format'

interface Props {
  chart: Chart
  timeUnknown: boolean
  /** Local date of the moment shown when the chart is recomputed away from the birth; null for the natal chart. */
  momentLabel: string | null
  onSelect: (id: string) => void
}

function Card({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`panel card ${className}`}>
      <h3>{title}</h3>
      {children}
    </section>
  )
}

/**
 * Balance of the elements or modes: a bar for the planets, paler for the Ascendant and the Midheaven, with both
 * counts at its tip and the contributing points under the label.
 */
function Balance<K extends string>({ groups, info, max, note }: {
  groups: Weighted<K>[]; info: Readonly<Record<K, { name: string; color?: string }>>; max: number; note?: string
}) {
  const leader = clearLeader(groups)
  return (
    <>
      <ul className="bars">
        {groups.map((group) => {
          const { name, color = '#7f95b8' } = info[group.key]
          const planets = planetCount(group)
          const width = (count: number) => ({ width: `${(count / max) * 100}%`, background: color })
          return (
            <li key={group.key} className="bars__row" title={`${name} : ${group.members.map(bodyLabel).join(', ') || 'aucun'}`}>
              <span className="bars__label">
                {name}
                <span className="bars__members" aria-hidden="true">{group.members.map(bodyGlyph).join(' ')}</span>
              </span>
              <span className="bars__track">
                <span className="bars__bar" style={width(planets)} />
                {group.members.length > planets && <span className="bars__bar bars__bar--angles" style={width(group.members.length - planets)} />}
                <span className="bars__value">{planets} ({group.members.length})</span>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="card__note">
        {leader
          ? <>Dominante nette : <strong>{info[leader].name}</strong>.</>
          : <><strong>Aucune dominante nette</strong> : il faut {CLEAR_LEAD} planètes d’avance.</>}
        {' '}Nombre de planètes sur dix ; entre parenthèses, avec l’Ascendant et le Milieu du Ciel.{note && ` ${note}`}
      </p>
    </>
  )
}

/** Aspects between these points weigh less in a reading: they never carry a conclusion alone. */
const isSecondary = (id: string) => ['point', 'minor'].includes(BODIES[id as BodyId]?.category)

/** Number of lines of the two lists of aspects. */
const MAIN_ASPECTS = 8
const SECONDARY_ASPECTS = 4

function AspectList({ aspects }: { aspects: Aspect[] }) {
  return (
    <ul className="aspect-list">
      {aspects.map((a) => {
        const info = ASPECTS.find((x) => x.id === a.type)!
        return (
          <li key={`${a.a}-${a.b}`}>
            <span className="aspect-list__pair">
              <span className="glyph">{bodyGlyph(a.a)}</span>
              <span className="glyph" style={{ color: ASPECT_COLORS[info.nature] }}>{info.glyph}</span>
              <span className="glyph">{bodyGlyph(a.b)}</span>
            </span>
            <span>
              <strong>{bodyLabel(a.a)} {info.name.toLowerCase()} {bodyLabel(a.b)}</strong>{' '}
              <span className="muted">orbe {formatArc(a.orb)} · {STRENGTH_LABELS[strengthOf(a.orb)]}</span>
            </span>
            <span className="muted">{ASPECT_MEANINGS[a.type]}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** Two-segment bar for a pair of opposite hemispheres. */
function Split({ left, right, leftLabel, rightLabel }: { left: PlanetId[]; right: PlanetId[]; leftLabel: string; rightLabel: string }) {
  const total = left.length + right.length || 1
  return (
    <div className="split" role="img" aria-label={`${leftLabel} ${left.length}, ${rightLabel} ${right.length}`}>
      <div className="split__labels"><span>{leftLabel} · {left.length}</span><span>{right.length} · {rightLabel}</span></div>
      <div className="split__bar">
        <span className="split__seg split__seg--a" style={{ width: `${(left.length / total) * 100}%` }} title={left.map(bodyLabel).join(', ')} />
        <span className="split__seg split__seg--b" style={{ width: `${(right.length / total) * 100}%` }} title={right.map(bodyLabel).join(', ')} />
      </div>
      <div className="split__labels split__labels--glyphs" aria-hidden="true">
        <span>{left.map((id) => BODIES[id].glyph).join(' ')}</span><span>{right.map((id) => BODIES[id].glyph).join(' ')}</span>
      </div>
    </div>
  )
}

function MoonIcon({ elongation }: { elongation: number }) {
  // Terminator as an ellipse whose half-width follows the cosine of the elongation.
  const r = 40
  const k = Math.cos((elongation * Math.PI) / 180)
  const waxing = elongation < 180
  const rx = Math.abs(k) * r
  const lit = waxing ? 1 : 0
  const outer = `M0,${-r} A${r},${r} 0 0 ${lit} 0,${r}`
  const inner = `A${rx},${r} 0 0 ${k > 0 ? 1 - lit : lit} 0,${-r}`
  return (
    <svg viewBox="-48 -48 96 96" className="moon-icon" aria-hidden="true">
      <circle r={r} className="moon-icon__dark" />
      <path d={`${outer} ${inner} Z`} className="moon-icon__lit" />
    </svg>
  )
}

export function AnalysisView({ chart, timeUnknown, momentLabel, onSelect }: Props) {
  const { elements, modalities } = balance(chart)
  const hemi = hemispheres(chart)
  const phase = moonPhase(chart)
  const rulers = houseRulers(chart)
  const stellia = stelliums(chart)
  const ascSign = signOf(chart.houses.asc)
  const ascRuler = SIGNS[ascSign].traditionalRuler
  const modernRuler = SIGNS[ascSign].ruler
  const placeOf = (id: PlanetId) => `en ${SIGNS[chart.points[id].sign].name} · maison ${roman(chart.points[id].house)}`
  const aspects = chart.aspects.filter((a) => a.a !== 'fortune' && a.b !== 'fortune')
  const secondary = aspects.filter((a) => isSecondary(a.a) || isSecondary(a.b))
  const main = aspects.filter((a) => !secondary.includes(a))
  const maxBar = Math.max(...elements.map((e) => e.members.length), ...modalities.map((m) => m.members.length), 1)

  const signCard = (id: string, title: string, lon: number, house: number) => {
    const sign = signOf(lon)
    return (
      <button type="button" className="panel trio-card" onClick={() => onSelect(id)}>
        <span className="trio-card__glyph" style={{ color: ELEMENTS[SIGNS[sign].element].color }}>{SIGNS[sign].glyph}</span>
        <span className="trio-card__title">{title}</span>
        <span className="trio-card__sign">{SIGNS[sign].name}</span>
        <span className="trio-card__meta">{formatPosition(lon, false)} · maison {roman(house)}</span>
        <span className="trio-card__keywords">{SIGN_KEYWORDS[sign]}</span>
      </button>
    )
  }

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
          Heure de naissance inconnue : le thème est calculé pour midi. Ascendant, maisons, hémisphères et maîtrises ne sont pas significatifs ;
          la Lune peut être décalée de ±6°.
        </p>
      )}
      <div className="analysis__trio">
        {signCard('asc', 'Ascendant', chart.houses.asc, 1)}
        <div className="panel trio-card trio-card--static">
          <span className="trio-card__glyph" style={{ color: BODIES[ascRuler].color }}>{BODIES[ascRuler].glyph}</span>
          <span className="trio-card__title">Maître d’Ascendant</span>
          <span className="trio-card__sign">{BODIES[ascRuler].name}</span>
          <span className="trio-card__meta">{placeOf(ascRuler)}</span>
          <span className="trio-card__keywords">{BODY_MEANINGS[ascRuler].keywords}</span>
          {modernRuler !== ascRuler && <span className="trio-card__meta">Maître moderne : {BODIES[modernRuler].name} {placeOf(modernRuler)}</span>}
        </div>
        {signCard('sun', 'Soleil', chart.points.sun.lon, chart.points.sun.house)}
        {signCard('moon', 'Lune', chart.points.moon.lon, chart.points.moon.house)}
      </div>

      <div className="analysis__grid">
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
        <Card title="Éléments"><Balance groups={elements} info={ELEMENTS} max={maxBar} /></Card>
        <Card title="Modes"><Balance groups={modalities} info={MODALITIES} max={maxBar} note="Cardinal : initier ; fixe : maintenir ; mutable : adapter." /></Card>
        <Card title="Hémisphères">
          <Split left={hemi.above} right={hemi.below} leftLabel="Au-dessus de l’horizon" rightLabel="Au-dessous" />
          <Split left={hemi.east} right={hemi.west} leftLabel="Est (côté AS)" rightLabel="Ouest (côté DS)" />
          <p className="card__note">Au-dessus : vie extérieure et sociale ; au-dessous : vie intime. Est : initiative personnelle ; Ouest : relation aux autres.</p>
        </Card>
        <Card title="Dignités">
          <ul className="plain-list">
            {PLANET_IDS.map((id) => ({ id, d: dignityOf(id, chart.points[id].sign) })).filter((x) => x.d).map(({ id, d }) => (
              <li key={id}>
                <span className="glyph" style={{ color: BODIES[id].color }}>{BODIES[id].glyph}</span> {BODIES[id].name} en {SIGNS[chart.points[id].sign].name} :{' '}
                <strong>{DIGNITY_LABELS[d!].name}</strong>
              </li>
            ))}
          </ul>
          <p className="card__note">Domicile et exaltation renforcent la planète, exil et chute la contrarient.</p>
        </Card>
      </div>

      <Card title="Lecture planète par planète">
        <div className="readings">
          {PLANET_IDS.map((id) => {
            const p = chart.points[id]
            const d = dignityOf(id, p.sign)
            return (
              <article key={id} className="reading">
                <h4>
                  <button type="button" className="link-button" onClick={() => onSelect(id)}>
                    <span className="glyph" style={{ color: BODIES[id].color }}>{BODIES[id].glyph}</span> {BODIES[id].name} en {SIGNS[p.sign].name}, maison {roman(p.house)}
                    {p.retrograde ? ' ℞' : ''}
                  </button>
                </h4>
                <p>
                  {BODIES[id].name} ({BODY_MEANINGS[id].keywords}) s’exprime sur le mode du {SIGNS[p.sign].name} ({SIGN_KEYWORDS[p.sign]})
                  dans le domaine de la maison {roman(p.house)} : {HOUSE_MEANINGS[p.house - 1].domain}.
                  {d ? ` ${DIGNITY_LABELS[d].name} : ${DIGNITY_LABELS[d].text}.` : ''}
                  {p.retrograde ? ` Rétrograde ${momentLabel ? 'à cet instant' : 'à la naissance'} : une expression plus intériorisée selon la tradition.` : ''}
                </p>
              </article>
            )
          })}
        </div>
        <p className="card__note">
          Ces textes assemblent les mots-clés traditionnels de la planète, du signe et de la maison : un point de départ pour la réflexion,
          pas une interprétation personnalisée. L’astrologie est une tradition symbolique sans validation scientifique.
        </p>
      </Card>

      <Card title="Aspects les plus serrés">
        <AspectList aspects={main.slice(0, MAIN_ASPECTS)} />
        {secondary.length > 0 && (
          <>
            <h4>Avec Chiron, le Nœud Nord ou Lilith</h4>
            <AspectList aspects={secondary.slice(0, SECONDARY_ASPECTS)} />
            <p className="card__note">Des points secondaires : ces aspects complètent les précédents, ils ne portent pas une conclusion seuls.</p>
          </>
        )}
      </Card>

      <Card title="Figures et concentrations">
        {chart.patterns.length === 0 && stellia.length === 0 && <p className="muted">Aucune figure majeure ni stellium.</p>}
        <ul className="plain-list">
          {chart.patterns.map((p, i) => (
            <li key={i}>
              <strong>{PATTERN_MEANINGS[p.type].name}</strong> : {p.points.map((id) => `${bodyGlyph(id)} ${bodyLabel(id)}`).join(', ')}
              <span className="muted"> - {PATTERN_MEANINGS[p.type].text}</span>
            </li>
          ))}
          {stellia.map((s, i) => (
            <li key={`s${i}`}>
              <strong>Stellium en {s.by === 'sign' ? SIGNS[s.index].name : `maison ${roman(s.index)}`}</strong> : {s.members.map((id) => BODIES[id].name).join(', ')}
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Maîtres des maisons">
        <p className="card__note">
          Maîtrises modernes : Pluton pour le Scorpion, Uranus pour le Verseau, Neptune pour les Poissons. La tradition garde Mars, Saturne et Jupiter.
        </p>
        <div className="table-wrap">
          <table className="data-table data-table--compact">
            <thead><tr><th scope="col">Maison</th><th scope="col">Cuspide</th><th scope="col">Maître</th><th scope="col">Le maître est en</th><th scope="col">Domaine</th></tr></thead>
            <tbody>
              {rulers.map((r) => (
                <tr key={r.house}>
                  <th scope="row">{roman(r.house)}</th>
                  <td>{SIGNS[r.cuspSign].glyph} {SIGNS[r.cuspSign].name}</td>
                  <td><span className="glyph" style={{ color: BODIES[r.ruler].color }}>{BODIES[r.ruler].glyph}</span> {BODIES[r.ruler].name}</td>
                  <td>{SIGNS[r.rulerSign].name}, maison {roman(r.rulerHouse)}</td>
                  <td className="muted">{HOUSE_MEANINGS[r.house - 1].domain}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
