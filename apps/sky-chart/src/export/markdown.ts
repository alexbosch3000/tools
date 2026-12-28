// Markdown rendering of a chart export: readable by a person and easy to paste into an AI assistant.
import { planetCount } from '../astro/analysis'
import type { PatternId } from '../astro/aspects'
import { ORB_SETS } from '../astro/orbs'
import { ASPECTS, HOUSE_SYSTEM_LABELS, type HouseSystem } from '../astro/zodiac'
import { DOMINANCE_DISCLAIMER, FAMILY_INFO, RULE_LABELS } from '../content/dominance'
import { figureName, LINK_LABELS, unreadText } from '../content/reading'
import { FAMILIES, weightShares, type Decay, type DominanceConfig, type Family } from '../dominance/config'
import { familyBounds } from '../dominance/engine'
import { bodyName, ELEMENT_NAMES, MODALITY_NAMES } from './chartExport'
import type { ChartExport, ExportAspect, ExportDispositors, ExportDominance, ExportPoint, ExportReading } from './exportTypes'

/**
 * Text safe inside a table cell: backslashes are escaped first so that an escape is never itself
 * escaped away (`\|` must not become `\\|`, which would end the cell), then pipes; line breaks become spaces.
 */
export const escapeCell = (text: string) => text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r\n|\r|\n/g, ' ')

const cell = (value: string | number | null | undefined) => (value === null || value === undefined || value === '' ? '-' : escapeCell(String(value)))

function table(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const line = (cells: (string | number | null | undefined)[]) => `| ${cells.map(cell).join(' | ')} |`
  return [line(headers), line(headers.map(() => '---')), ...rows.map(line)].join('\n')
}

const fixed = (value: number | null, digits: number) => (value === null ? null : value.toFixed(digits))
const yesNo = (value: boolean | null) => (value === null ? null : value ? 'oui' : 'non')
const list = (ids: readonly string[]) => (ids.length ? ids.map(bodyName).join(', ') : 'aucun')

const NO_LEADER = 'aucune dominante nette'
const balanceHeader = (group: string) => [group, 'Planètes', 'Avec l’Ascendant et le Milieu du Ciel', 'Astres']
const balanceRows = (groups: ChartExport['balance']['elements'], names: Readonly<Record<string, string>>) =>
  Object.entries(groups).map(([key, { count, members }]) => [names[key], planetCount({ key, members }), count, list(members)])

const NATURES = { harmonious: 'harmonique', tense: 'tendu', neutral: 'neutre' } as const
const PHASES = { applying: 'appliquant', separating: 'séparant' } as const
const aspectName = (id: string) => ASPECTS.find((a) => a.id === id)?.name ?? id
const houseSystem = (id: string) => HOUSE_SYSTEM_LABELS[id as HouseSystem] ?? id

function pointRows(points: ExportPoint[], withDistance: boolean): (string | number | null)[][] {
  return points.map((p) => [
    p.name, p.position.textSeconds, p.house, yesNo(p.retrograde), fixed(p.speed, 4), fixed(p.latitude, 3), fixed(p.declination, 3),
    ...(withDistance ? [fixed(p.distanceAu, 5), fixed(p.altitude, 1), p.dignity, nearCusp(p)] : []),
  ])
}

/** "maison IV, 0°18' avant" for a body close to a cusp. */
const nearCusp = (p: ExportPoint) => (p.nearCusp
  ? `maison ${p.nearCusp.house}, ${arc(p.nearCusp.distance)} ${p.nearCusp.distance < 0 ? 'avant' : 'après'}`
  : null)
const arc = (degrees: number) => {
  const minutes = Math.round(Math.abs(degrees) * 60)
  return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, '0')}'`
}

