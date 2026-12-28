// Tests of the synthesis: what it says when two groups have as many points.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS } from '../astro/chart'
import { AnalysisView } from './AnalysisView'

const notes = (utc: string) => {
  const chart = computeChart(Date.parse(utc), { lat: 48.8534, lon: 2.3488 }, DEFAULT_SETTINGS)
  const html = renderToStaticMarkup(createElement(AnalysisView, { chart, timeUnknown: false, momentLabel: null, onSelect: () => {} }))
  return [...html.matchAll(/Dominantes? : <strong>.*?<\/strong>/g)].map((m) => m[0])
}

describe('AnalysisView', () => {
  it('names the element and the mode that have the most points', () => {
    expect(notes('2000-01-01T11:00:00Z')).toEqual(['Dominante : <strong>Feu</strong>', 'Dominante : <strong>Fixe</strong>'])
  })

  it('names both when two are tied', () => {
    expect(notes('2000-01-11T11:00:00Z')).toEqual(['Dominantes : <strong>Feu et Terre</strong>', 'Dominante : <strong>Cardinal</strong>'])
  })
})
