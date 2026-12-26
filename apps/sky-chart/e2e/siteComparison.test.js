// Replays two reference charts through the interface of the current code, so that `make compare-site` keeps working on the next published site.
// Runs with `make test`, skipped without a browser (see browser.js). The unit tests compare the values of the 14 charts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer } from 'vite'
import { launchBrowser } from './browser'
import { errorsOf, reportOf } from './report'
import { compareSite, ENTRIES } from './siteComparison'

/** Every branch of the form: a city whose legal time needs the notice, known to both sites, and a place typed by its coordinates. */
const CHARTS = ['lyon-1940', 'new-jersey-2021']

describe('comparison of a running site with Astrotheme and Astro.com', () => {
  let server
  let browser
  let results

  beforeAll(async () => {
    browser = await launchBrowser({ webgl: false })
    if (!browser) return
    server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' })
    await server.listen()
    results = await compareSite(browser, server.resolvedUrls.local[0], CHARTS)
  }, 120000)

  afterAll(async () => {
    await browser?.close()
    await server?.close()
  })

  it.each(ENTRIES)('finds the charts in agreement, entered by %s', (entry, context) => {
    if (!browser) return context.skip()
    const entered = results.filter((r) => r.entry === entry)
    expect(entered.map((r) => `${r.site} ${r.id}`)).toEqual(['Astrotheme new-jersey-2021', 'Astrotheme lyon-1940', 'Astro.com lyon-1940'])
    expect(entered.flatMap((r) => errorsOf(r).map((c) => c.error))).toEqual([])
  })

  it('names in the report a value that differs', (context) => {
    if (!browser) return context.skip()
    const [first, ...others] = results
    const error = { group: 'houses', item: 'house of sun', gap: null, error: 'house of sun: 9 instead of 10' }
    const report = reportOf([{ ...first, judged: [...first.judged, error] }, ...others])
    expect(report).toContain('| 1 in error |')
    expect(report).toContain(`- ${first.site}, ${first.id}: (${first.entry}) house of sun: 9 instead of 10`)
  })
})
