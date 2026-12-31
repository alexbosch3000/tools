// Markdown rendering of a chart export: readable by a person and easy to paste into an AI assistant.
import { planetCount } from '../astro/analysis'
import type { PatternId } from '../astro/aspects'
import { ORB_SETS } from '../astro/orbs'
import { ASPECTS, HOUSE_SYSTEM_LABELS, type HouseSystem } from '../astro/zodiac'
import { DATA_LEVELS, LEVELS_QUESTION, type DataLevel } from '../content/levels'
import { figureName, LINK_LABELS, PERSONALITY_DISCLAIMER, unreadText } from '../content/reading'
import { formatNumber } from '../format'
import { bodyName, ELEMENT_NAMES, MODALITY_NAMES } from './chartExport'
import type { ChartExport, ExportAspect, ExportPoint, ExportReading, ExportReadingAspect } from './exportTypes'
import { dominanceBlocks } from './markdownDominance'
import { fixed, levelTable, table, type Cell, type Column } from './markdownTable'

const yesNo = (value: boolean | null) => (value === null ? null : value ? 'oui' : 'non')
const levelName = (level: DataLevel) => `${level} (${DATA_LEVELS[level].name.toLowerCase()})`
/** Level of a section whose data all have the same one. */
const levelLine = (level: DataLevel) => `Niveau : ${levelName(level)}.`
const list = (ids: readonly string[]) => (ids.length ? ids.map(bodyName).join(', ') : 'aucun')

const NO_LEADER = 'aucune dominante nette'
/** Count of an element or a mode, or nothing when the export stops below their level. */
function balanceBlocks(title: string, groups: ChartExport['balance']['elements'], leaders: string[] | undefined, names: Readonly<Record<string, string>>): string[] {
  if (!groups || !leaders) return []
  return [
    levelTable([
      [title, null, ([key]) => names[key]],
      ['Planètes', 3, ([key, { members }]) => planetCount({ key, members })],
      ['Avec l’Ascendant et le Milieu du Ciel', 3, ([, { count }]) => count],
      ['Astres', 3, ([, { members }]) => list(members)],
    ], Object.entries(groups), 3),
    `${title} dominant : ${leaders.map((key) => names[key]).join(', ') || NO_LEADER}.`,
  ]
}

const NATURES = { harmonious: 'harmonique', tense: 'tendu', neutral: 'neutre' } as const
const PHASES = { applying: 'appliquant', separating: 'séparant' } as const
const aspectName = (id: string) => ASPECTS.find((a) => a.id === id)?.name ?? id
const houseSystem = (id: string) => HOUSE_SYSTEM_LABELS[id as HouseSystem] ?? id

/** Columns of the bodies; `full` adds those that only the natal chart has. */
const pointColumns = (full: boolean): Column<ExportPoint>[] => [
  ['Astre', null, (p) => p.name],
  ['Position', 2, (p) => p.position.textSeconds],
  ['Longitude (°)', 1, (p) => p.position.longitude],
  [full ? 'Maison' : 'Maison natale', 2, (p) => p.house],
  ['Rétrograde', 1, (p) => yesNo(p.retrograde)],
  ['Vitesse (°/jour)', 1, (p) => fixed(p.speed, 4)],
  ['Latitude écl. (°)', 1, (p) => fixed(p.latitude, 3)],
  ['Déclinaison (°)', 1, (p) => fixed(p.declination, 3)],
  ...(full ? [
    ['Distance (UA)', 1, (p) => fixed(p.distanceAu, 5)],
    ['Hauteur (°)', 1, (p) => fixed(p.altitude, 1)],
    ['Dignité', 3, (p) => p.dignity],
    ['Proche d’une cuspide', 2, nearCusp],
  ] satisfies Column<ExportPoint>[] : []),
]

