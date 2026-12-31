// Dominance section of the Markdown export: ranking, scale of the profile, comparison of the shipped profiles and dispositors.
import { ASPECTS } from '../astro/zodiac'
import { DOMINANCE_DISCLAIMER, FAMILY_INFO, RULE_LABELS } from '../content/dominance'
import { FAMILIES, weightShares, type Decay, type DominanceConfig, type Family } from '../dominance/config'
import { familyBounds } from '../dominance/engine'
import type { ExportDispositors, ExportDominance } from './exportTypes'
import { fixed, table } from './markdownTable'

const DECAY_NAMES: Readonly<Record<Decay, string>> = { linear: 'linéaire', step: 'aucune' }

const rulershipName = (system: ExportDispositors['system']) => (system === 'modern' ? 'modernes' : 'traditionnelles')

/** "Conjonction 10°, Trigone 8°": the aspects a profile counts. */
const aspectOrbs = (config: DominanceConfig) => ASPECTS.flatMap(({ id, name }) => {
  const orb = config.aspects.types[id]?.orb ?? 0
  return orb > 0 ? [`${name} ${orb}°`] : []
}).join(', ') || 'aucun aspect compté'

/** Scale of a profile: what turns the points of the contributions into the parts of the ranking table. */
function scaleBlocks(config: DominanceConfig): string[] {
  const shares = weightShares(config)
  const orbs: Partial<Record<Family, [string, string]>> = {
    angularity: [`${config.angularity.maxOrb}° autour de chaque angle`, DECAY_NAMES[config.angularity.decay]],
    aspects: [aspectOrbs(config), DECAY_NAMES[config.aspects.decay]],
  }
  return [
    '### Barème du profil',
    table(
      ['Critère', 'Poids (%)', 'Plancher (points)', 'Plafond (points)', 'Orbes maximaux (angles, aspects)', 'Décroissance avec l’orbe'],
      FAMILIES.map((f) => {
        const { floor, cap } = familyBounds(config, f)
        return [FAMILY_INFO[f].name, Number(shares[f].toFixed(2)), floor, cap, ...(orbs[f] ?? [null, null])]
      }),
    ),
    'Part d’un critère = poids × (somme des points - plancher) / (plafond - plancher), ramenée entre 0 et le poids. '
    + 'Décroissance linéaire : les points diminuent jusqu’à zéro à l’orbe maximal.',
    'Les orbes de ce barème appartiennent au profil et ne dépendent pas des réglages d’affichage : les aspects comptés ici peuvent donc différer de ceux de la section « Aspects ».',
  ]
}

const signed = (points: number) => (points > 0 ? `+${points}` : String(points))

/** "Domicile +10, Exaltation +8": the dignities a profile gives points for. */
const dignityPoints = ({ dignities }: DominanceConfig) => (Object.keys(RULE_LABELS) as (keyof typeof RULE_LABELS)[]).flatMap((rule) => {
  const points = rule in dignities ? dignities[rule as keyof typeof dignities] : 0
  return points === 0 ? [] : [`${RULE_LABELS[rule]} ${signed(points)}`]
}).join(', ')

const figurePoints = ({ aspects }: DominanceConfig) => (aspects.patternMember === 0 && aspects.patternApex === 0
  ? 'non comptées'
  : `membre ${signed(aspects.patternMember)}, sommet ${signed(aspects.patternApex)}`)

/** Scores of the planets under every shipped profile, side by side, and the conventions that separate the profiles. */
function comparisonBlocks({ planets, profiles }: ExportDominance): string[] {
  const row = (name: string, value: (config: DominanceConfig) => string) => [name, ...profiles.map((p) => value(p.config))]
  return [
    '### Scores selon chaque profil',
    `Chaque case donne le rang, le score sur 100, puis les parts dans cet ordre : ${FAMILIES.map((f) => FAMILY_INFO[f].name.toLowerCase()).join(' + ')}.`,
    table(
      ['Planète', ...profiles.map((p) => p.label)],
      planets.map(({ id, name }) => [name, ...profiles.map((profile) => {
        const p = profile.planets.find((x) => x.id === id)!
        return `${p.rank}. ${fixed(p.total, 2)} (${FAMILIES.map((f) => fixed(p.families[f].weighted, 1)).join(' + ')})`
      })]),
    ),
    '### Conventions de chaque profil',
    table(['Convention', ...profiles.map((p) => p.label)], [
      row('Système de maîtrises', (c) => rulershipName(c.rulershipSystem)),
      ...FAMILIES.map((f) => row(`${FAMILY_INFO[f].name} : poids et barème`, (c) => {
        const { floor, cap } = familyBounds(c, f)
        return `${Number(weightShares(c)[f].toFixed(2))} %, de ${floor} à ${cap} points`
      })),
      row('Orbe des angles', (c) => `${c.angularity.maxOrb}°`),
      row('Orbes des aspects', aspectOrbs),
      row('Figures d’aspects', figurePoints),
      row('Dignités comptées', dignityPoints),
    ]),
  ]
}

/** Dispositors of the active profile, then those of the other rulership system. */
function dispositorBlocks(d: ExportDominance): string[] {
  const other = d.profiles.map((p) => p.dispositors).find((x) => x.system !== d.dispositors.system)
  return [d.dispositors, ...(other ? [other] : [])].flatMap(({ system, text }) => [
    `### Dispositeurs (maîtrises ${rulershipName(system)})`,
    text.map((line) => `- ${line}`).join('\n'),
  ])
}

/** Ranking table and scale of the active profile, comparison of the profiles, contributions of each planet and dispositors. */
export function dominanceBlocks(d: ExportDominance): string[] {
  const shares = weightShares(d.config)
  const weights = FAMILIES.map((f) => `${FAMILY_INFO[f].name.toLowerCase()} ${Math.round(shares[f])} %`).join(', ')
  return [
    `Profil « ${d.methodology.label} » v${d.methodology.version}, empreinte ${d.methodology.fingerprint} ; poids : ${weights} ; `
    + `maîtrises ${rulershipName(d.config.rulershipSystem)}. ${DOMINANCE_DISCLAIMER}`,
    ...d.warnings.map((w) => `> Attention : ${w}`),
    table(
      ['Rang', 'Planète', 'Score (sur 100)', ...FAMILIES.map((f) => `${FAMILY_INFO[f].name} (part)`), ...d.presets.map((p) => `Rang, ${p.label}`)],
      d.planets.map((p) => [
        p.rank, p.name, fixed(p.total, 2), ...FAMILIES.map((f) => fixed(p.families[f].weighted, 2)), ...d.presets.map((preset) => p.presetRanks[preset.id]),
      ]),
    ),
    ...scaleBlocks(d.config),
    ...comparisonBlocks(d),
    ...d.planets.map((p) => [
      `### ${p.rank}. ${p.name} (${fixed(p.total, 2)})`,
      p.contributions.length
        ? p.contributions.map((c) => `- ${FAMILY_INFO[c.family].name} : ${c.text}`).join('\n')
        : '- Aucune contribution avec ce profil.',
    ].join('\n\n')),
    ...dispositorBlocks(d),
  ]
}
