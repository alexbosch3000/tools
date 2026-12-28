// French texts of the dominance engine: families, rules, warnings, and one sentence per contribution.
import { ASPECTS, PLANET_IDS, SIGNS, type PlanetId } from '../astro/zodiac'
import type { PatternId } from '../astro/aspects'
import type { AngleName } from '../astro/houses'
import type { Family } from '../dominance/config'
import type { Contribution, RuleId } from '../dominance/contributions'
import type { Dispositors } from '../dominance/dispositors'
import type { DominanceWarning, WarningCode } from '../dominance/engine'
import { bodyLabel, formatArc, formatNumber, roman } from '../format'
import { PATTERN_MEANINGS } from './meanings'

/**
 * Family colours: the first four slots of a categorical palette validated for colour-blind separation
 * and 3:1 contrast on the panel surface (#111b2e). Always shown with the family name.
 */
export const FAMILY_INFO: Readonly<Record<Family, { name: string; color: string; text: string }>> = {
  angularity: { name: 'Angularité', color: '#338ced', text: 'Proximité des angles (AS, MC, DS, FC) et type de maison.' },
  aspects: { name: 'Aspects', color: '#e76624', text: 'Aspects aux autres planètes, plus forts près de l’exactitude ; figures.' },
  rulerships: { name: 'Maîtrises', color: '#00a888', text: 'Maître de l’Ascendant, du MC, des luminaires ; planètes disposées.' },
  dignities: { name: 'Dignités', color: '#d28e05', text: 'Dignités essentielles du signe et du degré ; mouvement et rapport au Soleil.' },
}

export const ANGLE_LABELS: Readonly<Record<AngleName, string>> = {
  asc: 'Ascendant', mc: 'Milieu du Ciel', dsc: 'Descendant', ic: 'Fond du Ciel',
}

const ANGLE_WITH_ARTICLE: Readonly<Record<AngleName, string>> = {
  asc: 'l’Ascendant', mc: 'le Milieu du Ciel', dsc: 'le Descendant', ic: 'le Fond du Ciel',
}

/** French needs the article before the luminaries and the angles: "au Soleil", "à la Lune", but "à Mars". */
const ARTICLED: Readonly<Record<string, { to: string; of: string; subject: string }>> = {
  sun: { to: 'au Soleil', of: 'du Soleil', subject: 'Le Soleil' },
  moon: { to: 'à la Lune', of: 'de la Lune', subject: 'La Lune' },
  asc: { to: 'à l’Ascendant', of: 'de l’Ascendant', subject: 'L’Ascendant' },
  mc: { to: 'au Milieu du Ciel', of: 'du Milieu du Ciel', subject: 'Le Milieu du Ciel' },
}
const toBody = (id: string) => ARTICLED[id]?.to ?? `à ${bodyLabel(id)}`
const ofBody = (id: string) => ARTICLED[id]?.of ?? `de ${bodyLabel(id)}`
const subject = (id: string) => ARTICLED[id]?.subject ?? bodyLabel(id)

const RULED_POINT: Partial<Record<RuleId, string>> = {
  ascendantRuler: 'Ascendant', midheavenRuler: 'Milieu du Ciel', sunRuler: 'Soleil', moonRuler: 'Lune',
}

export const RULE_LABELS: Readonly<Record<RuleId, string>> = {
  angleProximity: 'Proche d’un angle',
  houseAngular: 'Maison angulaire',
  houseSuccedent: 'Maison succédente',
  houseCadent: 'Maison cadente',
  aspect: 'Aspect',
  patternMember: 'Membre d’une figure',
  patternApex: 'Sommet d’une figure',
  ascendantRuler: 'Maître de l’Ascendant',
  midheavenRuler: 'Maître du Milieu du Ciel',
  sunRuler: 'Maître du Soleil',
  moonRuler: 'Maître de la Lune',
  planetDispositor: 'Dispositeur',
  finalDispositor: 'Dispositeur final',
  mutualReception: 'Réception mutuelle',
  domicile: 'Domicile',
  exaltation: 'Exaltation',
  triplicity: 'Maître de triplicité',
  triplicityParticipating: 'Maître participant de triplicité',
  term: 'Terme',
  face: 'Décan',
  detriment: 'Exil',
  fall: 'Chute',
  peregrine: 'Pérégrin',
  retrograde: 'Rétrograde',
  stationary: 'Stationnaire',
  fast: 'Rapide',
  slow: 'Lente',
  combust: 'Combuste',
  underBeams: 'Sous les rayons',
  cazimi: 'Cazimi',
}

export const RULERSHIP_SYSTEM_LABELS = { traditional: 'Traditionnelles (Mars, Saturne, Jupiter)', modern: 'Modernes (Pluton, Uranus, Neptune)' } as const

const sign = (index: number | undefined) => (index === undefined ? '' : SIGNS[index].name)
const signed = (points: number) => formatNumber(points, 2, true)

