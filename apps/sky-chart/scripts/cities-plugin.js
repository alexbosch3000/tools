// Vite plugin serving `virtual:cities`: the birth place list, extracted at build time from GeoNames data.
import cities from 'all-the-cities'
import zoneCorrections from './city-zones.json' with { type: 'json' }

const MODULE_ID = 'virtual:cities'
const RESOLVED_ID = '\0' + MODULE_ID

// French-speaking countries and territories get every place of 1,000 inhabitants or more.
const FRANCOPHONE = new Set(['FR', 'BE', 'CH', 'LU', 'MC', 'GP', 'MQ', 'GF', 'RE', 'YT', 'PM', 'NC', 'PF', 'WF', 'BL', 'MF'])
const WORLD_MIN_POPULATION = 15000
const FRANCOPHONE_MIN_POPULATION = 1000

/** Human-readable subdivision: French department from the INSEE code, else an alphabetic admin code. */
function region(city) {
  // GeoNames gives no municipality code to the capital.
  if (city.country === 'FR' && city.featureCode === 'PPLC') return '75'
  if (city.country === 'FR' && /^\d[\dAB]\d{3}$/.test(city.muniSub ?? '')) return city.muniSub.slice(0, 2)
  return /^[A-Z]{2,3}$/.test(city.adminCode) ? city.adminCode : ''
}

/** Places offered by the birth form, most populous first, one per name, country and region (their `key`). */
export function selectCities() {
  const seen = new Set()
  const places = []
  const selected = cities
    .filter((c) => c.population >= WORLD_MIN_POPULATION
      || (FRANCOPHONE.has(c.country) && c.population >= FRANCOPHONE_MIN_POPULATION))
    .sort((a, b) => b.population - a.population)
  for (const c of selected) {
    const name = c.name.replace(/\s+/g, ' ').trim()
    const reg = region(c)
    const key = `${name}|${c.country}|${reg}`
    if (!name || seen.has(key)) continue
    seen.add(key)
    const [lon, lat] = c.loc.coordinates
    places.push({ key, name, country: c.country, region: reg, lat: Number(lat.toFixed(4)), lon: Number(lon.toFixed(4)) })
  }
  return places
}

/**
 * One line per place: `name<TAB>country<TAB>region<TAB>latitude<TAB>longitude`, then the time zone where the lookup
 * of the browser, whose boundaries are simplified, would give the one next door (scripts/city-zones.mjs).
 * A flat string parses much faster in the browser than the equivalent JSON array.
 */
export function buildCityList() {
  return selectCities().map(({ key, name, country, region, lat, lon }) => {
    const zone = zoneCorrections[key]
    return [name, country, region, lat.toFixed(4), lon.toFixed(4), ...(zone ? [zone] : [])].join('\t')
  }).join('\n')
}

export function citiesPlugin() {
  let cache
  return {
    name: 'sky-chart-cities',
    resolveId: (id) => (id === MODULE_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) return undefined
      cache ??= `export default ${JSON.stringify(buildCityList())}`
      return cache
    },
  }
}
