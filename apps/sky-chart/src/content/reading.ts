// French texts of the guided reading: titles and questions of the steps and themes, words of the traits, and the facts in sentences.
import { clearLeader, weakGroups, type Dignity, type Weighted } from '../astro/analysis'
import { strengthOf } from '../astro/aspects'
import { ASPECTS, ELEMENTS, MODALITIES, SIGNS, type BodyId, type Element, type Modality, type PlanetId } from '../astro/zodiac'
import { bodyLabel, enumerate, formatArc, roman } from '../format'
import { involves, isSecondary, otherEnd, type Figure, type NearAngle, type ReadingAspect, type Role } from '../reading/facts'
import type { KeyRole, StructuralTension, Tension } from '../reading/tensions'
import type { Tendency, TendencyGroup } from '../reading/tendencies'
import type { Factor, Placement, ThemeId, Unread } from '../reading/themes'
import { orbOf, type Area, type Quality, type Support, type TraitLink } from '../reading/traits'
import { DIGNITY_LABELS, HOUSE_MEANINGS, PATTERN_MEANINGS, SIGN_KEYWORDS, STRENGTH_LABELS } from './meanings'

export const PERSONALITY_TITLE = 'Personnalité'
export const PERSONALITY_DISCLAIMER = 'Ces traits sont une lecture symbolique du thème, pas un constat sur la personne.'
export const STEPS_TITLE = 'Lecture en 8 étapes'
export const THEMES_TITLE = 'Thématiques'
export const TENSIONS_TITLE = 'Tensions et ressources'
export const TENSIONS_QUESTION = 'Qu’est-ce qui tire dans des sens opposés, et qu’est-ce qui compense ?'

/** Steps of the reading contract, with what each one looks for. */
export const STEPS: readonly { title: string; guide: string }[] = [
  { title: 'Données et fiabilité', guide: 'Avant de lire, vérifier ce qui est sûr. Une position proche d’une limite peut changer de signe ou de maison pour quelques minutes d’écart sur l’heure.' },
  { title: 'Angles', guide: 'Les angles viennent du lieu et de l’heure. L’Ascendant décrit la façon de se présenter, le Milieu du Ciel la vie publique. Un astre à 8° au plus d’un angle ressort davantage.' },
  { title: 'Maître du thème', guide: 'C’est la planète qui gouverne le signe de l’Ascendant. Son signe, sa maison et ses aspects peuvent montrer comment la personne conduit sa vie, et dans quel domaine.' },
  { title: 'Trio de base', guide: 'Le Soleil décrit ce que l’on cherche à devenir, la Lune les besoins, l’Ascendant la façon d’aborder le monde. Les trois peuvent s’accorder ou se contredire.' },
  { title: 'Répartitions', guide: 'Avant le détail, regarder où les planètes se concentrent. La répartition donne un tempérament général.' },
  { title: 'Dominantes', guide: 'Quelles planètes pèsent le plus ? Un rang n’est solide que s’il change peu d’un profil de calcul à l’autre.' },
  { title: 'Planète par planète', guide: 'Chaque planète dit quoi, son signe dit comment, sa maison dit où. Ses aspects disent avec quoi elle compose.' },
  { title: 'Synthèse', guide: 'Ce qui revient par plusieurs voies pèse plus qu’un indice isolé. Une contradiction se constate, elle ne se résout pas.' },
]

