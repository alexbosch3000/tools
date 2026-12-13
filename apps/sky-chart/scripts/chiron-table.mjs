// Builds src/astro/data/chiron.json from JPL Horizons: geocentric apparent ecliptic positions of Chiron every 10 days.
// Offline tool, not run by CI: `node scripts/chiron-table.mjs` (behind a proxy, add NODE_USE_ENV_PROXY=1).
// It also writes src/astro/fixtures/horizons-chiron.json, positions at instants between the table rows, to test the interpolation.
import { writeFileSync } from 'node:fs'

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
const STEP_DAYS = 10
const START = '1899-11-01'
const STOP = '2031-03-01'
const DAY = 86400000

/** Rows `[utcMs, longitude, latitude]` of an observer table: quantity 31 is the apparent position on the ecliptic of date. */
async function horizons(start, stop, step) {
  const params = new URLSearchParams({
    format: 'text', COMMAND: "'2060;'", OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'OBSERVER'", CENTER: "'500@399'",
    START_TIME: `'${start}'`, STOP_TIME: `'${stop}'`, STEP_SIZE: `'${step}'`, QUANTITIES: "'31'", ANG_FORMAT: "'DEG'",
    CSV_FORMAT: "'YES'", EXTRA_PREC: "'YES'", TIME_DIGITS: "'MINUTES'",
  })
  const response = await fetch(`${API}?${params}`)
  if (!response.ok) throw new Error(`Horizons answered ${response.status}`)
  const text = await response.text()
  const body = text.slice(text.indexOf('$$SOE') + 5, text.indexOf('$$EOE'))
  if (!body.trim()) throw new Error(`no ephemeris in the answer:\n${text.slice(0, 600)}`)
  return body.trim().split('\n').map((line) => {
    const [date, , , lon, lat] = line.split(',').map((s) => s.trim())
    return [Date.parse(`${date.replace(/(\d{4})-(\w{3})-(\d{2})/, '$2 $3 $1')} UTC`), Number(lon), Number(lat)]
  })
}

const rows = await horizons(START, STOP, `${STEP_DAYS} d`)
for (let i = 1; i < rows.length; i++) {
  if (rows[i][0] - rows[i - 1][0] !== STEP_DAYS * DAY) throw new Error(`irregular step at row ${i}`)
}

// Longitudes are unwrapped across 360 degrees, stored in units of 0.0001 degree, then as differences from row to row.
const UNIT = 1e4
let unwrapped = rows[0][1]
const lon = [Math.round(rows[0][1] * UNIT)]
const lat = [Math.round(rows[0][2] * UNIT)]
for (let i = 1; i < rows.length; i++) {
  let step = rows[i][1] - rows[i - 1][1]
  if (step > 180) step -= 360
  if (step < -180) step += 360
  const previous = Math.round(unwrapped * UNIT)
  unwrapped += step
  lon.push(Math.round(unwrapped * UNIT) - previous)
  lat.push(Math.round(rows[i][2] * UNIT) - Math.round(rows[i - 1][2] * UNIT))
}

writeFileSync('src/astro/data/chiron.json', `${JSON.stringify({
  source: 'JPL Horizons, 2060 Chiron, geocentric (500@399), quantity 31: apparent ecliptic longitude and latitude of date',
  generated: new Date().toISOString().slice(0, 10),
  startMs: rows[0][0],
  stepDays: STEP_DAYS,
  unit: 1 / UNIT,
  lon,
  lat,
})}\n`)

// Check points between the rows, at odd times, over the whole supported range.
const checks = []
for (const start of ['1900-02-14 07:13', '1931-07-03 21:47', '1962-12-21 03:05', '1982-09-03 04:03', '1999-04-27 16:39', '2030-11-09 11:58']) {
  const [row] = await horizons(start, new Date(Date.parse(`${start}Z`) + 60000).toISOString().slice(0, 16).replace('T', ' '), '1 m')
  checks.push({ utc: new Date(row[0]).toISOString(), lon: row[1], lat: row[2] })
}
writeFileSync('src/astro/fixtures/horizons-chiron.json', `${JSON.stringify(checks, null, 1)}\n`)
console.log(`${rows.length} rows from ${new Date(rows[0][0]).toISOString()} to ${new Date(rows.at(-1)[0]).toISOString()}`)
