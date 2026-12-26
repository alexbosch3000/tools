// Compares nine charts of fictitious people with what Astrotheme displays: every difference that is not a named convention fails.
import { describe, expect, it } from 'vitest'
import { computeChart } from './chart'
import reference from './fixtures/astrotheme.json'
import { compareWithAstrotheme, SITE_SETTINGS } from './fixtures/compare'

describe.each(reference)('Astrotheme chart $id', (ref) => {
  const { checks } = compareWithAstrotheme(ref, computeChart(Date.parse(ref.utc), ref, SITE_SETTINGS.astrotheme))
  it.each(checks)('$group: $item', ({ error }) => expect(error).toBeNull())
})
