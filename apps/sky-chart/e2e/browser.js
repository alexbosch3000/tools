// Finds a Chrome or Chromium for the browser tests: CHROME_PATH, then an installed Chrome, then the Chromium of Playwright.
import { chromium } from 'playwright-core'

/** Software WebGL, for machines without a GPU. */
const SOFTWARE_WEBGL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
/** The application then shows a notice in place of its 3D views, which take most of the processor when drawn in software. */
const NO_WEBGL = ['--disable-3d-apis']

/** Null without a browser, except in CI, where GitHub's Ubuntu runners provide Chrome and a missing browser is an error. */
export async function launchBrowser({ webgl }) {
  const { CHROME_PATH, HTTPS_PROXY, CI } = process.env
  const options = { args: webgl ? SOFTWARE_WEBGL : NO_WEBGL, ...(HTTPS_PROXY ? { proxy: { server: HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } } : {}) }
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
