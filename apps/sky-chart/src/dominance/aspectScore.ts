// Aspect family: aspects found again from the positions with the profile's own orbs, and membership of aspect figures.
import { separation } from '../astro/angles'
import { findScoredPatterns, type Aspect } from '../astro/aspects'
import type { Chart } from '../astro/chart'
import { ASPECTS, PLANET_IDS, type PlanetId } from '../astro/zodiac'
import type { DominanceConfig } from './config'
import { decay, type Contribution } from './contributions'

const isPlanet = (id: string): id is PlanetId => (PLANET_IDS as readonly string[]).includes(id)

/**
 * Aspects between the planets (and the Ascendant and Midheaven when the profile asks), independent of the
 * display settings: for each pair, the aspect type of the profile closest to exactness within its orb.
 */
export function profileAspects(chart: Chart, config: DominanceConfig): Aspect[] {
  const points: { id: string; lon: number }[] = PLANET_IDS.map((id) => ({ id, lon: chart.points[id].lon }))
  if (config.aspects.includeAngles) points.push({ id: 'asc', lon: chart.houses.asc }, { id: 'mc', lon: chart.houses.mc })
  const types = ASPECTS.filter((info) => (config.aspects.types[info.id]?.orb ?? 0) > 0)
  const result: Aspect[] = []
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const [a, b] = [points[i], points[j]]
      if (!isPlanet(a.id) && !isPlanet(b.id)) continue
      const distance = separation(a.lon, b.lon)
      let best: Aspect | null = null
      for (const info of types) {
        const maxOrb = config.aspects.types[info.id]!.orb
        const orb = Math.abs(distance - info.angle)
        if (orb <= maxOrb && (!best || orb < best.orb)) best = { a: a.id, b: b.id, type: info.id, orb, maxOrb, applying: null }
      }
      if (best) result.push(best)
    }
  }
  return result
}

export function aspectContributions(chart: Chart, config: DominanceConfig): Contribution[] {
  const rules = config.aspects
  const aspects = profileAspects(chart, config)
  const result: Contribution[] = []
  for (const aspect of aspects) {
    const factor = decay(aspect.orb, aspect.maxOrb, rules.decay)
    const points = rules.types[aspect.type]!.weight * factor
    if (points <= 0) continue
    for (const [planet, partner] of [[aspect.a, aspect.b], [aspect.b, aspect.a]]) {
      if (isPlanet(planet)) {
        result.push({ planet, family: 'aspects', rule: 'aspect', points, evidence: { partner, aspect: aspect.type, orb: aspect.orb, factor } })
      }
    }
  }
  const planetAspects = aspects.filter((a) => isPlanet(a.a) && isPlanet(a.b))
  for (const pattern of findScoredPatterns(PLANET_IDS, planetAspects)) {
    const hasApex = pattern.type === 'tSquare' || pattern.type === 'yod'
    pattern.points.forEach((planet, index) => {
      const apex = hasApex && index === 0
      const points = apex ? rules.patternApex : rules.patternMember
      if (points !== 0) {
        result.push({ planet: planet as PlanetId, family: 'aspects', rule: apex ? 'patternApex' : 'patternMember', points, evidence: { pattern: pattern.type } })
      }
    })
  }
  return result
}
