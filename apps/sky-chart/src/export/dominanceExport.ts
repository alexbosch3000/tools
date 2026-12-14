// Dominance part of the chart export: the ranking, every contribution with its data and its text, and the dispositors.
import type { Chart } from '../astro/chart'
import { BODIES } from '../astro/zodiac'
import { contributionLine, describeDispositors, WARNING_TEXTS } from '../content/dominance'
import { configFingerprint, PRESETS, type DominanceConfig } from '../dominance/config'
import { computeDominance, ranksOf, roundNumbers } from '../dominance/engine'
import type { ExportDominance } from './exportTypes'

export function buildDominanceExport(chart: Chart, config: DominanceConfig, timeUnknown: boolean): ExportDominance {
  const result = computeDominance(chart, config, { timeUnknown })
  const presetRanks = PRESETS.map((preset) => [preset.id, ranksOf(computeDominance(chart, preset, { timeUnknown }))] as const)
  const { dispositors } = result
  // Results are rounded; the profile is not, so that it gives the same fingerprint and scores when imported again.
  const rounded = roundNumbers({
    presets: PRESETS.map((p) => ({ id: p.id, label: p.label, fingerprint: configFingerprint(p) })),
    planets: result.planets.map((p) => ({
      id: p.id,
      name: BODIES[p.id].name,
      rank: p.rank,
      total: p.total,
      families: p.families,
      presetRanks: Object.fromEntries(presetRanks.map(([id, ranks]) => [id, ranks[p.id]])),
      contributions: p.contributions.map((c) => ({ family: c.family, rule: c.rule, points: c.points, evidence: c.evidence, text: contributionLine(c) })),
    })),
    dispositors: {
      system: dispositors.system,
      of: { ...dispositors.of },
      cycles: dispositors.cycles.map((c) => [...c]),
      final: dispositors.final,
      text: describeDispositors(dispositors),
    },
    warnings: result.warnings.map((w) => WARNING_TEXTS[w.code](w)),
  }, 4)
  return { methodology: result.methodology, config: result.config, ...rounded }
}
