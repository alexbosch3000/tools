// Chart synthesis: base trio, balance of elements and modalities, hemispheres, lunar phase, figures, rulers, readings.
import type { ReactNode } from 'react'
import type { Chart } from '../astro/chart'
import { balance, dignityOf, hemispheres, houseRulers, largestGroups, moonPhase, stelliums } from '../astro/analysis'
import { signOf } from '../astro/angles'
import { ASPECTS, ASPECT_COLORS, BODIES, ELEMENTS, MODALITIES, PLANET_IDS, SIGNS, type PlanetId } from '../astro/zodiac'
import {
  ASPECT_MEANINGS, BODY_MEANINGS, DIGNITY_LABELS, HOUSE_MEANINGS, MOON_PHASES, PATTERN_MEANINGS, SIGN_KEYWORDS,
} from '../content/meanings'
import { bodyGlyph, bodyLabel, enumerate, formatArc, formatPosition, roman } from '../format'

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

/** Horizontal bars, one row per category, value at the bar tip and contributing points listed under the label. */
function Bars({ rows, max }: { rows: { label: string; color: string; members: string[] }[]; max: number }) {
  return (
    <ul className="bars">
      {rows.map((row) => (
        <li key={row.label} className="bars__row" title={`${row.label} : ${row.members.map(bodyLabel).join(', ') || 'aucun'}`}>
          <span className="bars__label">
            {row.label}
            <span className="bars__members" aria-hidden="true">{row.members.map(bodyGlyph).join(' ')}</span>
          </span>
          <span className="bars__track">
            <span className="bars__bar" style={{ width: `${(row.members.length / max) * 100}%`, background: row.color }} />
            <span className="bars__value">{row.members.length}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Names of the largest groups of a balance, all of them when they are tied. */
function Leaders({ names }: { names: string[] }) {
  return <>{names.length > 1 ? 'Dominantes' : 'Dominante'} : <strong>{enumerate(names)}</strong></>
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
  const ascRuler = SIGNS[ascSign].ruler
  const ascTraditionalRuler = SIGNS[ascSign].traditionalRuler
  const tight = chart.aspects.filter((a) => a.a !== 'fortune' && a.b !== 'fortune').slice(0, 8)
  const maxBar = Math.max(...elements.map((e) => e.members.length), ...modalities.map((m) => m.members.length), 1)

  const trio = [
    { id: 'sun', title: 'Soleil', lon: chart.points.sun.lon, house: chart.points.sun.house },
    { id: 'moon', title: 'Lune', lon: chart.points.moon.lon, house: chart.points.moon.house },
    { id: 'asc', title: 'Ascendant', lon: chart.houses.asc, house: 1 },
  ]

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
        {trio.map((t) => {
          const sign = signOf(t.lon)
          return (
            <button key={t.id} type="button" className="panel trio-card" onClick={() => onSelect(t.id)}>
              <span className="trio-card__glyph" style={{ color: ELEMENTS[SIGNS[sign].element].color }}>{SIGNS[sign].glyph}</span>
              <span className="trio-card__title">{t.title}</span>
              <span className="trio-card__sign">{SIGNS[sign].name}</span>
              <span className="trio-card__meta">{formatPosition(t.lon, false)} · maison {roman(t.house)}</span>
              <span className="trio-card__keywords">{SIGN_KEYWORDS[sign]}</span>
            </button>
          )
        })}
        <div className="panel trio-card trio-card--static">
          <span className="trio-card__glyph" style={{ color: BODIES[ascRuler].color }}>{BODIES[ascRuler].glyph}</span>
          <span className="trio-card__title">Maître d’Ascendant</span>
          <span className="trio-card__sign">{BODIES[ascRuler].name}</span>
          <span className="trio-card__meta">en {SIGNS[chart.points[ascRuler].sign].name} · maison {roman(chart.points[ascRuler].house)}</span>
          {ascTraditionalRuler !== ascRuler && <span className="trio-card__meta">Maître traditionnel : {BODIES[ascTraditionalRuler].name}</span>}
          <span className="trio-card__keywords">{BODY_MEANINGS[ascRuler].keywords}</span>
        </div>
      </div>

      <div className="analysis__grid">
        <Card title="Éléments">
          <Bars max={maxBar} rows={elements.map((e) => ({ label: ELEMENTS[e.key].name, color: ELEMENTS[e.key].color, members: e.members }))} />
          <p className="card__note"><Leaders names={largestGroups(elements).map((key) => ELEMENTS[key].name)} />. Dix planètes, Ascendant et MC comptés une fois chacun.</p>
        </Card>
        <Card title="Modes">
          <Bars max={maxBar} rows={modalities.map((m) => ({ label: MODALITIES[m.key].name, color: '#7f95b8', members: m.members }))} />
          <p className="card__note"><Leaders names={largestGroups(modalities).map((key) => MODALITIES[key].name)} /> (cardinal : initier, fixe : maintenir, mutable : adapter).</p>
        </Card>
        <Card title="Hémisphères">
          <Split left={hemi.above} right={hemi.below} leftLabel="Au-dessus de l’horizon" rightLabel="Au-dessous" />
          <Split left={hemi.east} right={hemi.west} leftLabel="Est (côté AS)" rightLabel="Ouest (côté DS)" />
          <p className="card__note">Au-dessus : vie extérieure et sociale ; au-dessous : vie intime. Est : initiative personnelle ; Ouest : relation aux autres.</p>
        </Card>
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

      <Card title="Aspects les plus serrés">
        <ul className="aspect-list">
          {tight.map((a) => {
            const info = ASPECTS.find((x) => x.id === a.type)!
            return (
              <li key={`${a.a}-${a.b}`}>
                <span className="aspect-list__pair">
                  <span className="glyph">{bodyGlyph(a.a)}</span>
                  <span className="glyph" style={{ color: ASPECT_COLORS[info.nature] }}>{info.glyph}</span>
                  <span className="glyph">{bodyGlyph(a.b)}</span>
                </span>
                <span><strong>{bodyLabel(a.a)} {info.name.toLowerCase()} {bodyLabel(a.b)}</strong> <span className="muted">orbe {formatArc(a.orb)}</span></span>
                <span className="muted">{ASPECT_MEANINGS[a.type]}</span>
              </li>
            )
          })}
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
    </div>
  )
}
