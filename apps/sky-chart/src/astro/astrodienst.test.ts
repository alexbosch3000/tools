// Compares five charts of fictitious people with the data sheets of Astro.com, which also uses the Swiss Ephemeris.
import { describe, expect, it } from 'vitest'
import { computeChart, type ChartSettings } from './chart'
import reference from './fixtures/astrodienst.json'
import { compareWithAstrodienst, SITE_SETTINGS } from './fixtures/compare'

describe.each(reference)('Astro.com chart $id', (ref) => {
  const chartWith = (settings: ChartSettings) => computeChart(Date.parse(ref.utc), ref, settings)
  const { checks } = compareWithAstrodienst(ref, chartWith(SITE_SETTINGS.astrodienst), chartWith(SITE_SETTINGS.astrodienstTrueNode))
  it.each(checks)('$group: $item', ({ error }) => expect(error).toBeNull())
})
