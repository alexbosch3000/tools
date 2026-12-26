// Birth place search over the bundled GeoNames list, French exonyms and typed coordinates.

export interface PlaceEntry {
  name: string
  /** ISO 3166-1 alpha-2 country code. */
  country: string
  /** French department number, or an alphabetic state or province code, or empty. */
  region: string
  lat: number
  lon: number
  /** Time zone, given only where the lookup by coordinates would be wrong. */
  zone?: string
  /** Position in the list, which is sorted by decreasing population. */
  rank: number
}

/** Parses the tab-separated list produced by scripts/cities-plugin.js. */
export function parsePlaces(data: string): PlaceEntry[] {
  const result: PlaceEntry[] = []
  for (const line of data.split('\n')) {
    const [name, country, region, lat, lon, zone] = line.split('\t')
    if (!name || lat === undefined || lon === undefined) continue
    result.push({ name, country, region, lat: Number(lat), lon: Number(lon), zone, rank: result.length })
  }
  return result
}

/** Lower case, without accents, punctuation reduced to spaces, "st" and "ste" spelled out. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[''`.\-_/(),]/g, ' ')
    .replace(/\bste\b/g, 'sainte')
    .replace(/\bst\b/g, 'saint')
    .replace(/\s+/g, ' ')
    .trim()
}

/** French names of foreign cities, to the name used by GeoNames. */
export const FRENCH_EXONYMS: Readonly<Record<string, string>> = {
  'londres': 'London', 'bruxelles': 'Brussels', 'geneve': 'Genève', 'bale': 'Basel', 'zurich': 'Zürich',
  'anvers': 'Antwerpen', 'gand': 'Gent', 'bruges': 'Brugge', 'la haye': 'The Hague', 'moscou': 'Moscow',
  'saint petersbourg': 'Saint Petersburg', 'varsovie': 'Warsaw', 'cracovie': 'Kraków', 'vienne autriche': 'Vienna',
  'lisbonne': 'Lisbon', 'venise': 'Venice', 'naples': 'Naples', 'florence': 'Florence', 'genes': 'Genoa',
  'turin': 'Turin', 'milan': 'Milan', 'rome': 'Rome', 'athenes': 'Athens', 'le caire': 'Cairo',
  'alger': 'Algiers', 'copenhague': 'Copenhagen', 'edimbourg': 'Edinburgh', 'bucarest': 'Bucharest',
  'francfort': 'Frankfurt am Main', 'cologne': 'Köln', 'hambourg': 'Hamburg', 'munich': 'Munich',
  'aix la chapelle': 'Aachen', 'treves': 'Trier', 'mayence': 'Mainz', 'coblence': 'Koblenz',
  'sarrebruck': 'Saarbrücken', 'barcelone': 'Barcelona', 'seville': 'Sevilla', 'la nouvelle orleans': 'New Orleans',
  'mexico': 'Mexico City', 'pekin': 'Beijing', 'canton': 'Guangzhou', 'le cap': 'Cape Town', 'bombay': 'Mumbai',
  'calcutta': 'Kolkata', 'la havane': 'Havana', 'jerusalem': 'Jerusalem', 'beyrouth': 'Beirut', 'damas': 'Damascus',
  'teheran': 'Tehran', 'bagdad': 'Baghdad', 'singapour': 'Singapore', 'djakarta': 'Jakarta', 'hanoi': 'Hanoi',
  'saigon': 'Ho Chi Minh City', 'ho chi minh ville': 'Ho Chi Minh City', 'tananarive': 'Antananarivo',
  'marrakech': 'Marrakesh', 'fes': 'Fès', 'bogota': 'Bogotá', 'sao paulo': 'São Paulo', 'new york': 'New York City',
  'nouvelle york': 'New York City', 'kiev': 'Kyiv', 'prague': 'Prague', 'stockholm': 'Stockholm',
  'tokyo': 'Tokyo', 'istanbul': 'Istanbul', 'constantinople': 'Istanbul', 'thessalonique': 'Thessaloníki',
  'belgrade': 'Belgrade', 'dublin': 'Dublin', 'pnom penh': 'Phnom Penh', 'phnom penh': 'Phnom Penh',
}

