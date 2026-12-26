// Compares a running SkyChart site with the charts of Astrotheme and Astro.com and prints the report: `node e2e/compare-site.js [url]`.
// Exit codes: 0 every chart agrees, 1 at least one differs, 2 the comparison could not run (no browser, site unreachable, interface changed).
import { appendFileSync } from 'node:fs'
import { createServer } from 'vite'
import { launchBrowser } from './browser.js'
import { errorsOf, reportOf } from './report.js'

const url = process.argv[2] ?? 'https://alexbosch3000.github.io/tools/'

async function main() {
  // Vite loads the TypeScript modules the comparison shares with the unit tests.
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
  const browser = await launchBrowser({ webgl: false })
  try {
    if (!browser) throw new Error('No Chrome or Chromium found: set CHROME_PATH.')
    const { buildOf, compareSite } = await vite.ssrLoadModule('/e2e/siteComparison.js')
    const build = await buildOf(browser, url)
    const results = await compareSite(browser, url)
    const count = (itemsOf) => results.reduce((n, r) => n + itemsOf(r).length, 0)
    const errors = count(errorsOf)
    const report = `# SkyChart compared with Astrotheme and Astro.com\n\n${url}, build ${build}, ${new Date().toISOString()}: ${count((r) => r.judged)} values judged, ${errors} in error.\n\n${reportOf(results)}`
    console.log(report)
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report)
    return errors ? 1 : 0
  } finally {
    await browser?.close()
    await vite.close()
  }
}

main().then((code) => { process.exitCode = code }, (error) => {
  console.error(`The comparison could not run on ${url}: ${error.message}`)
  process.exitCode = 2
})
