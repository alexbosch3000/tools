// The five levels of the data of a chart, from what is declared to what is interpreted, and the level of what each view shows.
import type { Chart } from '../astro/chart'
import { ELEMENTS, SIGNS } from '../astro/zodiac'
import { bodyLabel, formatLocalDate, formatNumber, formatPosition, roman } from '../format'
import type { BirthInput } from '../state/birth'
import { SIGN_KEYWORDS } from './meanings'

export type DataLevel = 0 | 1 | 2 | 3 | 4

/** The scale, by level: each one rests on those before it. */
export const DATA_LEVELS: readonly { level: DataLevel; name: string; definition: string; examples: string }[] = [
  { level: 0, name: 'Déclaré', definition: 'Vient d’une personne ou d’archives.', examples: 'date, heure et lieu de naissance, heure légale' },
  { level: 1, name: 'Physique', definition: 'Mesurable dans le ciel, sans connaître l’astrologie.', examples: 'longitude et vitesse des astres, horizon, jour ou nuit' },
  { level: 2, name: 'Convention', definition: 'Calcul exact, mais découpage choisi par l’humain.', examples: 'signes, maisons, aspects et orbes, figures' },
  { level: 3, name: 'Doctrine', definition: 'Tables de la tradition, points et poids choisis.', examples: 'maîtres, dignités, éléments, dominantes, poids des tensions' },
  { level: 4, name: 'Interprétation', definition: 'Mots associés à une personne.', examples: 'mots-clés, traits de personnalité, sens d’un aspect' },
]

export const LEVELS_TITLE = 'Cinq niveaux de données'
export const LEVELS_QUESTION = 'Peut-on vérifier la valeur en observant le ciel, sans choisir de convention ?'

/** What the scale helps to see, for the course. */
export const LEVEL_REMARKS: readonly string[] = [
  'Reproductible ne veut pas dire factuel. Avec la même naissance et les mêmes réglages, l’application redonne toujours le même résultat, mots du niveau 4 compris.',
  'Changer de système de maisons ou de jeu d’orbes ne déplace aucun astre : le niveau 1 ne bouge pas, les niveaux suivants peuvent changer.',
  'Chaque niveau s’appuie sur les précédents. Une erreur sur l’heure de naissance, au niveau 0, peut donc changer les mots du niveau 4.',
]

/** What the chart says of the Sun at each level, from the birth to the keywords. */
export function sunByLevel(chart: Chart, birth: BirthInput): string[] {
  const { lon, speed, sign, house } = chart.points.sun
  const { element, ruler, traditionalRuler } = SIGNS[sign]
  const day = formatLocalDate(Date.parse(`${birth.date}T00:00:00Z`), 0, true).replace(/^1 /, '1er ')
  const { name } = ELEMENTS[element]
  return [
    `Naissance le ${day}, ${birth.timeUnknown ? 'heure inconnue' : birth.time}, ${birth.placeLabel}`,
    `Longitude ${formatNumber(lon, 2)}°, avance de ${formatNumber(speed, 2)}° par jour`,
    `${formatPosition(lon)}${birth.timeUnknown ? '' : `, maison ${roman(house)}`}`,
    `Signe ${/^[AE]/.test(name) ? 'd’' : 'de '}${name}, gouverné par ${bodyLabel(traditionalRuler)}${ruler === traditionalRuler ? '' : `, ou ${bodyLabel(ruler)} pour les modernes`}`,
    `Mots-clés : ${SIGN_KEYWORDS[sign]}`,
  ]
}

/** What a view shows at each level, the lowest level first. */
export type LevelItems = readonly (readonly [level: DataLevel, what: string])[]
/** The same, with what remains without a birth time when it differs: null when nothing does. */
type TimedItems = readonly (readonly [level: DataLevel, what: string, withoutTime?: string | null])[]

export const LEVEL_ITEMS = {
  positions: [[1, 'vitesse, hauteur, sens du mouvement'], [2, 'signe et degré, maison'], [3, 'dignité']],
  details: [[1, 'latitude, déclinaison, hauteur, distance, vitesse'], [2, 'signe et degré, maison, aspects'], [3, 'dignité'], [4, 'mots-clés']],
  aspectGrid: [[2, 'type d’aspect, orbe, phase'], [3, 'couleur harmonique ou tendue']],
  aspectCards: [[2, 'orbe, signes, maisons, figures', 'orbe, signes, figures'], [3, 'force, éléments, modes'], [4, 'mots courants, sens']],
  themes: [[2, 'signes, maisons, aspects', 'signes, aspects'], [3, 'maîtres, éléments, poids des tensions', 'éléments, poids des tensions'], [4, 'mots courants, concordances, discordances']],
  events: [[1, 'stations'], [2, 'changements de signe ou de maison, aspects exacts']],
} as const satisfies Record<string, TimedItems>

/** The same for the eight steps of the guided reading. */
export const STEP_LEVEL_ITEMS: readonly TimedItems[] = [
  [[0, 'heure connue ou non'], [2, 'écart à une cuspide ou à un signe, réglages', 'écart à un signe, réglages']],
  [[1, 'écart à un angle', null], [2, 'signes, aspects', null], [3, 'force des aspects', null], [4, 'mots-clés, sens', null]],
  [[2, 'signe, maison, aspects', null], [3, 'maître, dignité, force des aspects', null], [4, 'mots-clés, domaine, sens', null]],
  [
    [1, 'jour ou nuit, écart entre la Lune et le Soleil, éclairement', 'écart entre la Lune et le Soleil, éclairement'],
    [2, 'signes, maisons, nom de la phase', 'signes, nom de la phase'], [3, 'luminaire principal', null], [4, 'mots-clés, texte de la phase'],
  ],
  [[2, 'hémisphères, concentrations', 'concentrations par signe'], [3, 'éléments, modes, dominante'], [4, 'mots courants']],
  [[3, 'rangs, rôles, dispositeurs', 'rôles, dispositeurs']],
  [[1, 'sens du mouvement'], [2, 'signes, maisons, aspects, figures', 'signes, aspects, figures'], [3, 'dignités, maîtres, force des aspects', 'dignités, force des aspects'], [4, 'mots-clés, sens']],
  [[3, 'rangs, rôles', 'rôles'], [4, 'traits, contradictions']],
]

/** What is left of the items when the birth time is unknown. */
export const itemsFor = (items: TimedItems, timeKnown: boolean): LevelItems =>
  items.flatMap(([level, what, withoutTime]) => (timeKnown || withoutTime === undefined ? [[level, what] as const] : withoutTime === null ? [] : [[level, withoutTime] as const]))
