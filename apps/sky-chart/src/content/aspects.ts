// French texts of the view of the aspects: what the picked points share, how two signs relate, and the legend of the lines.
import { ASPECT_COLORS, ASPECTS, ELEMENTS, MODALITIES, SIGNS, type AspectId } from '../astro/zodiac'
import { bodyLabel, enumerate } from '../format'
import { signGap } from '../reading/facts'
import { colorName } from './colors'

/** How two signs relate, by the number of signs between them: the reason why an aspect is easy or tense. */
const SIGN_LINKS: readonly string[] = [
  'le même signe',
  'deux signes voisins, sans élément ni mode commun',
  'deux signes d’éléments compatibles',
  'deux signes de même mode',
  'deux signes de même élément',
  'deux signes sans élément ni mode commun',
  'deux signes opposés, de même mode',
]

const elementOf = (sign: number) => ELEMENTS[SIGNS[sign].element].name
const modeOf = (sign: number) => MODALITIES[SIGNS[sign].modality].name

/** "Terre, cardinal". */
export const signNature = (sign: number) => `${elementOf(sign)}, ${modeOf(sign).toLowerCase()}`

/** "deux signes de même élément (Terre)". */
export function signLinkText(a: number, b: number): string {
  const gap = signGap(a, b)
  const shared = gap === 2 ? `${elementOf(a)} et ${elementOf(b)}` : gap === 4 ? elementOf(a) : gap === 3 || gap === 6 ? modeOf(a).toLowerCase() : null
  return SIGN_LINKS[gap] + (shared ? ` (${shared})` : '')
}

const infoOf = (type: AspectId) => ASPECTS.find((x) => x.id === type)!

/** Said of an aspect whose signs are not at the distance that its angle implies. */
export const outOfSignText = (type: AspectId) =>
  `Hors signe : pour cet aspect, on attend ${SIGN_LINKS[infoOf(type).angle / 30]}. Il pèse un peu moins.`

const count = (n: number) => (n === 0 ? 'aucun aspect' : `${n} aspect${n > 1 ? 's' : ''}`)

/** What the cards hold: "Lune, Saturne et Uranus : 3 aspects les relient." */
export function pickedText(picked: readonly string[], cards: number): string {
  if (picked.length === 0) return `Tous les astres : ${count(cards)}.`
  const names = enumerate(picked.map(bodyLabel))
  if (picked.length === 1) return `${names} : ${count(cards)}.`
  return `${names} : ${cards === 0 ? 'aucun aspect ne les relie' : `${count(cards)} ${cards > 1 ? 'les relient' : 'les relie'}`}.`
}

/** Said of a figure that rests on aspects without a card, because the settings do not tick them. */
export const untickedText = (types: readonly AspectId[]) =>
  `Aspects non cochés dans « Réglages », donc sans carte : ${enumerate(types.map((type) => infoOf(type).name.toLowerCase()))}.`

export const LINES_LEGEND = `Trait ${colorName(ASPECT_COLORS.harmonious)} : aspect harmonique. Trait ${colorName(ASPECT_COLORS.tense)} : aspect tendu. `
  + `Arc ${colorName(ASPECT_COLORS.neutral)} : conjonction. Plus un trait est épais, plus l’aspect est serré.`