/** "maison IV, 0°18' avant" for a body close to a cusp. */
const nearCusp = (p: ExportPoint) => (p.nearCusp
  ? `maison ${p.nearCusp.house}, ${arc(p.nearCusp.distance)} ${p.nearCusp.distance < 0 ? 'avant' : 'après'}`
  : null)
const arc = (degrees: number) => {
  const minutes = Math.round(Math.abs(degrees) * 60)
  return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, '0')}'`
}

const aspectTable = (aspects: ExportAspect[], first: string, second: string, max: DataLevel) => levelTable([
  [first, null, (a) => bodyName(a.a)],
  ['Aspect', 2, (a) => a.aspectName],
  [second, null, (a) => bodyName(a.b)],
  ['Angle', 2, (a) => a.angle],
  ['Orbe (°)', 2, (a) => fixed(a.orb, 2)],
  ['Orbe max (°)', 2, (a) => fixed(a.maxOrb, 1)],
  ['Phase', 2, (a) => (a.applying ? PHASES[a.applying] : null)],
  ['Nature', 3, (a) => a.nature && NATURES[a.nature]],
], aspects, max)

const bullets = (lines: readonly string[], none: string) => (lines.length ? lines.map((line) => `- ${line}`).join('\n') : none)

/** "Saturne quinconce Pluton, 1,06° (fort)"; the strength belongs to level 3. */
const readingAspect = (a: ExportReadingAspect) =>
  a.text ?? `${bodyName(a.a)} ${a.aspectName.toLowerCase()} ${bodyName(a.b)}, ${formatNumber(a.orb, 2)}°${a.outOfSign ? ' (hors signe)' : ''}`

const notRead = (timeKnown: boolean) =>
  (timeKnown ? [] : [`> ${unreadText(['l’Ascendant', 'le Milieu du Ciel', 'le maître du thème', 'les hémisphères', 'la Part de Fortune'])}`])

/** Tense aspects by weight, with what balances them, and the quincunxes, which the list of aspects can leave out. */
function tensionBlocks({ tensions, secondaryTensions, quincunxes }: ExportReading, timeKnown: boolean): string[] {
  const weighed = tensions && secondaryTensions ? [
    `Tensions : niveau ${levelName(3)}. Elles sont classées avec les règles et les seuils du contrat de lecture, la plus lourde d’abord.`,
    ...notRead(timeKnown),
    '### Tensions et contrepoids',
    tensions.length
      ? table(['Fait', 'Poids', 'Figures', 'Contrepoids'], tensions.map((t) => [
        readingAspect(t), t.rolesText, t.figures.map((f) => figureName({ type: f.type as PatternId, points: f.points })).join(' ; '), t.counterweights,
      ]))
      : 'Aucun aspect tendu entre planètes ou avec un angle.',
    '### Tensions avec un point secondaire',
    bullets(secondaryTensions.map(readingAspect), 'Aucune.'),
  ] : []
  return [...weighed, '### Quinconces lus', tensions ? `Niveau : ${levelName(2)} ; la force est de niveau ${levelName(3)}.` : levelLine(2), bullets(quincunxes.map(readingAspect), 'Aucun.')]
}

/** The words that the application puts on the chart: the only section of level 4. */
function interpretationBlocks({ traits, traitLinks, tensions, structuralTensions }: ExportReading, timeKnown: boolean): string[] {
  if (!traits || !traitLinks || !tensions || !structuralTensions) return []
  return [
    `${levelLine(4)} ${PERSONALITY_DISCLAIMER}`,
    ...notRead(timeKnown),
    '### Traits de personnalité',
    traits.length
      ? table(['Trait', 'Domaine', 'Ressource', 'Excès possible', 'Appui', 'Force'], traits.map((t) => [t.name, t.areas, t.resource, t.excess, t.supports.join(' ; '), t.strength]))
      : 'Aucun trait net.',
    '### Liens entre traits',
    traitLinks.length
      ? table(['Traits', 'Lien', 'Appui'], traitLinks.map((l) => [l.traits.join(' / '), LINK_LABELS[l.kind], l.text]))
      : 'Aucun lien net entre ces traits.',
    '### Mots des tensions',
    tensions.length ? table(['Fait', 'Mots'], tensions.map((t) => [readingAspect(t), t.poles])) : 'Aucune tension à nommer.',
    '### Tensions de la répartition',
    bullets(structuralTensions.map((t) => t.text), 'Aucune.'),
  ]
}

