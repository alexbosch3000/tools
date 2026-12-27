// Explanations of the construction steps of the explorer, drawn from the chart and from the legend of the 3D sphere.
import type { Chart } from '../astro/chart'
import { ASPECT_COLORS, ASPECTS, BODIES, ELEMENTS, HOUSE_SYSTEM_LABELS, PLANET_IDS, SIGNS, type BodyId } from '../astro/zodiac'
import { skyAspects } from '../three/sceneAspects'
import { bodyLabel, formatArc, formatNumber, formatPosition, roman } from '../format'
import { colorName } from './colors'
import { QUADRANT_LABELS, SCENE_COLORS } from './legend'
import { PATTERN_MEANINGS } from './meanings'

/** A paragraph, or a paragraph that opens with a bold term. */
export type Paragraph = string | { strong: string; text: string }

export interface StepContext {
  /** Chart drawn in the 3D sphere. */
  chart: Chart
  bodies: readonly BodyId[]
  /** Factor applied to the ecliptic latitudes in 3D. */
  latitudeScale: number
  /** The wheel shows the natal chart while the sphere shows the sky of the displayed moment. */
  transitMode: boolean
}

export interface StepExplanation {
  paragraphs: Paragraph[]
  warnings: string[]
}

const list = (items: string[]) => items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`
const colored = (hex: string) => colorName(hex)

const elementColors = () => list(Object.values(ELEMENTS).map((e) => `${e.name} en ${colored(e.color)}`))

export function explainStep(step: number, { chart, bodies, latitudeScale, transitMode }: StepContext): StepExplanation {
  const planets = bodies.filter((id) => (PLANET_IDS as readonly string[]).includes(id))
  const p = chart.points
  const paragraphs: Paragraph[] = []
  const warnings: string[] = []

  switch (step) {
    case 1: {
      const up = planets.filter((id) => p[id].altitude > 0).map((id) => BODIES[id].name)
      paragraphs.push(
        `Chaque astre est représenté par sa direction vue depuis le centre de la Terre, projetée sur la sphère céleste. `
        + `Les étoiles brillantes (en ${colored(SCENE_COLORS.stars)}) servent de repères fixes. `
        + `Le cercle en ${colored(SCENE_COLORS.equator)} est l’équateur céleste, prolongement de l’équateur terrestre ; l’axe pointillé relie les pôles célestes. `
        + `Le point ${colored(SCENE_COLORS.earthMarker)} sur le globe marque le lieu.`,
        `À cet instant, le Soleil est à ${Math.round(Math.abs(p.sun.altitude))}° ${p.sun.altitude >= 0 ? 'au-dessus' : 'au-dessous'} de l’horizon `
        + `(tracé à l’étape 3) : c’est un thème ${chart.isDay ? 'diurne' : 'nocturne'}. `
        + (up.length ? `Au-dessus de l’horizon : ${list(up)}.` : 'Aucune planète n’est au-dessus de l’horizon.'),
      )
      break
    }
    case 2: {
      const farthest = planets.reduce((best, id) => (Math.abs(p[id].lat) > Math.abs(p[best].lat) ? id : best), planets[0] ?? 'sun')
      paragraphs.push(
        `L’écliptique (cercle en ${colored(SCENE_COLORS.ecliptic)}) est le trajet annuel apparent du Soleil. Il est incliné de ${formatNumber(chart.sky.obliquity, 1)}° `
        + `sur l’équateur céleste (en ${colored(SCENE_COLORS.equator)}) : les deux cercles se croisent aux points équinoxiaux. `
        + `L’anneau qui l’entoure le découpe en 12 signes de 30°, colorés selon l’élément : ${elementColors()}.`,
        `Un trait pointillé rabat sur l’écliptique chaque astre qui s’en écarte : seule sa longitude compte. `
        + `Soleil en ${SIGNS[p.sun.sign].name}, Lune en ${SIGNS[p.moon.sign].name}. `
        + `${BODIES[farthest].name} est l’astre le plus éloigné de l’écliptique (${formatNumber(p[farthest].lat, 1, true)}° de latitude`
        + `${latitudeScale > 1 ? `, amplifiée ×${latitudeScale} dans la vue 3D` : ', à l’échelle réelle'}).`,
      )
      break
    }
    case 3: {
      const { asc, mc } = chart.houses
      paragraphs.push(
        `L’horizon du lieu est le plan translucide en ${colored(SCENE_COLORS.horizon)} ; le méridien est le cercle en ${colored(SCENE_COLORS.meridian)}, `
        + `qui passe par le zénith et les pôles célestes. L’horizon coupe l’écliptique à l’Ascendant (AS, Est) et au Descendant (DS, Ouest) ; `
        + `le méridien la coupe au Milieu du Ciel (MC) et au Fond du Ciel (FC).`,
        `Ascendant ${formatPosition(asc)}, Milieu du Ciel ${formatPosition(mc)}. Ces points dépendent de l’heure exacte : `
        + `faites avancer le temps de quelques minutes pour voir l’Ascendant glisser.`,
      )
      break
    }
    case 4: {
      const counts = Array.from({ length: 12 }, (_, i) => planets.filter((id) => p[id].house === i + 1))
      const max = Math.max(...counts.map((c) => c.length))
      const busiest = counts.map((c, i) => ({ c, i })).filter((x) => x.c.length === max && max > 0)
      const system = chart.houses.system
      const side = chart.houses.mcAboveHorizon ? 'sous' : 'au-dessus de'
      paragraphs.push(
        `Les maisons découpent le ciel local en 12 secteurs numérotés dans le plan de l’écliptique (système ${HOUSE_SYSTEM_LABELS[system]}). `
        + `Leur teinte regroupe les quadrants : ${QUADRANT_LABELS.join(', ')}. `
        + (system === 'wholeSign'
          ? `Chaque maison est un signe entier : la maison I est le signe de l’Ascendant, et les maisons I à VI sont à peu près ${side} l’horizon.`
          : `La maison I commence à l’Ascendant ; les maisons I à VI sont ${side} l’horizon.`),
      )
      if (busiest.length > 0) {
        paragraphs.push(`Maison la plus occupée : ${busiest.map((x) => `${roman(x.i + 1)} (${list(x.c.map((id) => BODIES[id].name))})`).join(' ; ')}.`)
      }
      if (system !== chart.houses.requested) {
        warnings.push(`${HOUSE_SYSTEM_LABELS[chart.houses.requested]} n’est pas défini à cette latitude : maisons de Porphyre utilisées.`)
      }
      break
    }
    case 5: {
      const drawn = skyAspects(chart, bodies, true)
      const tight = drawn[0]
      const name = (type: string) => ASPECTS.find((x) => x.id === type)!.name.toLowerCase()
      paragraphs.push(
        `Chaque corde relie deux astres en aspect : ${colored(ASPECT_COLORS.harmonious)} pour les aspects harmoniques, `
        + `${colored(ASPECT_COLORS.tense)} pour les tendus. Elle est d’autant plus épaisse que l’orbe est serré, et en pointillé pour un aspect mineur. `
        + `Les conjonctions ne sont pas tracées : les deux astres sont au même endroit.`,
        `${drawn.length} aspect${drawn.length > 1 ? 's' : ''} tracé${drawn.length > 1 ? 's' : ''} avec les orbes actuels (Ascendant et Milieu du Ciel inclus).`
        + (tight ? ` Le plus serré : ${name(tight.type)} ${bodyLabel(tight.a)} - ${bodyLabel(tight.b)} (orbe ${formatArc(tight.orb)}).` : ''),
      )
      for (const pattern of chart.patterns) {
        paragraphs.push({ strong: PATTERN_MEANINGS[pattern.type].name, text: `: ${list(pattern.points.map(bodyLabel))}.` })
      }
      if (transitMode) {
        paragraphs.push('Mode transits : la sphère montre le ciel du moment affiché ; la roue montre le thème natal, relié aux planètes en transit par des traits pointillés.')
      }
      break
    }
    default:
      paragraphs.push(
        'Toutes les couches choisies dans les réglages sont affichées. Les pastilles de la légende, sous la vue, permettent de montrer ou de masquer chaque couche. '
        + 'Cliquez un astre pour le détailler, faites varier le temps avec la barre placée sous la vue.',
      )
  }
  return { paragraphs, warnings }
}
