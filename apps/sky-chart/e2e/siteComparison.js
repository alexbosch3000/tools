// Replays the reference charts on a running SkyChart site, from the birth form to the JSON export, and compares each one with Astrotheme or Astro.com.
import astrodienst from '../src/astro/fixtures/astrodienst.json'
import astrotheme from '../src/astro/fixtures/astrotheme.json'
import { compareBirth, compareWithAstrodienst, compareWithAstrotheme, SITE_SETTINGS } from '../src/astro/fixtures/compare'
import { formatOffset } from '../src/astro/time'

/** What to type and what to choose in the list of places; SkyChart does not have the junction of New Jersey. */
const PLACES = {
  'lyon-1987': ['Lyon', 'Lyon (69), France'],
  'brest-1962': ['Brest', 'Brest (29), France'],
  'rome-1975': ['Rome', 'Rome, Italie'],
  'buenos-aires-1994': ['Buenos Aires', 'Buenos Aires, Argentine'],
  'tromso-1990': ['Tromsø', 'Tromsø, Norvège'],
  'strasbourg-1905': ['Strasbourg', 'Strasbourg (67), France'],
  'lyon-1940': ['Lyon', 'Lyon (69), France'],
  'stockholm-1945': ['Stockholm', 'Stockholm, Suède'],
}

/**
 * Two ways to enter a birth, and what each one proves:
 *   coordinates   the coordinates and the offset of the reference site are typed: every value must agree;
 *   place         the city is chosen in the list, as a user does: the instant and the bodies must agree. Two lists do
 *                 not put a city at the same point, so the angles and what follows from them are measured, not judged.
 */
export const ENTRIES = ['coordinates', 'place']
const PLACE_FREE = ['birth', 'positions', 'motion']

const TIMEOUT = 20000

/** Local time minus UTC, as the reference site applied it. */
const offsetOf = ({ request, utc }) => (Date.parse(`${request.date}T${request.time}Z`) - Date.parse(utc)) / 60000

async function choosePlace(page, typed, label) {
  await page.fill('#birth-place', typed)
  const option = page.getByRole('option').filter({ has: page.getByText(label, { exact: true }) })
  await option.click()
}

async function fillBirth(page, chart, entry) {
  const { date, time, zone } = chart.request
  await page.getByRole('button', { name: 'Nouveau thème', exact: true }).click()
  await page.fill('#birth-date', date)
  await page.fill('#birth-time', time)
  const place = PLACES[chart.id]
  if (entry === 'place' && place) {
    await choosePlace(page, ...place)
  } else {
    await page.fill('#birth-place', `${chart.lat}, ${chart.lon}`)
    await page.getByRole('option').filter({ hasText: 'position saisie' }).click()
  }
  if (entry === 'place') {
    // The zone is looked up after the choice of the place. A wrong one shows in the comparison of the instants.
    await page.waitForFunction((expected) => document.querySelector('#birth-zone')?.value === expected, zone, { timeout: 3000 }).catch(() => {})
    const notice = page.getByRole('button', { name: /^Utiliser UTC/ })
    if (await notice.count()) await notice.click()
  } else {
    await page.getByRole('radio', { name: 'Décalage manuel' }).click()
    await page.fill('#birth-offset', formatOffset(offsetOf(chart)).slice(3))
  }
  await page.getByRole('button', { name: 'Calculer le thème' }).click()
}

