// Reference tables of the tropical zodiac: signs, celestial bodies and points, aspects, rulerships.

/** Forces the text (non-emoji) presentation of a symbol such as ♈ or ♀. */
const text = (glyph: string) => `${glyph}︎`

export type Element = 'fire' | 'earth' | 'air' | 'water'
export type Modality = 'cardinal' | 'fixed' | 'mutable'

export const PLANET_IDS = [
  'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto',
] as const
export type PlanetId = (typeof PLANET_IDS)[number]

/** Small bodies, from tables rather than an analytical theory: see chiron.ts. */
export const MINOR_IDS = ['chiron'] as const
export type MinorId = (typeof MINOR_IDS)[number]

export const POINT_IDS = ['node', 'lilith', 'fortune'] as const
export type PointId = (typeof POINT_IDS)[number]

export type BodyId = PlanetId | MinorId | PointId
export const BODY_IDS: readonly BodyId[] = [...PLANET_IDS, ...MINOR_IDS, ...POINT_IDS]

export type BodyCategory = 'luminary' | 'personal' | 'social' | 'transpersonal' | 'minor' | 'point'

export interface SignInfo {
  id: string
  glyph: string
  name: string
  element: Element
  modality: Modality
  /** Modern ruler; `traditionalRuler` differs for Scorpio, Aquarius and Pisces. */
  ruler: PlanetId
  traditionalRuler: PlanetId
}

export const SIGNS: readonly SignInfo[] = [
  { id: 'aries', glyph: text('♈'), name: 'Bélier', element: 'fire', modality: 'cardinal', ruler: 'mars', traditionalRuler: 'mars' },
  { id: 'taurus', glyph: text('♉'), name: 'Taureau', element: 'earth', modality: 'fixed', ruler: 'venus', traditionalRuler: 'venus' },
  { id: 'gemini', glyph: text('♊'), name: 'Gémeaux', element: 'air', modality: 'mutable', ruler: 'mercury', traditionalRuler: 'mercury' },
  { id: 'cancer', glyph: text('♋'), name: 'Cancer', element: 'water', modality: 'cardinal', ruler: 'moon', traditionalRuler: 'moon' },
  { id: 'leo', glyph: text('♌'), name: 'Lion', element: 'fire', modality: 'fixed', ruler: 'sun', traditionalRuler: 'sun' },
  { id: 'virgo', glyph: text('♍'), name: 'Vierge', element: 'earth', modality: 'mutable', ruler: 'mercury', traditionalRuler: 'mercury' },
  { id: 'libra', glyph: text('♎'), name: 'Balance', element: 'air', modality: 'cardinal', ruler: 'venus', traditionalRuler: 'venus' },
  { id: 'scorpio', glyph: text('♏'), name: 'Scorpion', element: 'water', modality: 'fixed', ruler: 'pluto', traditionalRuler: 'mars' },
  { id: 'sagittarius', glyph: text('♐'), name: 'Sagittaire', element: 'fire', modality: 'mutable', ruler: 'jupiter', traditionalRuler: 'jupiter' },
  { id: 'capricorn', glyph: text('♑'), name: 'Capricorne', element: 'earth', modality: 'cardinal', ruler: 'saturn', traditionalRuler: 'saturn' },
  { id: 'aquarius', glyph: text('♒'), name: 'Verseau', element: 'air', modality: 'fixed', ruler: 'uranus', traditionalRuler: 'saturn' },
  { id: 'pisces', glyph: text('♓'), name: 'Poissons', element: 'water', modality: 'mutable', ruler: 'neptune', traditionalRuler: 'jupiter' },
]

export interface BodyInfo {
  id: BodyId
  glyph: string
  name: string
  color: string
  category: BodyCategory
}

export const BODIES: Readonly<Record<BodyId, BodyInfo>> = {
  sun: { id: 'sun', glyph: text('☉'), name: 'Soleil', color: '#f5c542', category: 'luminary' },
  moon: { id: 'moon', glyph: text('☽'), name: 'Lune', color: '#cfdcf0', category: 'luminary' },
  mercury: { id: 'mercury', glyph: text('☿'), name: 'Mercure', color: '#8fd1c4', category: 'personal' },
  venus: { id: 'venus', glyph: text('♀'), name: 'Vénus', color: '#f29bbd', category: 'personal' },
  mars: { id: 'mars', glyph: text('♂'), name: 'Mars', color: '#f07a62', category: 'personal' },
  jupiter: { id: 'jupiter', glyph: text('♃'), name: 'Jupiter', color: '#e3ad74', category: 'social' },
  saturn: { id: 'saturn', glyph: text('♄'), name: 'Saturne', color: '#c3ad8a', category: 'social' },
  uranus: { id: 'uranus', glyph: text('♅'), name: 'Uranus', color: '#6fd6ea', category: 'transpersonal' },
  neptune: { id: 'neptune', glyph: text('♆'), name: 'Neptune', color: '#7f9bff', category: 'transpersonal' },
  pluto: { id: 'pluto', glyph: text('♇'), name: 'Pluton', color: '#c98ae0', category: 'transpersonal' },
  chiron: { id: 'chiron', glyph: text('⚷'), name: 'Chiron', color: '#9ccc65', category: 'minor' },
  node: { id: 'node', glyph: text('☊'), name: 'Nœud Nord', color: '#a9b8cc', category: 'point' },
  lilith: { id: 'lilith', glyph: text('⚸'), name: 'Lilith', color: '#a78bc4', category: 'point' },
  fortune: { id: 'fortune', glyph: text('⊗'), name: 'Part de Fortune', color: '#e8d36b', category: 'point' },
}

