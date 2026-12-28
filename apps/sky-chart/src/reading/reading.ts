// The whole reading of a chart, as data: facts, tensions, personality traits and life themes. The words are in content/reading.ts.
import type { Chart } from '../astro/chart'
import { readFacts, type Facts, type ReadingOptions } from './facts'
import { readTensions, type Tensions } from './tensions'
import { readThemes, type ThemeReading } from './themes'
import { readTraits, type Traits } from './traits'

export interface Reading extends Traits {
  facts: Facts
  tensions: Tensions
  themes: ThemeReading[]
}

/** A pure function of the chart, the knowledge of the birth time and the dominance profile. */
export function readChart(chart: Chart, options: ReadingOptions): Reading {
  const facts = readFacts(chart, options)
  return { facts, tensions: readTensions(facts), themes: readThemes(facts), ...readTraits(facts) }
}