export const THEME_TEXTS: Readonly<Record<ThemeId, { title: string; question: string }>> = {
  identity: { title: 'Identité et tempérament', question: 'Comment s’affirmer, et avec quel tempérament ?' },
  emotions: { title: 'Émotions et besoins', question: 'De quoi a-t-on besoin pour se sentir en sécurité ?' },
  thought: { title: 'Pensée et communication', question: 'Comment comprendre, apprendre et s’exprimer ?' },
  love: { title: 'Amour et couple', question: 'Qu’est-ce qui attire, et qu’attend-on d’une relation ?' },
  action: { title: 'Action et désir', question: 'Qu’est-ce qui met en mouvement ?' },
  vocation: { title: 'Vocation et vie publique', question: 'Quelle place chercher dans la société ?' },
  money: { title: 'Argent et ressources', question: 'Sur quoi s’appuyer, seul et à plusieurs ?' },
  family: { title: 'Famille et racines', question: 'D’où vient-on, et où se sent-on chez soi ?' },
  friends: { title: 'Amis et collectif', question: 'Avec qui faire équipe, et pour quels projets ?' },
  innerLife: { title: 'Vie intérieure', question: 'Que se passe-t-il à l’écart des autres ?' },
  evolution: { title: "Chemin d'évolution", question: 'Vers quoi grandir, et par quel effort ?' },
}

/** Word, resource and possible excess of a trait. */
interface TraitText {
  name: string
  resource: string
  excess: string
}

const PLANET_TRAITS: Readonly<Record<PlanetId, TraitText>> = {
  sun: { name: 'Rayonnement', resource: 'assurance, créativité', excess: 'besoin d’être au centre' },
  moon: { name: 'Sensibilité', resource: 'écoute des besoins, imagination', excess: 'humeurs changeantes' },
  mercury: { name: 'Vivacité', resource: 'curiosité, facilité d’échange', excess: 'dispersion, nervosité' },
  venus: { name: 'Harmonie', resource: 'sens du lien et du beau', excess: 'peur du conflit, complaisance' },
  mars: { name: 'Initiative', resource: 'énergie, courage', excess: 'impatience, colère' },
  jupiter: { name: 'Confiance', resource: 'ouverture, générosité', excess: 'démesure, excès d’optimisme' },
  saturn: { name: 'Rigueur', resource: 'constance, sens des responsabilités', excess: 'rigidité, dureté envers soi' },
  uranus: { name: 'Indépendance', resource: 'originalité, goût du changement', excess: 'instabilité, rupture' },
  neptune: { name: 'Idéalisme', resource: 'intuition, compassion', excess: 'confusion, fuite' },
  pluto: { name: 'Intensité', resource: 'profondeur, capacité de se transformer', excess: 'contrôle, obsession' },
}

/** Traits of a stellium, by sign. */
const SIGN_TRAITS: readonly TraitText[] = [
  { name: 'Élan', resource: 'franchise, esprit d’entreprise', excess: 'précipitation' },
  { name: 'Stabilité', resource: 'patience, sens du concret', excess: 'entêtement' },
  { name: 'Curiosité', resource: 'souplesse, sens de la parole', excess: 'superficialité' },
  { name: 'Attachement', resource: 'protection, mémoire', excess: 'susceptibilité, repli' },
  { name: 'Fierté', resource: 'chaleur, générosité', excess: 'besoin d’être admiré' },
  { name: 'Précision', resource: 'méthode, sens du service', excess: 'perfectionnisme' },
  { name: 'Diplomatie', resource: 'équité, sociabilité', excess: 'indécision' },
  { name: 'Profondeur', resource: 'perspicacité, résistance', excess: 'méfiance' },
  { name: 'Enthousiasme', resource: 'optimisme, goût de l’aventure', excess: 'imprudence' },
  { name: 'Ambition', resource: 'discipline, endurance', excess: 'froideur' },
  { name: 'Singularité', resource: 'esprit inventif, sens du collectif', excess: 'distance' },
  { name: 'Empathie', resource: 'intuition, dévouement', excess: 'influençabilité' },
]

export const traitText = (quality: Quality): TraitText =>
  (quality.startsWith('sign') ? SIGN_TRAITS[Number(quality.slice(4))] : PLANET_TRAITS[quality as PlanetId])

const AREAS: Readonly<Record<Area, string>> = {
  sun: 'l’affirmation de soi',
  moon: 'les émotions',
  mercury: 'la pensée et la parole',
  venus: 'les liens et les goûts',
  mars: 'l’action',
  chartRuler: 'la conduite de sa vie',
  asc: 'la façon de se présenter',
  mc: 'la vie publique',
  dsc: 'les relations proches',
  ic: 'la vie privée',
}

