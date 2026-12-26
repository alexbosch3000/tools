// Generates scripts/city-zones.json: the cities whose time zone the light lookup of the browser gets wrong.
// Offline tool, not run by CI. The precise boundaries are too large to ship, so they are installed elsewhere:
//   npm install --prefix /tmp/geo-tz geo-tz@8.1.11
//   node scripts/city-zones.mjs /tmp/geo-tz > scripts/city-zones.json
import { createRequire } from 'node:module'
import { join } from 'node:path'
import lookup from '@photostructure/tz-lookup'
import { selectCities } from './cities-plugin.js'

const { find } = createRequire(join(process.argv[2], 'package.json'))('geo-tz/all')

// The coordinates of this Kenyan town fall on the Ethiopian side of the border that runs through it.
const KEEP_LOOKUP = new Set(['Moyale|KE|'])

const corrections = {}
for (const { key, lat, lon } of selectCities()) {
  const precise = find(lat, lon)
  if (precise.length && !precise.includes(lookup(lat, lon)) && !KEEP_LOOKUP.has(key)) corrections[key] = precise[0]
}
console.log(JSON.stringify(corrections, null, 1))
