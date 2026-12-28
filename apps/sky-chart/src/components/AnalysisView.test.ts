// Tests of the synthesis: its order, the dominant element and mode, the rulers of the Ascendant and the tightest aspects.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS, type Chart } from '../astro/chart'
import { AnalysisView } from './AnalysisView'

const chartAt = (utc: string) => computeChart(Date.parse(utc), { lat: 48.8534, lon: 2.3488 }, DEFAULT_SETTINGS)
const SAMPLE = chartAt('2000-01-01T11:00:00Z')
const render = (chart: Chart) => renderToStaticMarkup(createElement(AnalysisView, { chart, timeUnknown: false, momentLabel: null, onSelect: () => {} }))
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const all = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].map((m) => textOf(m[1]).trim())

describe('AnalysisView', () => {
  it('follows the order of the reading contract', () => {
    const html = render(SAMPLE)
    expect(all(html, /trio-card__title">(.*?)<\/span>/g)).toEqual(['Ascendant', 'Maître d’Ascendant', 'Soleil', 'Lune'])
    expect(all(html, /<h3>(.*?)<\/h3>/g)).toEqual([
      'Phase de la Lune natale', 'Éléments', 'Modes', 'Hémisphères', 'Dignités', 'Lecture planète par planète',
      'Aspects les plus serrés', 'Figures et concentrations', 'Maîtres des maisons',
    ])
  })

  it('names a dominant element or mode only when it is clear, and gives both counts', () => {
    const text = textOf(render(SAMPLE))
    expect(text).toContain('Aucune dominante nette')
    expect(text).toContain('Dominante nette : Fixe')
    expect(text).toMatch(/Feu [^0-9]*3 \(4\)/)
    expect(text).toMatch(/Mutable [^0-9]*2 \(4\)/)
  })

  it('gives the traditional ruler of the Ascendant first, then the modern one when it differs', () => {
    const card = (chart: Chart) => textOf(/trio-card--static">(.*?)<\/div>/.exec(render(chart))![1])
    expect(card(SAMPLE)).toMatch(/Maître d’Ascendant Jupiter en Bélier · maison I .*Maître moderne : Neptune en Verseau · maison XI/)
    expect(card(chartAt('2000-01-01T13:00:00Z'))).not.toContain('Maître moderne')
  })

  it('keeps Chiron, the node and Lilith out of the main list of aspects', () => {
    const [main, secondary] = all(render(SAMPLE), /<ul class="aspect-list">(.*?)<\/ul>/g)
    expect(main).not.toMatch(/Chiron|Nœud|Lilith/)
    expect(main.match(/orbe/g)).toHaveLength(8)
    expect(main).toMatch(/orbe 0°\d+' · très fort/)
    for (const line of all(render(SAMPLE), /<ul class="aspect-list">.*?<\/ul>.*?<ul class="aspect-list">(.*?)<\/ul>/g)[0].split('orbe').slice(0, -1)) {
      expect(line).toMatch(/Chiron|Nœud|Lilith/)
    }
    expect(secondary).toContain('orbe')
  })

  it('shows a kite and a mystic rectangle', () => {
    const points = ['sun', 'moon', 'mars', 'venus']
    const text = textOf(render({ ...SAMPLE, patterns: [{ type: 'kite', points }, { type: 'mysticRectangle', points }] }))
    expect(text).toContain('Cerf-volant : ')
    expect(text).toContain('Rectangle mystique : ')
  })
})
