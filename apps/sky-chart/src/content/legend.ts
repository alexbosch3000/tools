// Legend of the 3D celestial sphere: the colours the scene draws with and what each line or surface means.
// The scene, the legend and the step explanations all read these values, so a colour change shows everywhere.
import { ASPECT_COLORS, BODIES, ELEMENTS, PLANET_IDS, type Element, type PlanetId } from '../astro/zodiac'
import type { Layers } from '../state/storage'

export const SCENE_COLORS = {
  stars: '#dfe8ff',
  earthMarker: '#ff9f43',
  equator: '#91a2b8',
  ecliptic: '#f1f4fb',
  horizon: '#4199e5',
  horizonAngles: '#8bcaff',
  meridian: '#b18af0',
  meridianAngles: '#d8b8ff',
  projection: '#aab8cc',
} as const

/** Tints of the house sectors, one per quadrant: houses I-III, IV-VI, VII-IX, X-XII. */
export const QUADRANT_COLORS = ['#4cb6a1', '#668ddb', '#c18cdb', '#e4ac53'] as const
export const QUADRANT_LABELS = ['I-III', 'IV-VI', 'VII-IX', 'X-XII'] as const

/** Names of the 3D layers, in the order they are offered. */
export const LAYER_LABELS: Readonly<Record<keyof Layers, string>> = {
  earth: 'Terre', stars: 'Étoiles brillantes', ecliptic: 'Écliptique et zodiaque', projections: 'Projections sur l’écliptique',
  equator: 'Équateur céleste', horizon: 'Horizon et angles', meridian: 'Méridien', houses: 'Maisons', aspects: 'Aspects',
}

export interface LegendSwatch {
  color: string
  shape: 'line' | 'dash' | 'dot' | 'band'
  caption?: string
  /** The caption is an astrological symbol, drawn with the symbol font. */
  glyph?: boolean
}

/** One line of a legend: what is drawn, in which colours, and what it means. */
export interface LegendItem {
  id: string
  label: string
  swatches: LegendSwatch[]
  text: string
}

export interface LegendEntry extends LegendItem {
  /** Layer that draws this element: the entry is shown when the layer is on. */
  layer: keyof Layers
}

const elementSwatches = (Object.keys(ELEMENTS) as Element[]).map((key): LegendSwatch => ({
  color: ELEMENTS[key].color, shape: 'band', caption: ELEMENTS[key].name,
}))