/** What each point stands for in the diagrams, in everyday words. */
const EVERYDAY: Readonly<Record<BodyId | 'asc' | 'mc' | 'ic', string>> = {
  sun: 'affirmation de soi', moon: 'besoins émotionnels', mercury: 'raisonnement', venus: 'liens et plaisir', mars: 'action',
  jupiter: 'expansion', saturn: 'limites', uranus: 'liberté', neptune: 'idéal', pluto: 'pouvoir',
  chiron: 'soin d’une blessure', node: 'direction à suivre', lilith: 'part sauvage', fortune: 'aisance',
  asc: 'image de soi', mc: 'vie publique', ic: 'vie privée',
}
export const everyday = (id: string): string => EVERYDAY[id as keyof typeof EVERYDAY]

const KEY_ROLES: Readonly<Record<KeyRole, string>> = {
  luminary: 'luminaire', angle: 'angle', chartRuler: 'maître du thème', dominant: 'dominante dans la plupart des profils',
}

/** How an orb is written: arc minutes in the views, decimal degrees in the exports. */
export type OrbFormat = (orb: number) => string

const typeName = (aspect: ReadingAspect) => ASPECTS.find((x) => x.id === aspect.type)!.name.toLowerCase()
const pointLabel = (id: string) => (id === 'dsc' ? 'Descendant' : id === 'ic' ? 'Fond du Ciel' : bodyLabel(id))
const OF_POINT: Readonly<Record<string, string>> = { sun: 'du Soleil', moon: 'de la Lune' }

/** "Lune opposition Saturne". */
export const aspectName = (a: ReadingAspect) => `${bodyLabel(a.a)} ${typeName(a)} ${bodyLabel(a.b)}`

/** "Vénus carré Mars, 3°35' (notable, hors signe)". */
export const aspectText = (a: ReadingAspect, orb: OrbFormat = formatArc) =>
  `${aspectName(a)}, ${orb(a.orb)} (${STRENGTH_LABELS[a.strength]}${a.outOfSign ? ', hors signe' : ''})`

/** "Carré en T (Uranus, Lune, Saturne)". */
export const figureName = (f: Pick<Figure, 'type' | 'points'>) => `${PATTERN_MEANINGS[f.type].name} (${f.points.map(bodyLabel).join(', ')})`

export const nearAngleText = ({ body, angle, offset }: NearAngle, orb: OrbFormat = formatArc) =>
  `${bodyLabel(body)} à ${orb(Math.abs(offset))} ${offset < 0 ? 'avant' : 'après'} ${angle === 'asc' ? 'l’' : 'le '}${pointLabel(angle)}`

export function supportText(support: Support, orb: OrbFormat = formatArc): string {
  switch (support.kind) {
    case 'figure': return `${figureName(support.figure)}, orbe le plus large ${orb(support.figure.maxOrb)}`
    case 'aspect': return `${aspectName(support.aspect)}, ${orb(support.aspect.orb)}`
    case 'angle': return nearAngleText(support.near, orb)
    case 'stellium': return `Stellium en ${SIGNS[support.stellium.index].name} : ${enumerate(support.stellium.members.map(bodyLabel))}`
  }
}

/** Word of the grid for the strength of a support; a stellium gives its number of planets. */
export function supportStrength(support: Support): string {
  const orb = orbOf(support)
  return orb === null ? `${support.kind === 'stellium' ? support.stellium.members.length : 0} planètes` : STRENGTH_LABELS[strengthOf(orb)]
}

/** Where a trait shows: "l’affirmation de soi et les émotions"; empty for a trait that rests on a stellium alone. */
export const areasText = (supports: readonly Support[]) =>
  enumerate([...new Set(supports.flatMap((s) => (s.kind === 'stellium' ? [] : [AREAS[s.area]])))])

