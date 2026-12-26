// Finds a Chrome or Chromium for the browser tests: CHROME_PATH, then an installed Chrome, then the Chromium of Playwright.
import { chromium } from 'playwright-core'

/** Software WebGL, so that the tests run on machines without a GPU. */
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']

/** Null without a browser, except in CI, where GitHub's Ubuntu runners provide Chrome and a missing browser is an error. */
export async function launchBrowser() {
  const { CHROME_PATH, HTTPS_PROXY, CI } = process.env
  const options = { args: ARGS, ...(HTTPS_PROXY ? { proxy: { server: HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } } : {}) }
  const choices = [...(CHROME_PATH ? [{ executablePath: CHROME_PATH }] : []), { channel: 'chrome' }, {}]
  for (const choice of choices) {
    try {
      return await chromium.launch({ ...options, ...choice })
    } catch {
      // Try the next way to find a browser.
    }
  }
  if (CI) throw new Error('No Chrome or Chromium found: set CHROME_PATH.')
  return null
}
