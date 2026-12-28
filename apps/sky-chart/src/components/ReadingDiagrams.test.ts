// Tests of the diagrams of the reading: the same information in words as in the drawing, and the astrology only on demand.
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ASPECTS, BODIES, SIGNS } from '../astro/zodiac'
import { traitText } from '../content/reading'
import { quietChart, read, SAMPLE, simulatedCharts } from '../reading/fixtures/charts'
import { TendencyProfile, TensionBalance, ThemeCard, TraitMap } from './ReadingDiagrams'

const render = (element: ReactElement) => renderToStaticMarkup(element)
const textOf = (html: string) => html.replace(/<title>.*?<\/title>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
/** What shows before the reader asks for the astrological facts. */
const shown = (html: string) => textOf(html.split('<details class="evidence">')[0])
const widths = (html: string, name: string) => [...html.matchAll(new RegExp(`class="${name}" style="width:([\\d.]+)%`, 'g'))].map((m) => Number(m[1]))

const SAMPLE_READING = read(SAMPLE)
const READINGS = [SAMPLE_READING, ...simulatedCharts(30).map((chart) => read(chart))]

const themeCard = (reading: typeof SAMPLE_READING, id: string) =>
  render(createElement(ThemeCard, { theme: reading.themes.find((t) => t.id === id)!, tendencies: reading.tendencies, balanceSummary: '' }))
const tensionBalance = (tension: typeof SAMPLE_READING.tensions.ranked[number]) => render(createElement(TensionBalance, { tension }))

describe('TraitMap', () => {
  it('gives a screen reader the list of the links instead of the drawing, with the same names and numbers', () => {
    for (const { traits, links } of READINGS.filter((r) => r.links.length)) {
      const [, svg, words] = /(<svg.*<\/svg>)(.*)/.exec(render(createElement(TraitMap, { traits, links })))!
      expect(svg).toContain('aria-hidden="true"')
      const drawn = [...svg.matchAll(/<title>\d+\. (.*?)<\/title>/g)].map((m) => m[1])
      const listed = [...words.split('</ol>')[0].matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''))
      expect(listed).toEqual(drawn)
      expect(listed).toHaveLength(links.length)
      for (const { quality } of traits) expect(textOf(svg)).toContain(traitText(quality).name)
    }
  })

  it('tells the two kinds of links apart by a word and a line style, and explains only those it draws', () => {
    const { traits, links } = SAMPLE_READING
    const map = (kind?: string) => render(createElement(TraitMap, { traits, links: links.filter((link) => !kind || link.kind === kind) }))
    expect(map().match(/trait-map__link is-contradiction/g)).toHaveLength(4)
    expect(map().match(/trait-map__link is-reinforcement/g)).toHaveLength(1)
    expect(textOf(map())).toMatch(/Contradiction : les deux traits.*Renforcement : les deux traits/)
    expect(textOf(map('contradiction'))).not.toContain('enforcement')
  })
})

describe('TensionBalance', () => {
  it('names the two poles, what links them and what supports each one', () => {
    const [linked, , , , supported] = SAMPLE_READING.tensions.ranked.map((t) => textOf(tensionBalance(t)))
    expect(linked).toBe('Besoins émotionnels / limites Force : fort Relie les deux : affirmation de soi')
    expect(supported).toBe('Liens et plaisir / action Force : notable '
      + 'Soutien de « liens et plaisir » : idéal, direction à suivre Soutien de « action » : vie publique, expansion')
  })

  it('says when nothing balances a tension', () => {
    const [alone] = read(quietChart({ sun: 0, saturn: 180 })).tensions.ranked
    expect(textOf(tensionBalance(alone))).toBe('Affirmation de soi / limites Force : très fort Aucun contrepoids')
  })
})

describe('TendencyProfile', () => {
  it('draws every bar at the same scale', () => {
    const html = render(createElement(TendencyProfile, { groups: SAMPLE_READING.tendencies, timeKnown: true }))
    expect(widths(html, 'bars__bar')).toEqual([3, 3, 3, 1, 3, 5, 2, 8, 2, 7, 3].map((count) => (count / 8) * 100))
    expect(widths(html, 'bars__bar bars__bar--angles')).toEqual([1, 1, 2].map((count) => (count / 8) * 100))
  })

  it('counts the planets alone without a birth time', () => {
    const text = textOf(render(createElement(TendencyProfile, { groups: read(SAMPLE, true).tendencies, timeKnown: false })))
    expect(text).toContain('Énergie Feu 3 Sens du concret')
    expect(text).not.toMatch(/Ascendant|horizon|d’un même côté/)
  })
})

describe('ThemeCard', () => {
  it('tells what colours the theme, then what agrees and what disagrees', () => {
    expect(shown(themeCard(SAMPLE_READING, 'love'))).toBe('Ce qui colore ce thème Liens et plaisir idéal, aventure, enthousiasme '
      + 'Le couple, les associations, les autres analyse, service, précision '
      + 'La création, les plaisirs, les amours, les enfants sensibilité, protection, attachement ; avec direction à suivre '
      + 'Ce qui s’accorde Liens et plaisir + idéal fort Ce qui se contrarie Liens et plaisir / action notable')
    expect(shown(themeCard(SAMPLE_READING, 'identity'))).toMatch(/Tempérament aucune dominante nette ; faible : émotions Rythme dominante nette : maintenir .*Ce qui se contrarie Rien de notable\.$/)
  })

  it('draws a longer bar for a stronger link', () => {
    expect(widths(themeCard(SAMPLE_READING, 'identity'), 'theme-side__bar')).toEqual([100, 80, 80, 80])
    expect(widths(themeCard(SAMPLE_READING, 'love'), 'theme-side__bar')).toEqual([80, 60])
  })
})

describe('everyday words', () => {
  const ASTROLOGY = new RegExp(`(?<!\\p{L})(${[...Object.values(BODIES), ...SIGNS, ...ASPECTS].map((x) => x.name).join('|')}|Maison|Ascendant|Milieu du Ciel|Maître)(?!\\p{L})`, 'iu')

  it('come first in the tensions and the themes: the astrology is only in the part to unfold', () => {
    for (const reading of READINGS) {
      for (const { id } of reading.themes) expect(shown(themeCard(reading, id)), id).not.toMatch(ASTROLOGY)
      for (const tension of reading.tensions.ranked) expect(textOf(tensionBalance(tension))).not.toMatch(ASTROLOGY)
    }
    expect(textOf(themeCard(SAMPLE_READING, 'love'))).toMatch(ASTROLOGY)
  })
})
