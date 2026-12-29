// Chart wheel in SVG: zodiac, houses, angles, planets with overlap avoidance, aspects and an optional transit ring.
import { useMemo, useState } from 'react'
import type { Aspect } from '../astro/aspects'
import type { Chart } from '../astro/chart'
import { arc, formatDegreeInSign, separation, zodiacPosition } from '../astro/angles'
import { angleOfCusp, type AngleName } from '../astro/houses'
import { ASPECT_COLORS, ASPECTS, BODIES, ELEMENTS, SIGNS, type BodyId } from '../astro/zodiac'
import { polar, spreadLongitudes } from '../wheel/layout'
import { ANGLE_SYMBOLS, bodyLabel, roman, signName } from '../format'

interface Props {
  chart: Chart
  transit?: Chart | null
  bodies: readonly BodyId[]
  aspects: readonly Aspect[]
  crossAspects?: readonly Aspect[]
  orientation: 'asc' | 'aries'
  selected: string | null
  onSelect: (id: string | null) => void
  compact?: boolean
  showHouses?: boolean
  showAspects?: boolean
  showAngles?: boolean
  title?: string
  /**
   * Several points can be picked, and `aspects` holds only theirs: the bodies that take no part are dimmed, conjunctions
   * are drawn too, and hovering changes nothing. `onSelect` receives the body to pick or to release.
   */
  picked?: readonly string[]
  /** Draws the zone within `orb` degrees of each angle of non-zero weight, and rings the bodies inside it. */
  angularity?: { orb: number; weights: Readonly<Record<AngleName, number>> }
}

const R_OUTER = 290
const R_ZODIAC = 248
const R_ASPECT = 118
const R_TRANSIT = 316
const aspectInfo = (id: string) => ASPECTS.find((a) => a.id === id)!

/** SVG path of an annular sector between two longitudes. */
function sector(from: number, to: number, r1: number, r2: number, ref: number): string {
  const [x1, y1] = polar(from, r2, ref)
  const [x2, y2] = polar(to, r2, ref)
  const [x3, y3] = polar(to, r1, ref)
  const [x4, y4] = polar(from, r1, ref)
  const large = ((to - from + 360) % 360) > 180 ? 1 : 0
  // Increasing longitude runs counter-clockwise on screen: sweep flag 0 on the outer arc.
  return `M${x1},${y1} A${r2},${r2} 0 ${large} 0 ${x2},${y2} L${x3},${y3} A${r1},${r1} 0 ${large} 1 ${x4},${y4} Z`
}

const f = (n: number) => Math.round(n * 100) / 100

/** Radius of the arcs of the conjunctions, just inside the ring of the aspects, and how far they reach past each body, degrees. */
const R_CONJUNCTION = R_ASPECT - 7
const CONJUNCTION_MARGIN = 2

/** Arc that joins two bodies in conjunction: a line between them would be too short to be seen. */
function conjunctionArc(a: number, b: number, ref: number): string {
  const [from, to] = arc(a, b) < 180 ? [a, b] : [b, a]
  const [x1, y1] = polar(from - CONJUNCTION_MARGIN, R_CONJUNCTION, ref)
  const [x2, y2] = polar(to + CONJUNCTION_MARGIN, R_CONJUNCTION, ref)
  return `M${f(x1)},${f(y1)} A${R_CONJUNCTION},${R_CONJUNCTION} 0 0 0 ${f(x2)},${f(y2)}`
}

