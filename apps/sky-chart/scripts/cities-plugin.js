// Vite plugin serving `virtual:cities`: the birth place list, extracted at build time from GeoNames data.
import cities from 'all-the-cities'

const MODULE_ID = 'virtual:cities'
const RESOLVED_ID = '\0' + MODULE_ID

// French-speaking countries and territories get every place of 1,000 inhabitants or more.
const FRANCOPHONE = new Set(['FR', 'BE', 'CH', 'LU', 'MC', 'GP', 'MQ', 'GF', 'RE', 'YT', 'PM', 'NC', 'PF', 'WF', 'BL', 'MF'])
const WORLD_MIN_POPULATION = 15000
const FRANCOPHONE_MIN_POPULATION = 1000

/** Human-readable subdivision: French department from the INSEE code, else an alphabetic admin code. */
function region(city) {
  if (city.country === 'FR' && /^\d[\dAB]\d{3}$/.test(city.muniSub ?? '')) return city.muniSub.slice(0, 2)
  return /^[A-Z]{2,3}$/.test(city.adminCode) ? city.adminCode : ''
}

/**
 * One line per place, most populous first: `name<TAB>country<TAB>region<TAB>latitude<TAB>longitude`.
 * A flat string parses much faster in the browser than the equivalent JSON array.
 */
export function buildCityList() {
  const seen = new Set()
  const lines = []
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
    lines.push([name, c.country, reg, lat.toFixed(4), lon.toFixed(4)].join('\t'))
  }
  return lines.join('\n')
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