export const LEGEND: readonly LegendEntry[] = [
  {
    id: 'stars', layer: 'stars', label: 'Étoiles brillantes', swatches: [{ color: SCENE_COLORS.stars, shape: 'dot' }],
    text: 'Repères fixes de la sphère céleste : Sirius, Véga, Aldébaran…',
  },
  {
    id: 'earth', layer: 'earth', label: 'Terre et lieu', swatches: [{ color: SCENE_COLORS.earthMarker, shape: 'dot' }],
    text: 'Globe terrestre au centre de la sphère ; le point de couleur marque le lieu de naissance.',
  },
  {
    id: 'equator', layer: 'equator', label: 'Équateur céleste', swatches: [{ color: SCENE_COLORS.equator, shape: 'line' }],
    text: 'Prolongement de l’équateur terrestre sur la sphère céleste ; l’axe pointillé relie les pôles célestes.',
  },
  {
    id: 'ecliptic', layer: 'ecliptic', label: 'Écliptique', swatches: [{ color: SCENE_COLORS.ecliptic, shape: 'line' }],
    text: 'Trajet annuel apparent du Soleil, incliné sur l’équateur céleste. Les planètes restent à proximité.',
  },
  {
    id: 'signs', layer: 'ecliptic', label: 'Signes', swatches: elementSwatches,
    text: 'Anneau de 12 arcs de 30° autour de l’écliptique, colorés selon l’élément du signe.',
  },
  {
    id: 'projections', layer: 'projections', label: 'Projection', swatches: [{ color: SCENE_COLORS.projection, shape: 'dash' }],
    text: 'Trait pointillé qui rabat un astre sur l’écliptique : seule sa longitude compte dans le thème.',
  },
  {
    id: 'horizon', layer: 'horizon', label: 'Horizon', swatches: [{ color: SCENE_COLORS.horizon, shape: 'line' }],
    text: 'Plan tangent au sol du lieu, avec les points cardinaux N, E, S, O et le zénith.',
  },
  {
    id: 'ascendant', layer: 'horizon', label: 'AS - DS', swatches: [{ color: SCENE_COLORS.horizonAngles, shape: 'line' }],
    text: 'Ascendant (Est) et Descendant (Ouest) : les deux points où l’horizon coupe l’écliptique.',
  },
  {
    id: 'midheaven', layer: 'horizon', label: 'MC - FC', swatches: [{ color: SCENE_COLORS.meridianAngles, shape: 'line' }],
    text: 'Milieu du Ciel et Fond du Ciel : les deux points où le méridien coupe l’écliptique.',
  },
  {
    id: 'meridian', layer: 'meridian', label: 'Méridien', swatches: [{ color: SCENE_COLORS.meridian, shape: 'line' }],
    text: 'Cercle du lieu qui passe par le zénith et les pôles célestes.',
  },
  {
    id: 'houses', layer: 'houses', label: 'Maisons',
    swatches: QUADRANT_COLORS.map((color, i): LegendSwatch => ({ color, shape: 'band', caption: QUADRANT_LABELS[i] })),
    text: 'Douze secteurs numérotés de l’écliptique, teintés par quadrant (trois maisons par teinte).',
  },
  {
    id: 'aspects', layer: 'aspects', label: 'Aspects',
    swatches: [
      { color: ASPECT_COLORS.harmonious, shape: 'line', caption: 'harmonique' },
      { color: ASPECT_COLORS.tense, shape: 'line', caption: 'tendu' },
    ],
    text: 'Cordes entre deux astres en aspect : épaisses quand l’orbe est serré, en pointillé pour les aspects mineurs. Les conjonctions ne sont pas tracées.',
  },
]

/** Entries of the layers that are on, or every entry when `all` is set (to offer the hidden layers). */
export function legendFor(layers: Layers, all = false): LegendEntry[] {
  return LEGEND.filter((entry) => all || layers[entry.layer])
}

/** Colours of the heliocentric view; the planet orbits take the colour of their planet. */
export const SOLAR_COLORS = { earthOrbit: '#4f9be0', sightLine: '#c9d4e6' } as const

/** Legend of the heliocentric view for the planets that are displayed. */
export function solarLegend(bodies: readonly string[]): LegendItem[] {
  const planets = PLANET_IDS.filter((id): id is Exclude<PlanetId, 'sun' | 'moon'> => id !== 'sun' && id !== 'moon' && bodies.includes(id))
  const items: LegendItem[] = [
    {
      id: 'orbits', label: 'Orbites',
      swatches: [
        { color: SOLAR_COLORS.earthOrbit, shape: 'line', caption: 'Terre' },
        ...planets.map((id): LegendSwatch => ({ color: BODIES[id].color, shape: 'line', caption: BODIES[id].glyph, glyph: true })),
      ],
      text: 'Ellipse décrite par chaque planète autour du Soleil, à l’échelle : une couleur par planète, la Terre en bleu.',
    },
  ]
  if (bodies.includes('moon')) {
    items.push({
      id: 'moon-orbit', label: 'Orbite de la Lune', swatches: [{ color: BODIES.moon.color, shape: 'line' }],
      text: 'Orbite de la Lune autour de la Terre ; sa distance est multipliée par 60, sinon elle toucherait la Terre.',
    })
  }
  items.push(
    {
      id: 'zodiac', label: 'Zodiaque', swatches: elementSwatches,
      text: 'Anneau des 12 signes, centré sur la Terre : le zodiaque est une direction, pas un lieu.',
    },
    {
      id: 'sight', label: 'Ligne de visée',
      swatches: [
        { color: SOLAR_COLORS.sightLine, shape: 'line', caption: 'directe' },
        { color: SOLAR_COLORS.sightLine, shape: 'dash', caption: 'rétrograde' },
      ],
      text: 'Droite de la Terre vers un astre, prolongée jusqu’au zodiaque, à la couleur de l’astre ; en pointillé quand l’astre rétrograde.',
    },
  )
  return items
}