export const LINK_LABELS: Readonly<Record<TraitLink['kind'], string>> = { contradiction: 'contradiction', reinforcement: 'renforcement' }
export const LINK_EFFECTS: Readonly<Record<TraitLink['kind'], string>> = {
  contradiction: 'les deux traits peuvent se freiner ou alterner', reinforcement: 'les deux traits peuvent s’appuyer l’un sur l’autre',
}

export const linkEvidence = (link: TraitLink, orb: OrbFormat = formatArc) =>
  `${link.aspects.map((a) => aspectText(a, orb)).join(' et ')}${link.figure ? `, dans la figure ${figureName(link.figure)}` : ''}`

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** "Besoins émotionnels / limites". */
export const polesText = ({ aspect }: Tension) => capitalize([aspect.a, aspect.b].map(everyday).join(' / '))

/** "Lune : luminaire ; Saturne : dominante dans la plupart des profils"; empty when neither pole has a key role. */
export const rolesText = ({ aspect, roles }: Tension) => [aspect.a, aspect.b]
  .flatMap((id, i) => (roles[i].length ? [`${bodyLabel(id)} : ${roles[i].map((r) => KEY_ROLES[r]).join(', ')}`] : [])).join(' ; ')

/** "Médiateur : Soleil (sextile Lune 2°30', trigone Saturne 0°04')", then "soutien côté Lune : ...", or "aucun". */
export function counterweightText({ aspect, mediators, supports }: Tension, orb: OrbFormat = formatArc): string {
  const poles = [aspect.a, aspect.b]
  const describe = (id: string, links: string[]) => `${bodyLabel(id)} (${[...(isSecondary(id) ? ['point secondaire'] : []), ...links].join(', ')})`
  const bridges = mediators.map(({ body, aspects }) => describe(body, aspects.map((x, i) => `${typeName(x)} ${bodyLabel(poles[i])} ${orb(x.orb)}`)))
  const sides = poles.flatMap((pole) => {
    const own = supports.filter((x) => involves(x, pole)).map((x) => describe(otherEnd(x, pole), [`${typeName(x)} ${orb(x.orb)}`]))
    return own.length ? [`soutien côté ${bodyLabel(pole)} : ${own.join(', ')}`] : []
  })
  return capitalize([...(bridges.length ? [`médiateur : ${bridges.join(', ')}`] : []), ...sides].join(' ; ')) || 'Aucun'
}

const planetCount = (n: number) => `${n} planète${n > 1 ? 's' : ''}`

export function structuralText(tension: StructuralTension): string {
  switch (tension.kind) {
    case 'horizon':
      return `Vie extérieure / vie intime : ${planetCount(tension.counts[0])} au-dessus de l’horizon, ${tension.counts[1]} au-dessous.`
    case 'meridian':
      return `Initiative personnelle / relation aux autres : ${planetCount(tension.counts[0])} à l’est, ${tension.counts[1]} à l’ouest.`
    case 'modes':
      return `Rythmes différents : l’Ascendant et le Milieu du Ciel sont en mode ${MODALITIES[tension.angles].name}, le Soleil et la Lune en mode ${MODALITIES[tension.luminaries].name}.`
    case 'elements':
      return `Image / identité : l’Ascendant est en ${ELEMENTS[tension.ascendant].name}, le Soleil en ${ELEMENTS[tension.sun].name}, deux éléments de polarité opposée.`
    case 'placement':
      return `Visible / en retrait : ${nearAngleText(tension.near)}, mais en maison ${roman(tension.house)}, une maison cadente.`
  }
}

export function roleText(role: Role): string {
  switch (role.kind) {
    case 'chartRuler': return 'maître du thème'
    case 'sectLight': return 'luminaire de la secte'
    case 'finalDispositor': return 'dispositeur final'
    case 'dispositor': return `dispositeur ${OF_POINT[role.of]}`
    case 'apex': return `sommet : ${figureName(role.figure)}`
    case 'exactAspect': return `aspect de moins de 1° : ${aspectName(role.aspect)}`
    case 'nearAngle': return nearAngleText(role.near)
  }
}

const dignityText = (dignity: Dignity | null) => (dignity ? `, ${DIGNITY_LABELS[dignity].name.toLowerCase()}` : '')

