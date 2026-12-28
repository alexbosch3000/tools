// Building blocks of the analysis view: cards, foldable sections, list of aspects, Moon and sign cards.
import type { ReactNode } from 'react'
import { signOf } from '../astro/angles'
import { ASPECTS, ASPECT_COLORS, ELEMENTS, SIGNS } from '../astro/zodiac'
import { ASPECT_MEANINGS, SIGN_KEYWORDS, STRENGTH_LABELS } from '../content/meanings'
import { bodyGlyph, bodyLabel, formatArc, formatPosition, roman } from '../format'
import type { ReadingAspect } from '../reading/facts'

export function Card({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`panel card ${className}`}>
      <h3>{title}</h3>
      {children}
    </section>
  )
}

/** A part of the reading that unfolds: its title and a summary stay visible. */
export function Section({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  return (
    <details className="panel section">
      <summary>
        <h3>{title}</h3>
        <span className="section__summary">{summary}</span>
      </summary>
      <div className="section__body">{children}</div>
    </details>
  )
}

/** Sentence of a section shortened by an unknown birth time. */
export const Unread = ({ children }: { children: string }) => <p className="warning unread">{children}</p>

/** Sign of the Ascendant, the Sun or the Moon, as a button that opens its details; `house` is null without a birth time. */
export function SignCard({ id, title, lon, house, onSelect }: { id: string; title: string; lon: number; house: number | null; onSelect: (id: string) => void }) {
  const sign = signOf(lon)
  return (
    <button type="button" className="panel trio-card" onClick={() => onSelect(id)}>
      <span className="trio-card__glyph" style={{ color: ELEMENTS[SIGNS[sign].element].color }}>{SIGNS[sign].glyph}</span>
      <span className="trio-card__title">{title}</span>
      <span className="trio-card__sign">{SIGNS[sign].name}</span>
      <span className="trio-card__meta">{formatPosition(lon, false)}{house !== null && ` · maison ${roman(house)}`}</span>
      <span className="trio-card__keywords">{SIGN_KEYWORDS[sign]}</span>
    </button>
  )
}

/** Aspects one per line, with their orb, their strength in words and the meaning of the aspect. */
export function AspectList({ aspects }: { aspects: ReadingAspect[] }) {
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
              <span className="muted">orbe {formatArc(a.orb)} · {STRENGTH_LABELS[a.strength]}{a.outOfSign && ', hors signe'}</span>
            </span>
            <span className="muted">{ASPECT_MEANINGS[a.type]}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function MoonIcon({ elongation }: { elongation: number }) {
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
