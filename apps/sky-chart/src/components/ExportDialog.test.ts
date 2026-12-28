// Tests of the export dialog: the options it starts with.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { computeChart, DEFAULT_SETTINGS } from '../astro/chart'
import { DEFAULT_CONFIG } from '../dominance/config'
import { buildExport } from '../export/chartExport'
import { EXAMPLE_BIRTH, resolveBirth } from '../state/birth'
import { ExportDialog, type ExportOptions } from './ExportDialog'

const resolved = resolveBirth(EXAMPLE_BIRTH)!
const natal = computeChart(resolved.utcMs, { lat: EXAMPLE_BIRTH.lat, lon: EXAMPLE_BIRTH.lon }, DEFAULT_SETTINGS)

describe('ExportDialog', () => {
  it('includes the dominants and the analysis prompt by default', () => {
    const build = vi.fn((options: ExportOptions) => buildExport({
      birth: EXAMPLE_BIRTH, resolved, natal, settings: DEFAULT_SETTINGS, bodies: [], generatedAt: new Date('2026-12-13T10:00:00Z'),
      withPrompt: options.withPrompt, profile: DEFAULT_CONFIG, withDominance: options.withDominance,
    }))
    const html = renderToStaticMarkup(createElement(ExportDialog, {
      build, name: EXAMPLE_BIRTH.name, localDate: EXAMPLE_BIRTH.date, momentLabel: null,
      dominanceLabel: DEFAULT_CONFIG.label, onToast: () => {}, onClose: () => {},
    }))
    expect(build).toHaveBeenCalledWith({ withMoment: false, months: 0, withPrompt: true, withDominance: true })
    expect(html).toContain('## Consigne')
    expect(html).toContain('équipé du skill natal-chart-reading, choisissez JSON')
  })
})