/** "en Bélier, maison I, exil". */
export const placeText = ({ sign, house, dignity }: Placement) =>
  `en ${SIGNS[sign].name}${house === null ? '' : `, maison ${roman(house)}`}${dignityText(dignity)}`

/** "Élément : aucune dominante nette, faible : Eau ; mode : dominante nette Fixe". */
export function balanceText({ elements, modalities }: { elements: Weighted<Element>[]; modalities: Weighted<Modality>[] }): string {
  const describe = <K extends string>(groups: Weighted<K>[], info: Readonly<Record<K, { name: string }>>) => {
    const leader = clearLeader(groups)
    const weak = weakGroups(groups).map((key) => info[key].name)
    return `${leader ? `dominante nette ${info[leader].name}` : 'aucune dominante nette'}${weak.length ? `, faible : ${enumerate(weak)}` : ''}`
  }
  return `Élément : ${describe(elements, ELEMENTS)} ; mode : ${describe(modalities, MODALITIES)}`
}

export const TENDENCY_GROUPS: Readonly<Record<TendencyGroup['id'], { title: string; source: string }>> = {
  elements: { title: 'Tempérament', source: 'Éléments' },
  modes: { title: 'Rythme', source: 'Modes' },
  horizon: { title: 'Vie extérieure ou intime', source: 'Hémisphères, de part et d’autre de l’horizon' },
  meridian: { title: 'Soi ou les autres', source: 'Hémisphères, de part et d’autre du méridien' },
}

/** Everyday word of a tendency, then the astrological name that it stands for. */
export const TENDENCIES: Readonly<Record<Tendency['key'], { word: string; name: string }>> = {
  fire: { word: 'énergie', name: ELEMENTS.fire.name },
  earth: { word: 'sens du concret', name: ELEMENTS.earth.name },
  air: { word: 'idées', name: ELEMENTS.air.name },
  water: { word: 'émotions', name: ELEMENTS.water.name },
  cardinal: { word: 'initier', name: MODALITIES.cardinal.name },
  fixed: { word: 'maintenir', name: MODALITIES.fixed.name },
  mutable: { word: 'adapter', name: MODALITIES.mutable.name },
  above: { word: 'vie extérieure', name: 'Au-dessus de l’horizon' },
  below: { word: 'vie intime', name: 'Au-dessous de l’horizon' },
  east: { word: 'initiative personnelle', name: 'Est, côté Ascendant' },
  west: { word: 'relation aux autres', name: 'Ouest, côté Descendant' },
}
/** "dominante nette : maintenir", "aucune dominante nette ; faible : émotions". */
export function groupText({ tendencies }: TendencyGroup): string {
  const wordsOf = (lean: Tendency['lean']) => tendencies.filter((t) => t.lean === lean).map((t) => TENDENCIES[t.key].word)
  const [clear, weak] = [wordsOf('clear'), wordsOf('weak')]
  return `${clear.length ? `dominante nette : ${enumerate(clear)}` : 'aucune dominante nette'}${weak.length ? ` ; faible : ${enumerate(weak)}` : ''}`
}

/** "Feu : 3 planètes, 4 avec l’Ascendant et le Milieu du Ciel (Vénus, Jupiter, Pluton, Milieu du Ciel)". */
export function tendencyText({ key, count, members }: Tendency): string {
  const withAngles = members.length > count ? `, ${members.length} avec l’Ascendant et le Milieu du Ciel` : ''
  return `${TENDENCIES[key].name} : ${planetCount(count)}${withAngles}${members.length ? ` (${members.map(bodyLabel).join(', ')})` : ''}`
}

const names = (ids: readonly BodyId[], none: string) => (ids.length ? enumerate(ids.map(bodyLabel)) : none)

