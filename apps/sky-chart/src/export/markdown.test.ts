// Tests of the Markdown export: structure, tables that stay rectangular, and content a reader can rely on.
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS } from '../astro/chart'
import { BODY_IDS } from '../astro/zodiac'
import { EXAMPLE_BIRTH, resolveBirth, type BirthInput } from '../state/birth'
import { buildExport, type ExportInput } from './chartExport'
import { toMarkdown } from './markdown'

const resolved = resolveBirth(EXAMPLE_BIRTH)!
const place = { lat: EXAMPLE_BIRTH.lat, lon: EXAMPLE_BIRTH.lon }
const natal = computeChart(resolved.utcMs, place, DEFAULT_SETTINGS)
const base: ExportInput = {
  birth: EXAMPLE_BIRTH, resolved, natal, settings: DEFAULT_SETTINGS, bodies: [...BODY_IDS], generatedAt: new Date('2026-12-13T10:00:00Z'), withPrompt: false,
}
const markdown = toMarkdown(buildExport(base))

/** Number of cells of a table line, not counting escaped pipes. */
const cells = (line: string) => line.replace(/\\\|/g, '').split('|').length - 2

describe('toMarkdown', () => {
  it('has a title and every section of the chart', () => {
    expect(markdown).toMatch(/^# Thème natal : Exemple$/m)
    for (const title of ['Naissance', 'Réglages de calcul', 'Angles', 'Maisons', 'Astres et points', 'Figures et concentrations', 'Équilibres', 'Lune', 'Maître d’Ascendant', 'Notes de lecture']) {
      expect(markdown, title).toContain(`## ${title}\n`)
    }
    expect(markdown).toMatch(/^## Aspects/m)
  })

  it('lists the Sun with its sign, degree and house', () => {
    const row = markdown.split('\n').find((line) => line.startsWith('| Soleil |'))!
    expect(row).toMatch(/\| 10°\d{2}' Capricorne \| \d+ \| non \|/)
  })

  it('gives the distance of the Moon with enough digits to be useful', () => {
    const moon = markdown.split('\n').find((line) => line.startsWith('| Lune |'))!
    expect(moon).toMatch(/\| 0\.00\d{3} \|/)
  })

  it('marks Saturn retrograde and writes a dash where a value does not apply', () => {
    const saturn = markdown.split('\n').find((line) => line.startsWith('| Saturne |'))!
    expect(saturn).toContain('| oui |')
    const fortune = markdown.split('\n').find((line) => line.startsWith('| Part de Fortune |'))!
    expect(fortune).toMatch(/\| - \| - \|/)
  })

  it('keeps every table rectangular', () => {
    const lines = markdown.split('\n')
    let header = -1
    let tables = 0
    lines.forEach((line, i) => {
      if (!line.startsWith('|')) { header = -1; return }
      if (header < 0) { header = cells(line); tables++ }
      expect(cells(line), `line ${i + 1}: ${line}`).toBe(header)
    })
    expect(tables).toBeGreaterThanOrEqual(8)
  })

  it('contains no placeholder of a missing value', () => {
    expect(markdown).not.toMatch(/undefined|NaN|\[object|null/)
  })

  it('escapes the pipes of free text so the tables stay intact', () => {
    const birth: BirthInput = { ...EXAMPLE_BIRTH, placeLabel: 'Paris | 75' }
    const text = toMarkdown(buildExport({ ...base, birth }))
    expect(text).toContain('Paris \\| 75')
  })

  it('opens with the analysis prompt when asked', () => {
    const text = toMarkdown(buildExport({ ...base, withPrompt: true }))
    expect(text).toMatch(/^## Consigne\n\nTu es un astrologue/m)
    expect(markdown).not.toContain('## Consigne')
  })

  it('adds the displayed moment with the natal houses and its transit aspects', () => {
    const momentMs = Date.UTC(2026, 11, 13, 10, 0)
    const chart = computeChart(momentMs, place, DEFAULT_SETTINGS, natal.houses)
    const text = toMarkdown(buildExport({ ...base, moment: { chart, offsetMinutes: 60 } }))
    expect(text).toContain('## Moment affiché (transits)')
    expect(text).toContain('maisons du thème natal')
  })

  it('says when the birth time is unknown', () => {
    const birth: BirthInput = { ...EXAMPLE_BIRTH, timeUnknown: true }
    const text = toMarkdown(buildExport({ ...base, birth }))
    expect(text).toContain('heure inconnue, midi utilisé')
    expect(text).toContain('> Attention : Heure de naissance inconnue')
  })

  it('ends with a newline and no dash other than the hyphen', () => {
    expect(markdown.endsWith('\n')).toBe(true)
    expect(markdown).not.toMatch(/[–—]/)
  })
})
