// Tests of the view of the aspects: content of the cards, conjunctions on the wheel, and what an unknown birth time hides.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Chart } from '../astro/chart'
import { BODY_IDS } from '../astro/zodiac'
import { quietChart, SAMPLE } from '../reading/fixtures/charts'
import { AspectsView } from './AspectsView'
import { ChartWheel } from './ChartWheel'

const BODIES = BODY_IDS.filter((id) => id !== 'fortune')
const render = (picked: string[], { chart = SAMPLE, timeUnknown = false, transitMode = false }: { chart?: Chart; timeUnknown?: boolean; transitMode?: boolean } = {}) =>
  renderToStaticMarkup(createElement(AspectsView, { chart, bodies: BODIES, orientation: 'asc', timeUnknown, transitMode, picked, onPick: () => {}, timeBar: null }))
const textOf = (html: string) => html.replace(/<title>.*?<\/title>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim()
const cardsOf = (html: string) => html.split('<li class="panel aspect-card"').slice(1).map((part) => textOf(`<li${part}`))
const arcs = (html: string) => html.match(/class="wheel__conjunction"/g)?.length ?? 0

describe('AspectsView', () => {
  it('describes an aspect with the sign and the house of both points', () => {
    const [card, ...others] = cardsOf(render(['sun', 'saturn']))
    expect(others).toEqual([])
    expect(card).toContain("Soleil trigone Saturne très fort Orbe 0°04', appliquant")
    expect(card).toContain('Soleil affirmation de soi Capricorne (Terre, cardinal) Maison X (la carrière, la réputation, les ambitions sociales)')
    expect(card).toContain('Saturne limites Taureau (Terre, fixe) Maison I (')
    expect(card).toContain('Signes : deux signes de même élément (Terre). Sens : Fluidité')
    expect(card).not.toMatch(/Hors signe|moins de 1°/)
  })

  it('warns about an aspect out of sign and about a body close to a cusp', () => {
    expect(cardsOf(render(['venus', 'mars']))[0]).toContain('Hors signe : pour cet aspect, on attend deux signes de même mode.')
    expect(cardsOf(render(['sun', 'moon']))[0]).toContain('À moins de 1° de la maison VII')
  })

  it('says that nothing links the points picked', () => {
    const html = render(['sun', 'venus'])
    expect(cardsOf(html)).toEqual([])
    expect(textOf(html)).toContain('Soleil et Vénus : aucun aspect ne les relie.')
  })

  it('draws the conjunctions, which the other wheels leave out', () => {
    expect(arcs(render(['pluto']))).toBe(1)
    expect(arcs(render(['moon']))).toBe(0)
    const wheel = createElement(ChartWheel, { chart: SAMPLE, bodies: BODIES, aspects: SAMPLE.aspects, orientation: 'asc', selected: null, onSelect: () => {} })
    expect(arcs(renderToStaticMarkup(wheel))).toBe(0)
  })

  it('dims the bodies that take no part in the aspects shown', () => {
    const dimmed = (html: string) => html.match(/is-dim/g)?.length ?? 0
    expect(dimmed(render([]))).toBe(0)
    expect(dimmed(render(['pluto']))).toBe(BODIES.length - 3)
  })

  it('names the aspects of a figure that have no card because they are not ticked', () => {
    const yod = quietChart({ sun: 10, moon: 70, saturn: 220 })
    expect(textOf(render([], { chart: yod }))).toContain('donc sans carte : quinconce.')
    expect(textOf(render([]))).not.toContain('donc sans carte')
  })

  it('leaves out the angles and the houses without a birth time, and says so', () => {
    const html = render([], { timeUnknown: true })
    expect(textOf(html)).toContain('Heure de naissance inconnue')
    expect(html).not.toMatch(/Maison [IVX]+|maison \d|wheel__angle|wheel__house-number/)
    expect(cardsOf(html).join(' ')).not.toMatch(/Ascendant|Milieu du Ciel/)
  })

  it('says that the aspects stay those of the birth while the transits move', () => {
    expect(textOf(render([], { transitMode: true }))).toContain('cette vue garde les aspects de naissance')
    expect(textOf(render([]))).not.toContain('Mode « Transits »')
  })
})