/** One factor of a theme: its name, then what the chart says of it. `balance` is the summary of the elements and modes. */
export function factorText(factor: Factor, balance: string): { label: string; text: string } {
  switch (factor.kind) {
    case 'body': return { label: bodyLabel(factor.place.id), text: `${placeText(factor.place)} : ${SIGN_KEYWORDS[factor.place.sign]}` }
    case 'angle': return { label: pointLabel(factor.angle), text: `en ${SIGNS[factor.sign].name} : ${SIGN_KEYWORDS[factor.sign]}` }
    case 'chartRuler': return { label: 'Maître du thème', text: `${bodyLabel(factor.place.id)} ${placeText(factor.place)}` }
    case 'house': {
      const [traditional, modern] = factor.rulers.map((place) => `${bodyLabel(place.id)} ${placeText(place)}`)
      return {
        label: `Maison ${roman(factor.house)}`,
        text: `${HOUSE_MEANINGS[factor.house - 1].domain}. En ${SIGNS[factor.sign].name} ; maître ${traditional}${modern ? ` ; maître moderne ${modern}` : ''} ; `
          + `présents : ${names(factor.occupants, 'aucun astre')}`,
      }
    }
    case 'occupied': return { label: `Maisons ${enumerate(factor.houses.map(roman))}`, text: `présents : ${names(factor.occupants, 'aucun astre')}` }
    case 'element': return { label: `Planètes en ${ELEMENTS[factor.element].name}`, text: names(factor.members, 'aucune') }
    case 'balance': return { label: 'Éléments et modes', text: balance }
  }
}

const UNREAD: Readonly<Record<Unread, string>> = {
  asc: 'l’Ascendant', mc: 'le Milieu du Ciel', ic: 'le Fond du Ciel', chartRuler: 'le maître du thème', houses: 'les maisons', fortune: 'la Part de Fortune',
}

/** Said in each section that an unknown birth time shortens. */
export const unreadText = (items: readonly string[]) => `Heure de naissance inconnue. Non interprété ici : ${items.join(', ')}.`
export const themeUnread = (unread: readonly Unread[]) => unreadText(unread.map((id) => UNREAD[id]))

/** The same factor in everyday words, for the card of a theme: what it stands for, then how the chart colours it. */
export function factorWords(factor: Factor, tendencies: readonly TendencyGroup[]): { label: string; text: string }[] {
  const words = (ids: readonly BodyId[]) => enumerate(ids.map(everyday))
  const line = (label: string, text: string) => [{ label: capitalize(label), text }]
  switch (factor.kind) {
    case 'body': return line(everyday(factor.place.id), SIGN_KEYWORDS[factor.place.sign])
    case 'angle': return line(everyday(factor.angle), SIGN_KEYWORDS[factor.sign])
    case 'chartRuler': return line('conduite de sa vie', SIGN_KEYWORDS[factor.place.sign])
    case 'house': return line(HOUSE_MEANINGS[factor.house - 1].domain, `${SIGN_KEYWORDS[factor.sign]}${factor.occupants.length ? ` ; avec ${words(factor.occupants)}` : ''}`)
    case 'occupied': return line('domaines intimes', factor.occupants.length ? words(factor.occupants) : 'rien de notable')
    case 'element': return line(TENDENCIES[factor.element].word, `${planetCount(factor.members.length)} sur dix`)
    case 'balance': return tendencies.filter((group) => group.id === 'elements' || group.id === 'modes')
      .flatMap((group) => line(TENDENCY_GROUPS[group.id].title, groupText(group)))
  }
}

/** "Liens et plaisir + idéal" for two points that agree, "liens et plaisir / action" for two that disagree. */
export const pairWords = ({ a, b }: ReadingAspect, agrees: boolean) => capitalize([a, b].map(everyday).join(agrees ? ' + ' : ' / '))

/** What balances a tension, in everyday words: what links both poles, then what supports each of them. */
export function counterweightWords({ aspect, mediators, supports }: Tension): { bridges: string[]; sides: [string[], string[]] } {
  const side = (pole: string) => supports.filter((x) => involves(x, pole)).map((x) => everyday(otherEnd(x, pole)))
  return { bridges: mediators.map((m) => everyday(m.body)), sides: [side(aspect.a), side(aspect.b)] }
}