/** What the rule saw, in words: the explanation of a line of the detail. */
export function describeContribution(c: Contribution): string {
  const e = c.evidence
  switch (c.rule) {
    case 'angleProximity':
      return `à ${formatArc(e.offset ?? 0)} ${(e.offset ?? 0) < 0 ? 'avant' : 'après'} ${ANGLE_WITH_ARTICLE[e.angle!]} (${formatNumber((e.factor ?? 0) * 100, 0)} % des points)`
    case 'houseAngular':
    case 'houseSuccedent':
    case 'houseCadent':
      return `en maison ${roman(e.house ?? 0)}`
    case 'aspect':
      return `${toBody(e.partner!)}, orbe ${formatArc(e.orb ?? 0)}`
    case 'patternMember':
    case 'patternApex':
      return PATTERN_MEANINGS[e.pattern as PatternId].name
    case 'ascendantRuler':
    case 'midheavenRuler':
    case 'sunRuler':
    case 'moonRuler':
      return `${RULED_POINT[c.rule]} en ${sign(e.sign)}`
    case 'planetDispositor':
      return `${subject(e.partner!)} est dans son signe (${sign(e.sign)})`
    case 'finalDispositor':
      return 'toutes les chaînes de maîtrise aboutissent à elle'
    case 'mutualReception':
      return `dans le signe ${ofBody(e.partner!)}, qui est dans le sien`
    case 'retrograde':
    case 'stationary':
    case 'fast':
    case 'slow':
      return `${formatNumber(e.speed ?? 0, 3, true)}°/jour, mouvement moyen ${formatNumber(e.meanSpeed ?? 0, 3)}°/jour`
    case 'combust':
    case 'underBeams':
    case 'cazimi':
      return `à ${formatArc(e.distance ?? 0)} du Soleil`
    default:
      return `en ${sign(e.sign)}`
  }
}

/** Name of the rule, or of the aspect for an aspect: "Trigone" says more than "Aspect" on every line. */
export const contributionLabel = (c: Contribution) =>
  (c.rule === 'aspect' && c.evidence.aspect ? ASPECTS.find((a) => a.id === c.evidence.aspect)!.name : RULE_LABELS[c.rule])

/** One line for an export or a list: rule, explanation and points. */
export const contributionLine = (c: Contribution) => `${contributionLabel(c)} : ${describeContribution(c)} (${signed(c.points)})`

const list = (planets: readonly PlanetId[] = []) => planets.map(bodyLabel).join(', ')

export const WARNING_TEXTS: Readonly<Record<WarningCode, (w: DominanceWarning) => string>> = {
  timeUnknown: () => 'Heure de naissance inconnue : l’angularité et les maîtres de l’Ascendant et du MC ne sont pas significatifs.',
  polarHouses: () => 'Système de maisons remplacé par Porphyre à cette latitude : les bonus de maison en dépendent.',
  nearCusp: (w) => `À moins de 1° d’une cuspide : ${list(w.planets)}. Le bonus de maison change de l’autre côté de la cuspide.`,
  noWeight: () => 'Toutes les pondérations sont à zéro : aucun score.',
  mixedDoctrines: () => 'Maîtrises modernes avec des dignités de la tradition (triplicités, termes, décans, pérégrin) : ces dignités ne connaissent ni Uranus, ni Neptune, ni Pluton. '
    + 'Le classement mélange deux doctrines.',
}

export const DOMINANCE_DISCLAIMER = 'Les pondérations sont des hypothèses de travail à comparer, pas des méthodes astrologiques officielles ni une mesure scientifique. '
  + 'Le classement dit quelles planètes ressortent selon ces règles ; l’astrologie reste une tradition symbolique.'

/** The dispositor graph in sentences: its loops, its final dispositor and every chain leading to a loop. */
export function describeDispositors(d: Dispositors): string[] {
  const lines = d.cycles.map((cycle) => {
    if (cycle.length === 1) return `${subject(cycle[0])} est dans son propre signe : les chaînes qui l’atteignent s’y arrêtent.`
    if (cycle.length === 2) return `Réception mutuelle : ${bodyLabel(cycle[0])} et ${bodyLabel(cycle[1])} sont chacune dans le signe de l’autre.`
    return `Boucle : ${[...cycle, cycle[0]].map(bodyLabel).join(' → ')}.`
  })
  lines.push(d.final
    ? `Dispositeur final : ${bodyLabel(d.final)}.`
    : `Pas de dispositeur final : les chaînes aboutissent à ${d.cycles.length === 1 ? 'une boucle de plusieurs planètes' : `${d.cycles.length} boucles`}.`)
  const disposers = new Set(PLANET_IDS.filter((id) => d.of[id] !== id).map((id) => d.of[id]))
  for (const leaf of PLANET_IDS.filter((id) => d.depth[id] > 0 && !disposers.has(id))) {
    const chain: PlanetId[] = [leaf]
    while (d.depth[chain[chain.length - 1]] > 0) chain.push(d.of[chain[chain.length - 1]])
    lines.push(`Chaîne : ${chain.map(bodyLabel).join(' → ')}.`)
  }
  return lines
}