/** The scale, then how the export says the level of each value. */
const levelBlocks = ({ max }: ChartExport['levels']) => [
  `Chaque donnée a un niveau. Une question les sépare : ${LEVELS_QUESTION.charAt(0).toLowerCase()}${LEVELS_QUESTION.slice(1)}`,
  table(['Niveau', 'Nom', 'Définition', 'Exemples', 'Dans cet export'], DATA_LEVELS.map(({ level, name, definition, examples }) => [level, name, definition, examples, level <= max ? 'oui' : 'non'])),
  'Le niveau est entre crochets dans le titre d’une colonne, dans la colonne « Niveau » d’un tableau, ou en tête de sa section.',
]

export function toMarkdown(data: ChartExport): string {
  const { birth, settings, sky, levels: { max } } = data
  const out: string[] = []
  const section = (title: string, ...blocks: string[]) => out.push(`## ${title}`, ...blocks)

  out.push(`# Thème natal : ${birth.name.replace(/\s+/g, ' ').trim() || 'sans nom'}`)
  // The prompt refers to the data by the name of this heading.
  if (data.prompt) {
    section('Consigne', data.prompt)
    section('Données')
  }
  out.push(`> Export généré le ${data.generatedAt} par Carte du ciel (sky-chart), format ${data.format} v${data.version}. Calculs effectués localement dans le navigateur.`)

  section('Niveaux des données', ...levelBlocks(data.levels))

  const birthRow = (level: DataLevel) => ([field, value]: Cell[]) => [field, value, level]
  section(
    'Naissance',
    table(['Champ', 'Valeur', 'Niveau'], [
      ...[
        ['Date et heure locales', `${birth.localDate} ${birth.timeKnown ? birth.localTime : '(heure inconnue, midi utilisé)'}`],
        ['Fuseau', `${birth.timeZone}, ${birth.utcOffset}`],
        ['Instant UTC', birth.utc],
        ['Lieu', birth.place.label],
        ['Coordonnées (°, nord et est positifs)', `${birth.place.latitude}, ${birth.place.longitude}`],
      ].map(birthRow(0)),
      ...[
        ['Temps sidéral local (°)', sky.localSiderealTime],
        ['Obliquité de l’écliptique (°)', sky.obliquity],
        ['Secte', sky.sect === 'diurnal' ? 'thème diurne (Soleil au-dessus de l’horizon)' : 'thème nocturne (Soleil sous l’horizon)'],
      ].map(birthRow(1)),
    ]),
    ...birth.warnings.map((w) => `> Attention : ${w}`),
  )

  section(
    'Réglages de calcul',
    `${levelLine(2)} Ce sont les conventions choisies pour ce thème.`,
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
    levelTable([
      ['Angle', null, (a) => a.name], ['Position', 2, (a) => a.position.textSeconds], ['Longitude (°)', 1, (a) => a.position.longitude], ['Maison', 2, (a) => a.house],
    ], data.angles, max),
  )

  section(
    'Maisons',
    levelTable([
      ['Maison', null, (h) => h.house],
      ['Cuspide', 2, (h) => h.cusp.textSeconds],
      ['Maître moderne', 3, (h) => h.ruler && bodyName(h.ruler)],
      ['Maître traditionnel', 3, (h) => h.traditionalRuler && bodyName(h.traditionalRuler)],
      ['Le maître moderne est en', 3, (h) => `${data.points.find((p) => p.id === h.ruler)?.position.signName ?? h.rulerSign}, maison ${h.rulerHouse}`],
    ], data.houses, max),
  )

  section(
    'Astres et points',
    levelTable(pointColumns(true), data.points, max),
    'La Part de Fortune est une formule de la tradition : toutes ses valeurs sont de niveau 2.',
  )

  section('Aspects (orbes serrés d’abord)', data.aspects.length ? aspectTable(data.aspects, 'Astre A', 'Astre B', max) : 'Aucun aspect avec les réglages actuels.')

  const figures = [
    ...data.patterns.map((p) => `- ${p.name} : ${list(p.points)}`),
    ...data.stelliums.map((s) => `- Stellium en ${s.where} : ${list(s.members)}`),
  ]
  section('Figures et concentrations', levelLine(2), figures.length ? figures.join('\n') : 'Aucune figure majeure ni stellium.')

  const { balance } = data
  section(
    'Équilibres',
    ...balanceBlocks('Élément', balance.elements, balance.dominantElements, ELEMENT_NAMES),
    ...balanceBlocks('Mode', balance.modalities, balance.dominantModalities, MODALITY_NAMES),
    levelTable([['Hémisphère', null, ([name]) => name], ['Nombre', 2, ([, ids]) => ids.length], ['Planètes', 2, ([, ids]) => list(ids)]], [
      ['Au-dessus de l’horizon', balance.hemispheres.above],
      ['Au-dessous de l’horizon', balance.hemispheres.below],
      ['Est (côté Ascendant)', balance.hemispheres.east],
      ['Ouest (côté Descendant)', balance.hemispheres.west],
    ] as [string, string[]][], max),
  )

  const phase = data.moonPhase
  section(
    'Lune',
    `Niveau : ${levelName(1)} ; le nom de la phase est de niveau ${levelName(2)}.`,
    `${phase.name} : écart Lune - Soleil ${phase.elongation}°, ${phase.waxing ? 'croissante' : 'décroissante'}, éclairée à ${Math.round(phase.illumination * 100)} %.`,
  )

  const ruler = data.ascendantRuler
  if (ruler) {
    const rulerPoint = data.points.find((p) => p.id === ruler.ruler)!
    section(
      'Maître d’Ascendant',
      levelLine(3),
      `Ascendant en ${data.angles[0].position.signName} ; maître moderne ${bodyName(ruler.ruler)}${ruler.traditionalRuler !== ruler.ruler ? ` (traditionnel : ${bodyName(ruler.traditionalRuler)})` : ''}, `
      + `en ${rulerPoint.position.signName}, maison ${ruler.rulerHouse}.`,
    )
  }

  if (data.dominance) section('Dominantes planétaires', levelLine(3), ...dominanceBlocks(data.dominance))
  section('Tensions et quinconces', ...tensionBlocks(data.reading, birth.timeKnown))
  const words = interpretationBlocks(data.reading, birth.timeKnown)
  if (words.length) section('Interprétation de SkyChart', ...words)

  if (data.moment) {
    section(
      'Moment affiché (transits)',
      `Planètes et points au ${data.moment.local} (${data.moment.utc}), lus avec les maisons du thème natal.`,
      levelTable(pointColumns(false), data.moment.points, max),
      data.moment.aspectsToNatal.length
        ? `Aspects des planètes en transit aux points natals (orbes réduits à 30 %) :\n\n${aspectTable(data.moment.aspectsToNatal, 'Transit', 'Natal', max)}`
        : 'Aucun aspect de transit aux points natals.',
    )
  }

  if (data.events) {
    section(
      'Événements',
      `Niveau : ${levelName(2)} ; une station est de niveau ${levelName(1)}.`,
      data.events.length ? data.events.map((e) => `- ${e.local} : ${e.description}`).join('\n') : 'Aucun événement sur la période.',
    )
  }

  section('Notes de lecture', data.notes.map((n) => `- ${n}`).join('\n'))
  return `${out.join('\n\n')}\n`
}