async function applySettings(page, settings) {
  await page.getByRole('button', { name: 'Réglages', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Réglages' })
  await dialog.locator('#house-system').selectOption(settings.houseSystem)
  await dialog.locator('#node-type').selectOption(settings.nodeType)
  await dialog.locator('#lilith-type').selectOption(settings.lilithType)
  await dialog.locator('#orb-set').selectOption(settings.orbSet)
  for (const box of await dialog.getByRole('group', { name: 'Aspects', exact: true }).getByRole('checkbox').all()) await box.check()
  await dialog.locator('footer').getByRole('button', { name: 'Fermer' }).click()
}

async function readExport(page) {
  await page.getByRole('button', { name: 'Exporter', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Exporter le thème' })
  await dialog.getByRole('radio', { name: /^JSON/ }).click()
  const data = JSON.parse(await dialog.locator('#export-preview').inputValue())
  await dialog.locator('footer').getByRole('button', { name: 'Fermer' }).click()
  return data
}

/** Export of every chart with the same settings, by chart id. */
async function exportCharts(browser, url, { charts, settings, entry }) {
  const context = await browser.newContext({ locale: 'fr-FR', viewport: { width: 1280, height: 900 } })
  /** What went wrong in the page, to explain a step that times out. */
  const problems = []
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(TIMEOUT)
    page.on('pageerror', (e) => problems.push(e.message))
    page.on('requestfailed', (r) => problems.push(`${r.url()} ${r.failure()?.errorText}`))
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.url()} HTTP ${r.status()}`) })
    await page.goto(url)
    await page.getByRole('button', { name: 'Voir un exemple' }).click()
    await applySettings(page, settings)
    const exports = new Map()
    for (const chart of charts) {
      await fillBirth(page, chart, entry)
      exports.set(chart.id, await readExport(page))
    }
    if (problems.length) throw new Error('the page reported errors')
    return exports
  } catch (error) {
    throw new Error(`${error.message}\nEntry by ${entry}, orbs of ${settings.orbSet}. Reported by the page: ${problems.join('; ') || 'nothing'}`, { cause: error })
  } finally {
    await context.close()
  }
}

/** The part of an export the comparison reads, shaped like a computed chart. */
function chartOf(data) {
  const angle = (id) => data.angles.find((x) => x.id === id).position.longitude
  return {
    houses: { system: data.settings.housesUsed, cusps: data.houses.map((h) => h.cusp.longitude), asc: angle('asc'), mc: angle('mc') },
    points: Object.fromEntries(data.points.map((p) => [p.id, {
      lon: p.position.longitude, lat: p.latitude, dec: p.declination, speed: p.speed, house: p.house, retrograde: p.retrograde,
    }])),
    aspects: data.aspects.map((x) => ({ a: x.a, b: x.b, type: x.aspect, orb: x.orb, applying: x.applying === null ? null : x.applying === 'applying' })),
  }
}

/** Address of the main script, whose name carries the hash of the build: it tells which version was compared. */
export async function buildOf(browser, url) {
  const page = await browser.newPage()
  try {
    const response = await page.goto(url, { timeout: TIMEOUT })
    if (!response.ok()) throw new Error(`HTTP ${response.status()}`)
    return await page.locator('script[type=module][src]').last().evaluate((script) => new URL(script.src).pathname)
  } finally {
    await page.close()
  }
}

const birthOf = ({ birth }) => ({ utc: birth.utc, lat: birth.place.latitude, lon: birth.place.longitude })

/**
 * One result per chart and way to enter it: `{ site, id, entry, judged, measured, accepted }`, where `judged` are the
 * checks that must pass and `measured` those that follow the coordinates of the city. `ids` limits the charts replayed.
 */
export async function compareSite(browser, url, ids = null) {
  const [themes, sheets] = [astrotheme, astrodienst].map((charts) => charts.filter((c) => !ids || ids.includes(c.id)))
  const results = []
  // One entry after the other: three pages at a time leave each one enough processor on a small CI machine.
  for (const entry of ENTRIES) {
    const [theme, meanNode, trueNode] = await Promise.all([
      exportCharts(browser, url, { charts: themes, settings: SITE_SETTINGS.astrotheme, entry }),
      exportCharts(browser, url, { charts: sheets, settings: SITE_SETTINGS.astrodienst, entry }),
      exportCharts(browser, url, { charts: sheets, settings: SITE_SETTINGS.astrodienstTrueNode, entry }),
    ])
    const resultOf = (site, ref, data, comparison) => {
      const checks = [...compareBirth(ref, birthOf(data)), ...comparison.checks]
      const isJudged = (c) => entry === 'coordinates' || PLACE_FREE.includes(c.group)
      return { site, id: ref.id, entry, judged: checks.filter(isJudged), measured: checks.filter((c) => !isJudged(c)), accepted: comparison.accepted }
    }
    results.push(
      ...themes.map((ref) => resultOf('Astrotheme', ref, theme.get(ref.id), compareWithAstrotheme(ref, chartOf(theme.get(ref.id))))),
      ...sheets.map((ref) => resultOf('Astro.com', ref, meanNode.get(ref.id),
        compareWithAstrodienst(ref, chartOf(meanNode.get(ref.id)), chartOf(trueNode.get(ref.id))))),
    )
  }
  return results
}
