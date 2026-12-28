// Dominance part of the chart export: the active profile in detail, and the scores of the chart under every shipped profile.
import type { Chart } from '../astro/chart'
import { BODIES } from '../astro/zodiac'
import { contributionLine, describeDispositors, WARNING_TEXTS } from '../content/dominance'
import { configFingerprint, PRESETS, type DominanceConfig } from '../dominance/config'
import type { Dispositors } from '../dominance/dispositors'
import { computeDominance, ranksOf, roundNumbers, type DominanceResult } from '../dominance/engine'
import type { ExportDispositors, ExportDominance, ExportProfile } from './exportTypes'

const DIGITS = 4

const exportDispositors = (d: Dispositors): ExportDispositors => ({
  system: d.system,
  of: { ...d.of },
  cycles: d.cycles.map((c) => [...c]),
  final: d.final,
  text: describeDispositors(d),
})

/** Results are rounded; the profile is not, so that it gives the same fingerprint and scores when imported again. */
const exportProfile = (result: DominanceResult): ExportProfile => ({
  ...result.methodology,
  config: result.config,
  planets: roundNumbers(result.planets.map(({ id, rank, total, families }) => ({ id, rank, total, families })), DIGITS),
  dispositors: exportDispositors(result.dispositors),
})

export function buildDominanceExport(chart: Chart, config: DominanceConfig, timeUnknown: boolean): ExportDominance {
  const result = computeDominance(chart, config, { timeUnknown })
  const presetResults = PRESETS.map((preset) => computeDominance(chart, preset, { timeUnknown }))
  const presetRanks = presetResults.map((r) => [r.methodology.id, ranksOf(r)] as const)
  return {
    methodology: result.methodology,
    config: result.config,
    presets: PRESETS.map((p) => ({ id: p.id, label: p.label, fingerprint: configFingerprint(p) })),
    planets: roundNumbers(result.planets.map((p) => ({
      id: p.id,
      name: BODIES[p.id].name,
      rank: p.rank,
      total: p.total,
      families: p.families,
      presetRanks: Object.fromEntries(presetRanks.map(([id, ranks]) => [id, ranks[p.id]])),
      contributions: p.contributions.map((c) => ({ family: c.family, rule: c.rule, points: c.points, evidence: c.evidence, text: contributionLine(c) })),
    })), DIGITS),
    profiles: presetResults.map(exportProfile),
    dispositors: exportDispositors(result.dispositors),
    warnings: result.warnings.map((w) => WARNING_TEXTS[w.code](w)),
  }
}