export function ChartWheel({
  chart, transit, bodies, aspects, crossAspects = [], orientation, selected, onSelect,
  compact = false, showHouses = true, showAspects = true, showAngles = true, title, picked, angularity,
}: Props) {
  const [hovered, setHovered] = useState<string | null>(null)
  const ref = orientation === 'asc' ? chart.houses.asc : 0
  const visible = new Set<string>([...bodies, 'asc', 'mc'])
  // A body hidden in the settings can be selected from the analysis: nothing on the wheel is then in focus.
  const focus = picked ? null : hovered ?? (selected !== null && visible.has(selected) ? selected : null)
  const hasTransit = Boolean(transit)
  const extent = hasTransit ? 345 : 318
  const glyphRadius = compact ? 214 : 218

  const display = useMemo(() => {
    const lons = bodies.map((id) => chart.points[id].lon)
    return spreadLongitudes(lons, compact ? 8.5 : 7.2)
  }, [bodies, chart, compact])
  const transitDisplay = useMemo(
    () => (transit ? spreadLongitudes(bodies.map((id) => transit.points[id].lon), 6.5) : []),
    [bodies, transit],
  )

  const angles: { id: AngleName; lon: number }[] = [
    { id: 'asc', lon: chart.houses.asc }, { id: 'ic', lon: chart.houses.mc + 180 },
    { id: 'dsc', lon: chart.houses.asc + 180 }, { id: 'mc', lon: chart.houses.mc },
  ]
  const lonOf = (id: string, source: Chart) => id === 'asc' ? source.houses.asc : id === 'mc' ? source.houses.mc
    : source.points[id as BodyId]?.lon
  const shownAspects = showAspects ? aspects.filter((a) => visible.has(a.a) && visible.has(a.b)) : []
  const shownCross = transit && showAspects ? crossAspects.filter((a) => visible.has(a.a) && visible.has(a.b)) : []
  const lit = picked?.length ? new Set([...picked, ...shownAspects.flatMap((a) => [a.a, a.b])]) : null
  const isSelected = (id: string) => (picked ? picked.includes(id) : selected === id)
  const involves = (a: Aspect) => focus !== null && (a.a === focus || a.b === focus)
  const zones = angularity ? angles.filter((a) => angularity.weights[a.id] > 0) : []
  const isAngular = (lon: number) => zones.some((a) => separation(a.lon, lon) < angularity!.orb)

  return (
    <svg
      className={`wheel${compact ? ' wheel--compact' : ''}`}
      viewBox={`${-extent} ${-extent} ${2 * extent} ${2 * extent}`}
      role="img"
      aria-label={title ?? 'Roue du thème'}
      onClick={(e) => { if (e.target === e.currentTarget) onSelect(null) }}
    >
      <circle r={R_OUTER} className="wheel__bg" />
      {hasTransit && <circle r={R_OUTER + 48} className="wheel__transit-ring" />}

      {SIGNS.map((sign, i) => {
        const [gx, gy] = polar(i * 30 + 15, (R_OUTER + R_ZODIAC) / 2, ref)
        return (
          <g key={sign.id}>
            <path d={sector(i * 30, i * 30 + 30, R_ZODIAC, R_OUTER, ref)} fill={ELEMENTS[sign.element].color} className="wheel__sign" />
            <text x={f(gx)} y={f(gy)} className="wheel__sign-glyph" fill={ELEMENTS[sign.element].color}>
              <title>{sign.name}</title>
              {sign.glyph}
            </text>
          </g>
        )
      })}
      {Array.from({ length: 72 }, (_, i) => {
        const lon = i * 5
        const length = lon % 30 === 0 ? 0 : lon % 10 === 0 ? 10 : 6
        if (length === 0) {
          const [x1, y1] = polar(lon, R_ZODIAC, ref)
          const [x2, y2] = polar(lon, R_OUTER, ref)
          return <line key={i} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} className="wheel__sign-edge" />
        }
        const [x1, y1] = polar(lon, R_ZODIAC, ref)
        const [x2, y2] = polar(lon, R_ZODIAC - length, ref)
        return <line key={i} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} className="wheel__tick" />
      })}
      <circle r={R_ZODIAC} className="wheel__ring" />
      <circle r={R_ASPECT} className="wheel__ring wheel__ring--inner" />

      {showHouses && chart.houses.cusps.map((cusp, i) => {
        const next = chart.houses.cusps[(i + 1) % 12]
        const mid = cusp + arc(cusp, next) / 2
        const [x1, y1] = polar(cusp, R_ASPECT, ref)
        const [x2, y2] = polar(cusp, R_ZODIAC, ref)
        const [nx, ny] = polar(mid, R_ASPECT + 15, ref)
        const isAngle = angleOfCusp(i + 1, chart.houses.system) !== null
        return (
          <g key={i}>
            {!isAngle && <line x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} className="wheel__cusp" />}
            <text x={f(nx)} y={f(ny)} className="wheel__house-number">{roman(i + 1)}</text>
          </g>
        )
      })}

      {zones.map((a) => (
        <path key={`zone-${a.id}`} d={sector(a.lon - angularity!.orb, a.lon + angularity!.orb, R_ASPECT, R_ZODIAC, ref)}
          className="wheel__angular-zone" opacity={0.08 + 0.12 * angularity!.weights[a.id]} />
      ))}

      {showAngles && angles.map((a) => {
        const [x1, y1] = polar(a.lon, R_ASPECT, ref)
        const [x2, y2] = polar(a.lon, R_OUTER + 8, ref)
        const [lx, ly] = polar(a.lon, R_OUTER + (hasTransit ? 30 : 4), ref)
        const label = ANGLE_SYMBOLS[a.id]
        return (
          <g key={a.id} className={`wheel__angle wheel__angle--${a.id}`}>
            <line x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} />
            {!hasTransit && (
              <text x={f(lx)} y={f(ly)} className="wheel__angle-label" dy={a.id === 'mc' ? -6 : a.id === 'ic' ? 12 : 0}
                dx={a.id === 'asc' ? -14 : a.id === 'dsc' ? 14 : 0}>
                {label}
              </text>
            )}
          </g>
        )
      })}

      <g className="wheel__aspects">
        {shownAspects.map((a) => {
          const info = aspectInfo(a.type)
          const strength = 1 - a.orb / a.maxOrb
          if (info.angle === 0) {
            return picked && (
              <path key={`${a.a}-${a.b}`} d={conjunctionArc(lonOf(a.a, chart), lonOf(a.b, chart), ref)} className="wheel__conjunction"
                stroke={ASPECT_COLORS[info.nature]} opacity={0.6 + 0.4 * strength}>
                <title>{`${bodyLabel(a.a)} ${info.name.toLowerCase()} ${bodyLabel(a.b)}, orbe ${a.orb.toFixed(1)}°`}</title>
              </path>
            )
          }
          const [x1, y1] = polar(lonOf(a.a, chart), R_ASPECT, ref)
          const [x2, y2] = polar(lonOf(a.b, chart), R_ASPECT, ref)
          const dim = focus !== null && !involves(a)
          return (
            <line key={`${a.a}-${a.b}`} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)}
              stroke={ASPECT_COLORS[info.nature]} strokeWidth={0.8 + 2 * strength}
              strokeDasharray={info.major ? undefined : '5 4'}
              opacity={dim ? 0.08 : 0.35 + 0.6 * strength}>
              <title>{`${bodyLabel(a.a)} ${info.name.toLowerCase()} ${bodyLabel(a.b)}, orbe ${a.orb.toFixed(1)}°`}</title>
            </line>
          )
        })}
        {shownCross.map((a) => {
          const info = aspectInfo(a.type)
          const [x1, y1] = polar(transit!.points[a.a as BodyId].lon, R_ASPECT, ref)
          const [x2, y2] = polar(lonOf(a.b, chart), R_ASPECT, ref)
          return (
            <line key={`t-${a.a}-${a.b}`} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)}
              stroke={ASPECT_COLORS[info.nature]} strokeWidth={1.4} strokeDasharray="2 3" opacity={0.85}>
              <title>{`${bodyLabel(a.a)} en transit ${info.name.toLowerCase()} ${bodyLabel(a.b)} natal, orbe ${a.orb.toFixed(1)}°`}</title>
            </line>
          )
        })}
      </g>

      {bodies.map((id, i) => {
        const p = chart.points[id]
        const info = BODIES[id]
        const shown = display[i]
        const [tx1, ty1] = polar(p.lon, R_ZODIAC, ref)
        const [tx2, ty2] = polar(p.lon, R_ZODIAC - 9, ref)
        const [cx, cy] = polar(shown, glyphRadius + 14, ref)
        const [gx, gy] = polar(shown, glyphRadius, ref)
        const [dx, dy] = polar(shown, glyphRadius - 26, ref)
        const [sx, sy] = polar(shown, glyphRadius - 42, ref)
        const [mx, my] = polar(shown, glyphRadius - 57, ref)
        const [rx, ry] = polar(shown, glyphRadius - 71, ref)
        const [ax, ay] = polar(p.lon, R_ASPECT, ref)
        const z = zodiacPosition(p.lon)
        const isFocus = picked ? picked.includes(id) : focus === id
        const isDim = lit ? !lit.has(id) : focus !== null && !isFocus
        const label = `${info.name} ${formatDegreeInSign(p.lon)} ${signName(p.sign)}${showHouses ? `, maison ${p.house}` : ''}${p.retrograde ? ', rétrograde' : ''}`
        return (
          <g key={id} className={`wheel__body${isFocus ? ' is-focus' : ''}${isDim ? ' is-dim' : ''}`}
            role="button" tabIndex={0} aria-label={label} aria-pressed={isSelected(id)}
            onMouseEnter={() => setHovered(id)} onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered(id)} onBlur={() => setHovered(null)}
            onClick={() => onSelect(selected === id ? null : id)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(selected === id ? null : id) } }}>
            <title>{label}</title>
            <line x1={f(tx1)} y1={f(ty1)} x2={f(tx2)} y2={f(ty2)} stroke={info.color} strokeWidth={2} />
            <line x1={f(tx2)} y1={f(ty2)} x2={f(cx)} y2={f(cy)} className="wheel__leader" />
            <circle cx={f(ax)} cy={f(ay)} r={2.6} fill={info.color} />
            <circle cx={f(gx)} cy={f(gy)} r={15} className="wheel__hit" />
            {angularity && isAngular(p.lon) && <circle cx={f(gx)} cy={f(gy)} r={17} className="wheel__angular-ring" />}
            <text x={f(gx)} y={f(gy)} className="wheel__glyph" fill={info.color}>{info.glyph}</text>
            <text x={f(dx)} y={f(dy)} className="wheel__degree">{z.degree}°</text>
            {!compact && (
              <>
                <text x={f(sx)} y={f(sy)} className="wheel__degree-sign" fill={ELEMENTS[SIGNS[z.sign].element].color}>{SIGNS[z.sign].glyph}</text>
                <text x={f(mx)} y={f(my)} className="wheel__minute">{String(z.minute).padStart(2, '0')}'</text>
                {p.retrograde && <text x={f(rx)} y={f(ry)} className="wheel__retro">℞</text>}
              </>
            )}
          </g>
        )
      })}

      {transit && bodies.map((id, i) => {
        const p = transit.points[id]
        const info = BODIES[id]
        const [tx1, ty1] = polar(p.lon, R_OUTER, ref)
        const [tx2, ty2] = polar(p.lon, R_OUTER + 7, ref)
        const [gx, gy] = polar(transitDisplay[i], R_TRANSIT + 4, ref)
        return (
          <g key={`t-${id}`} className="wheel__transit">
            <title>{`${info.name} en transit : ${formatDegreeInSign(p.lon)} ${signName(p.sign)}, maison natale ${p.house}${p.retrograde ? ', rétrograde' : ''}`}</title>
            <line x1={f(tx1)} y1={f(ty1)} x2={f(tx2)} y2={f(ty2)} stroke={info.color} strokeWidth={2} />
            <text x={f(gx)} y={f(gy)} className="wheel__glyph wheel__glyph--transit" fill={info.color}>{info.glyph}</text>
            {p.retrograde && <text x={f(gx)} y={f(gy) + 15} className="wheel__retro">℞</text>}
          </g>
        )
      })}
    </svg>
  )
}
