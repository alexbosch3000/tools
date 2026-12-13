// Rulership family: rulers of the Ascendant, the Midheaven and the luminaries, dispositors and mutual receptions.
import { signOf } from '../astro/angles'
import type { Chart } from '../astro/chart'
import { signRuler } from '../astro/dignities'
import { PLANET_IDS } from '../astro/zodiac'
import type { DominanceConfig } from './config'
import type { Contribution, RuleId } from './contributions'
import { mutualReceptions, type Dispositors } from './dispositors'

export function rulershipContributions(chart: Chart, config: DominanceConfig, dispositors: Dispositors): Contribution[] {
  const rules = config.rulerships
  const system = config.rulershipSystem
  const result: Contribution[] = []
  const add = (contribution: Omit<Contribution, 'family'>) => {
    if (contribution.points !== 0) result.push({ ...contribution, family: 'rulerships' })
  }
  const ruled: [RuleId, number, number][] = [
    ['ascendantRuler', signOf(chart.houses.asc), rules.ascendantRuler],
    ['midheavenRuler', signOf(chart.houses.mc), rules.midheavenRuler],
    ['sunRuler', chart.points.sun.sign, rules.sunRuler],
    ['moonRuler', chart.points.moon.sign, rules.moonRuler],
  ]
  for (const [rule, sign, points] of ruled) add({ planet: signRuler(sign, system), rule, points, evidence: { sign } })
  for (const disposed of PLANET_IDS) {
    const planet = dispositors.of[disposed]
    if (disposed === 'sun' || disposed === 'moon' || planet === disposed) continue
    add({ planet, rule: 'planetDispositor', points: rules.planetDispositor, evidence: { partner: disposed, sign: chart.points[disposed].sign } })
  }
  if (dispositors.final) add({ planet: dispositors.final, rule: 'finalDispositor', points: rules.finalDispositor, evidence: {} })
  for (const [a, b] of mutualReceptions(dispositors)) {
    add({ planet: a, rule: 'mutualReception', points: rules.mutualReception, evidence: { partner: b } })
    add({ planet: b, rule: 'mutualReception', points: rules.mutualReception, evidence: { partner: a } })
  }
  return result
}