function aspectRows(aspects: ExportAspect[], first: string, second: string) {
  return table(
    [first, 'Aspect', second, 'Angle', 'Orbe (°)', 'Orbe max (°)', 'Phase', 'Nature'],
    aspects.map((a) => [bodyName(a.a), a.aspectName, bodyName(a.b), a.angle, fixed(a.orb, 2), fixed(a.maxOrb, 1), a.applying ? PHASES[a.applying] : null, NATURES[a.nature]]),
  )
}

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
function dominanceBlocks(d: ExportDominance): string[] {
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

const bullets = (lines: readonly string[], none: string) => (lines.length ? lines.map((line) => `- ${line}`).join('\n') : none)

/** Traits, links between traits and tensions that the application derives with the rules of the reading contract. */
function readingBlocks({ traits, traitLinks, tensions, structuralTensions, secondaryTensions, quincunxes }: ExportReading, timeKnown: boolean): string[] {
  return [
    'Dérivés des tables ci-dessus avec les règles et les seuils du contrat de lecture. Les mots des traits sont symboliques, pas un constat sur la personne.',
    ...(timeKnown ? [] : [`> ${unreadText(['l’Ascendant', 'le Milieu du Ciel', 'le maître du thème', 'les hémisphères', 'la Part de Fortune'])}`]),
    '### Traits de personnalité',
    traits.length
      ? table(['Trait', 'Domaine', 'Ressource', 'Excès possible', 'Appui', 'Force'], traits.map((t) => [t.name, t.areas, t.resource, t.excess, t.supports.join(' ; '), t.strength]))
      : 'Aucun trait net.',
    '### Liens entre traits',
    traitLinks.length
      ? table(['Traits', 'Lien', 'Appui'], traitLinks.map((l) => [l.traits.join(' / '), LINK_LABELS[l.kind], l.text]))
      : 'Aucun lien net entre ces traits.',
    '### Tensions et contrepoids',
    tensions.length
      ? table(['Tension', 'Fait', 'Poids', 'Figures', 'Contrepoids'], tensions.map((t) => [
        t.poles, t.text, t.rolesText, t.figures.map((f) => figureName({ type: f.type as PatternId, points: f.points })).join(' ; '), t.counterweights,
      ]))
      : 'Aucun aspect tendu entre planètes ou avec un angle.',
    '### Tensions de la répartition',
    bullets(structuralTensions.map((t) => t.text), 'Aucune.'),
    '### Tensions avec un point secondaire',
    bullets(secondaryTensions.map((t) => t.text), 'Aucune.'),
    '### Quinconces lus',
    bullets(quincunxes.map((q) => q.text), 'Aucun.'),
  ]
}

export function toMarkdown(data: ChartExport): string {
  const { birth, settings, sky } = data
  const out: string[] = []
  const section = (title: string, ...blocks: string[]) => out.push(`## ${title}`, ...blocks)

  out.push(`# Thème natal : ${birth.name.replace(/\s+/g, ' ').trim() || 'sans nom'}`)
  // The prompt refers to the data by the name of this heading.
  if (data.prompt) {
    section('Consigne', data.prompt)
    section('Données')
  }
  out.push(`> Export généré le ${data.generatedAt} par Carte du ciel (sky-chart), format ${data.format} v${data.version}. Calculs effectués localement dans le navigateur.`)

  section(
    'Naissance',
    table(['Champ', 'Valeur'], [
      ['Date et heure locales', `${birth.localDate} ${birth.timeKnown ? birth.localTime : '(heure inconnue, midi utilisé)'}`],
      ['Fuseau', `${birth.timeZone}, ${birth.utcOffset}`],
      ['Instant UTC', birth.utc],
      ['Lieu', birth.place.label],
      ['Coordonnées (°, nord et est positifs)', `${birth.place.latitude}, ${birth.place.longitude}`],
      ['Temps sidéral local (°)', sky.localSiderealTime],
      ['Obliquité de l’écliptique (°)', sky.obliquity],
      ['Secte', sky.sect === 'diurnal' ? 'thème diurne (Soleil au-dessus de l’horizon)' : 'thème nocturne (Soleil sous l’horizon)'],
    ]),
    ...birth.warnings.map((w) => `> Attention : ${w}`),
  )

  section(
    'Réglages de calcul',
    table(['Réglage', 'Valeur'], [
      ['Système de maisons demandé', houseSystem(settings.houseSystem)],
      ['Système de maisons utilisé', houseSystem(settings.housesUsed)],
      ['Nœud lunaire', settings.nodeType === 'mean' ? 'moyen' : 'vrai'],
      ['Lilith', settings.lilithType === 'true' ? 'vraie (apogée osculateur)' : 'moyenne (apogée moyen)'],
      ['Jeu d’orbes', ORB_SETS[settings.orbSet].label],
      ['Facteur d’orbes', settings.orbFactor],
      ['Aspects pris en compte', settings.aspects.map(aspectName).join(', ')],
    ]),
  )

  section(
    'Angles',
    table(['Angle', 'Position', 'Longitude (°)', 'Maison'], data.angles.map((a) => [a.name, a.position.textSeconds, a.position.longitude, a.house])),
  )

  section(
    'Maisons',
    table(
      ['Maison', 'Cuspide', 'Maître moderne', 'Maître traditionnel', 'Le maître moderne est en'],
      data.houses.map((h) => [h.house, h.cusp.textSeconds, bodyName(h.ruler), bodyName(h.traditionalRuler), `${data.points.find((p) => p.id === h.ruler)?.position.signName ?? h.rulerSign}, maison ${h.rulerHouse}`]),
    ),
  )

  section(
    'Astres et points',
    table(
      ['Astre', 'Position', 'Maison', 'Rétrograde', 'Vitesse (°/jour)', 'Latitude écl. (°)', 'Déclinaison (°)', 'Distance (UA)', 'Hauteur (°)', 'Dignité', 'Proche d’une cuspide'],
      pointRows(data.points, true),
    ),
  )

  section('Aspects (orbes serrés d’abord)', data.aspects.length ? aspectRows(data.aspects, 'Astre A', 'Astre B') : 'Aucun aspect avec les réglages actuels.')

  const figures = [
    ...data.patterns.map((p) => `- ${p.name} : ${list(p.points)}`),
    ...data.stelliums.map((s) => `- Stellium en ${s.where} : ${list(s.members)}`),
  ]
  section('Figures et concentrations', figures.length ? figures.join('\n') : 'Aucune figure majeure ni stellium.')

  const { balance } = data
  section(
    'Équilibres',
    table(balanceHeader('Élément'), balanceRows(balance.elements, ELEMENT_NAMES)),
    `Élément dominant : ${balance.dominantElements.map((k) => ELEMENT_NAMES[k]).join(', ') || NO_LEADER}.`,
    table(balanceHeader('Mode'), balanceRows(balance.modalities, MODALITY_NAMES)),
    `Mode dominant : ${balance.dominantModalities.map((k) => MODALITY_NAMES[k]).join(', ') || NO_LEADER}.`,
    table(['Hémisphère', 'Nombre', 'Planètes'], [
      ['Au-dessus de l’horizon', balance.hemispheres.above.length, list(balance.hemispheres.above)],
      ['Au-dessous de l’horizon', balance.hemispheres.below.length, list(balance.hemispheres.below)],
      ['Est (côté Ascendant)', balance.hemispheres.east.length, list(balance.hemispheres.east)],
      ['Ouest (côté Descendant)', balance.hemispheres.west.length, list(balance.hemispheres.west)],
    ]),
  )

  const phase = data.moonPhase
  section(
    'Lune',
    `${phase.name} : écart Lune - Soleil ${phase.elongation}°, ${phase.waxing ? 'croissante' : 'décroissante'}, éclairée à ${Math.round(phase.illumination * 100)} %.`,
  )

  const ruler = data.ascendantRuler
  const rulerPoint = data.points.find((p) => p.id === ruler.ruler)!
  section(
    'Maître d’Ascendant',
    `Ascendant en ${data.angles[0].position.signName} ; maître moderne ${bodyName(ruler.ruler)}${ruler.traditionalRuler !== ruler.ruler ? ` (traditionnel : ${bodyName(ruler.traditionalRuler)})` : ''}, `
    + `en ${rulerPoint.position.signName}, maison ${ruler.rulerHouse}.`,
  )

  if (data.dominance) section('Dominantes planétaires', ...dominanceBlocks(data.dominance))
  section('Traits et tensions', ...readingBlocks(data.reading, data.birth.timeKnown))

  if (data.moment) {
    section(
      'Moment affiché (transits)',
      `Planètes et points au ${data.moment.local} (${data.moment.utc}), lus avec les maisons du thème natal.`,
      table(
        ['Astre', 'Position', 'Maison natale', 'Rétrograde', 'Vitesse (°/jour)', 'Latitude écl. (°)', 'Déclinaison (°)'],
        pointRows(data.moment.points, false),
      ),
      data.moment.aspectsToNatal.length
        ? `Aspects des planètes en transit aux points natals (orbes réduits à 30 %) :\n\n${aspectRows(data.moment.aspectsToNatal, 'Transit', 'Natal')}`
        : 'Aucun aspect de transit aux points natals.',
    )
  }

  if (data.events) {
    section(
      'Événements',
      data.events.length ? data.events.map((e) => `- ${e.local} : ${e.description}`).join('\n') : 'Aucun événement sur la période.',
    )
  }

  section('Notes de lecture', data.notes.map((n) => `- ${n}`).join('\n'))
  return `${out.join('\n\n')}\n`
}
