// Checks that every contribution of the reference charts reads as a complete French sentence.
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS } from '../astro/chart'
import { PRESETS } from '../dominance/config'
import { dispositorsOf } from '../dominance/dispositors'
import { computeDominance } from '../dominance/engine'
import { contributionLine, describeContribution, describeDispositors, RULE_LABELS, WARNING_TEXTS } from './dominance'

/** Sydney, 21 March 1905: a chart of the Swiss Ephemeris fixtures. */
const chart = computeChart(Date.parse('1905-03-21T23:10:00Z'), { lat: -33.8688, lon: 151.2093 }, DEFAULT_SETTINGS)

describe('describeContribution', () => {
  const contributions = PRESETS.flatMap((preset) => computeDominance(chart, preset).planets.flatMap((p) => p.contributions))

  it('explains every contribution without a placeholder', () => {
    for (const c of contributions) {
      const text = describeContribution(c)
      expect(text.length).toBeGreaterThan(3)
      expect(text).not.toMatch(/undefined|NaN|null/)
    }
  })

  it('writes the angle side and the aspect orb', () => {
    const venus = computeDominance(chart, PRESETS[0]).planets.find((p) => p.id === 'venus')!
    expect(contributionLine(venus.contributions[0])).toBe('Proche d’un angle : à 0°51\' après l’Ascendant (94 % des points) (+9,43)')
    const sextile = venus.contributions.find((c) => c.evidence.partner === 'neptune')!
    expect(contributionLine(sextile)).toBe('Sextile : à Neptune, orbe 5°13\' (+0,48)')
  })

  it('puts the article before the luminaries and the angles', () => {
    const lines = computeDominance(chart, PRESETS[0]).planets.flatMap((p) => p.contributions).map(contributionLine)
    expect(lines).toContain('Trigone : au Soleil, orbe 6°23\' (+0,36)')
    expect(lines).toContain('Opposition : à la Lune, orbe 0°38\' (+0,94)')
    expect(lines.join(' ')).not.toMatch(/à (Soleil|Lune)|de (Soleil|Lune)/)
  })

  it('labels every rule and warning', () => {
    for (const label of Object.values(RULE_LABELS)) expect(label).not.toBe('')
    expect(WARNING_TEXTS.nearCusp({ code: 'nearCusp', planets: ['mars'] })).toContain('Mars')
    expect(WARNING_TEXTS.mixedDoctrines({ code: 'mixedDoctrines' })).toContain('mélange deux doctrines')
  })
})

describe('describeDispositors', () => {
  it('tells the loops, the mutual reception, the absence of a final dispositor and the chains of the Sydney chart', () => {
    expect(describeDispositors(dispositorsOf(chart, 'modern'))).toEqual([
      'Boucle : Mercure → Mars → Pluton → Mercure.',
      'Vénus est dans son propre signe : les chaînes qui l’atteignent s’y arrêtent.',
      'Réception mutuelle : Saturne et Uranus sont chacune dans le signe de l’autre.',
      'Pas de dispositeur final : les chaînes aboutissent à 3 boucles.',
      'Chaîne : Soleil → Mars.',
      'Chaîne : Jupiter → Vénus.',
      'Chaîne : Neptune → Lune → Vénus.',
    ])
  })

  it('names the final dispositor when every chain ends at one planet in its own sign', () => {
    const paris = computeChart(Date.parse('2000-01-01T12:00:00Z'), { lat: 48.8566, lon: 2.3522 }, DEFAULT_SETTINGS)
    expect(describeDispositors(dispositorsOf(paris, 'modern'))).toContain('Dispositeur final : Uranus.')
  })
})