export interface PlaceMatch {
  place: PlaceEntry
  score: number
}

/**
 * Ranks places for a query: exact name first, then names starting with the query, then names containing
 * it; population breaks ties. A query such as "Paris 75" or "Springfield US" narrows by region or country.
 */
export function searchPlaces(places: readonly PlaceEntry[], query: string, limit = 12): PlaceEntry[] {
  const q = normalize(query)
  if (q.length < 2) return []
  const variants: { text: string; filter: string | null }[] = []
  const add = (text: string, filter: string | null) => {
    variants.push({ text, filter })
    const exonym = FRENCH_EXONYMS[text]
    if (exonym) variants.push({ text: normalize(exonym), filter })
  }
  add(q, null)
  const words = q.split(' ')
  if (words.length > 1) add(words.slice(0, -1).join(' '), words[words.length - 1])

  const matches: PlaceMatch[] = []
  for (const place of places) {
    const name = normalize(place.name)
    let score = -1
    for (const { text, filter } of variants) {
      if (filter !== null && normalize(place.region) !== filter && place.country.toLowerCase() !== filter) continue
      if (name === text) score = Math.max(score, 3)
      else if (name.startsWith(text)) score = Math.max(score, 2)
      else if (text.length >= 3 && name.includes(text)) score = Math.max(score, 1)
    }
    if (score >= 0) matches.push({ place, score })
  }
  matches.sort((a, b) => b.score - a.score || a.place.rank - b.place.rank)
  return matches.slice(0, limit).map((m) => m.place)
}

/**
 * Reads coordinates typed as decimals ("48.85, 2.35", "-33.87 151.21") or degrees and minutes
 * ("48°51'N 2°21'E", "48 51 N, 2 21 E"). Returns null when the text is not coordinates.
 */
export function parseCoordinates(text: string): { lat: number; lon: number } | null {
  const t = text.trim().toUpperCase().replace(/,/g, ' ').replace(/\s+/g, ' ')
  const decimal = /^([+-]?\d{1,2}(?:\.\d+)?) ([+-]?\d{1,3}(?:\.\d+)?)$/.exec(t)
  if (decimal) return validCoordinates(Number(decimal[1]), Number(decimal[2]))
  const dms = /^(\d{1,2})[°\s](?:(\d{1,2})['’\s]?)?(?:(\d{1,2}(?:\.\d+)?)["\s]?)?\s?([NS])\s?(\d{1,3})[°\s](?:(\d{1,2})['’\s]?)?(?:(\d{1,2}(?:\.\d+)?)["\s]?)?\s?([EOW])$/.exec(t)
  if (!dms) return null
  const value = (d: string, m?: string, s?: string) => Number(d) + Number(m ?? 0) / 60 + Number(s ?? 0) / 3600
  const lat = value(dms[1], dms[2], dms[3]) * (dms[4] === 'S' ? -1 : 1)
  const lon = value(dms[5], dms[6], dms[7]) * (dms[8] === 'E' ? 1 : -1)
  return validCoordinates(lat, lon)
}

function validCoordinates(lat: number, lon: number): { lat: number; lon: number } | null {
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null
}

const countryNames = new Intl.DisplayNames(['fr'], { type: 'region' })

export function countryName(code: string): string {
  try {
    return countryNames.of(code) ?? code
  } catch {
    return code
  }
}

/** "Montluçon (03), France", "Springfield (MO), États-Unis". */
export function placeLabel(place: Pick<PlaceEntry, 'name' | 'country' | 'region'>): string {
  const region = place.region && place.region !== place.country ? ` (${place.region})` : ''
  return `${place.name}${region}, ${countryName(place.country)}`
}