export const CATEGORY_LABELS: Readonly<Record<BodyCategory, string>> = {
  luminary: 'Luminaires',
  personal: 'Planètes personnelles',
  social: 'Planètes sociales',
  transpersonal: 'Planètes transpersonnelles',
  minor: 'Petits corps',
  point: 'Points calculés',
}

/** Element hues, checked for colour-blind separation on the dark surface; always shown with a name or glyph. */
export const ELEMENTS: Readonly<Record<Element, { name: string; color: string }>> = {
  fire: { name: 'Feu', color: '#e5484d' },
  earth: { name: 'Terre', color: '#3fa98a' },
  air: { name: 'Air', color: '#c1951a' },
  water: { name: 'Eau', color: '#4a8fe8' },
}

export const MODALITIES: Readonly<Record<Modality, { name: string }>> = {
  cardinal: { name: 'Cardinal' },
  fixed: { name: 'Fixe' },
  mutable: { name: 'Mutable' },
}

export type AspectId =
  | 'conjunction' | 'opposition' | 'trine' | 'square' | 'sextile'
  | 'quincunx' | 'semisextile' | 'semisquare' | 'sesquiquadrate' | 'quintile' | 'biquintile'

export type AspectNature = 'neutral' | 'harmonious' | 'tense'

export interface AspectInfo {
  id: AspectId
  angle: number
  glyph: string
  name: string
  /** Default orb in degrees between two planets; luminaries and points adjust it, see aspects.ts. */
  orb: number
  major: boolean
  nature: AspectNature
}

export const ASPECTS: readonly AspectInfo[] = [
  { id: 'conjunction', angle: 0, glyph: text('☌'), name: 'Conjonction', orb: 8, major: true, nature: 'neutral' },
  { id: 'opposition', angle: 180, glyph: text('☍'), name: 'Opposition', orb: 8, major: true, nature: 'tense' },
  { id: 'trine', angle: 120, glyph: text('△'), name: 'Trigone', orb: 7, major: true, nature: 'harmonious' },
  { id: 'square', angle: 90, glyph: text('□'), name: 'Carré', orb: 7, major: true, nature: 'tense' },
  { id: 'sextile', angle: 60, glyph: text('⚹'), name: 'Sextile', orb: 5, major: true, nature: 'harmonious' },
  { id: 'quincunx', angle: 150, glyph: text('⚻'), name: 'Quinconce', orb: 3, major: false, nature: 'tense' },
  { id: 'semisextile', angle: 30, glyph: text('⚺'), name: 'Semi-sextile', orb: 2, major: false, nature: 'harmonious' },
  { id: 'semisquare', angle: 45, glyph: text('∠'), name: 'Semi-carré', orb: 2, major: false, nature: 'tense' },
  { id: 'sesquiquadrate', angle: 135, glyph: text('⚼'), name: 'Sesqui-carré', orb: 2, major: false, nature: 'tense' },
  { id: 'quintile', angle: 72, glyph: 'Q', name: 'Quintile', orb: 1.5, major: false, nature: 'harmonious' },
  { id: 'biquintile', angle: 144, glyph: 'bQ', name: 'Biquintile', orb: 1.5, major: false, nature: 'harmonious' },
]

export const ASPECT_COLORS: Readonly<Record<AspectNature, string>> = {
  neutral: '#e4b54e',
  harmonious: '#5fa8ef',
  tense: '#ef6b6b',
}

/** Exaltation sign index of the traditional planets; the fall is the opposite sign. */
export const EXALTATIONS: Readonly<Partial<Record<PlanetId, number>>> = {
  sun: 0, moon: 1, mercury: 5, venus: 11, mars: 9, jupiter: 3, saturn: 6,
}

export const HOUSE_SYSTEMS = ['placidus', 'koch', 'porphyry', 'regiomontanus', 'campanus', 'equal', 'wholeSign'] as const
export type HouseSystem = (typeof HOUSE_SYSTEMS)[number]

export const HOUSE_SYSTEM_LABELS: Readonly<Record<HouseSystem, string>> = {
  placidus: 'Placidus',
  koch: 'Koch',
  porphyry: 'Porphyre',
  regiomontanus: 'Regiomontanus',
  campanus: 'Campanus',
  equal: 'Maisons égales',
  wholeSign: 'Signes entiers',
}
