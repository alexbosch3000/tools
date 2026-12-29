// Checks in a real browser that the playback controls stay on screen, next to the animated picture, on every size of screen.
// Runs with `make test`, skipped without a browser (see browser.js). WebGL is off: the notice shown instead keeps the size of the scene.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer } from 'vite'
import { launchBrowser } from './browser'

const SCREENS = {
  phone: { width: 390, height: 844 },
  'phone held sideways': { width: 844, height: 390 },
  tablet: { width: 820, height: 1180 },
  laptop: { width: 1280, height: 720 },
  desktop: { width: 1440, height: 900 },
  'desktop with a wide font': { width: 1440, height: 900 },
}
/** Widens every text as a wide system font does, whatever the fonts installed: the bar then needs one more line. */
const WIDE_FONT = '* { letter-spacing: 0.06em; }'
/** Animated picture of the views under which the bar is attached; null when it runs along the bottom of the screen. */
const VIEWS = {
  'Explorer en 3D': '.scene',
  'Carte du ciel': '.chart-view .wheel',
  Aspects: '.chart-view .wheel',
  'Système solaire': '.scene',
  Analyse: null,
  Dominantes: null,
  Évolution: null,
}

/** Scrolls to a fraction of the page, then tells whether the play button is entirely visible and not covered. */
const playReachable = (page, fraction) => page.evaluate((part) => {
  window.scrollTo(0, part * (document.documentElement.scrollHeight - window.innerHeight))
  const button = document.querySelector('.timebar__play')
  const box = button.getBoundingClientRect()
  const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
  return box.top >= 0 && box.bottom <= window.innerHeight && button.contains(top)
}, fraction)

/** Brings the top of the picture to the top of the screen, then measures it with the bar. */
const pictureAndBar = (page, selector) => page.evaluate((picture) => {
  window.scrollTo(0, 0)
  window.scrollTo(0, document.querySelector(picture).getBoundingClientRect().top)
  const bar = document.querySelector('.timebar').getBoundingClientRect()
  const box = document.querySelector(picture).getBoundingClientRect()
  return { gap: bar.top - box.bottom, barBottom: bar.bottom, screen: window.innerHeight }
}, selector)

describe('time bar', () => {
  let server
  let browser
  const pages = {}

  beforeAll(async () => {
    browser = await launchBrowser({ webgl: false })
    if (!browser) return
    server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' })
    await server.listen()
    await Promise.all(Object.entries(SCREENS).map(async ([name, viewport]) => {
      const page = await browser.newPage({ viewport })
      await page.goto(server.resolvedUrls.local[0])
      await page.getByRole('button', { name: 'Voir un exemple' }).click()
      if (name.endsWith('wide font')) await page.addStyleTag({ content: WIDE_FONT })
      pages[name] = page
    }))
  }, 120000)

  afterAll(async () => {
    await browser?.close()
    await server?.close()
  })

  const open = (page, view) => page.locator('.tabs__tab', { hasText: view }).click()

  it.for(Object.keys(SCREENS))('keeps the play button on screen wherever the page is scrolled (%s)', async (screen, context) => {
    const page = pages[screen]
    if (!page) return context.skip()
    for (const view of Object.keys(VIEWS)) {
      await open(page, view)
      for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
        expect(await playReachable(page, fraction), `${view}, scrolled to ${fraction * 100} %`).toBe(true)
      }
    }
  }, 30000)

  it.for(Object.keys(SCREENS))('fits on the screen together with the picture it is attached under (%s)', async (screen, context) => {
    const page = pages[screen]
    if (!page) return context.skip()
    for (const [view, picture] of Object.entries(VIEWS)) {
      if (!picture) continue
      await open(page, view)
      const { gap, barBottom, screen: height } = await pictureAndBar(page, picture)
      expect(Math.abs(gap), `${view}: space between the picture and the bar`).toBeLessThan(12)
      expect(barBottom, `${view}: bottom of the bar`).toBeLessThanOrEqual(height + 1)
    }
  }, 30000)

  it.for(Object.keys(SCREENS))('keeps its height whatever the moment displayed (%s)', async (screen, context) => {
    const page = pages[screen]
    if (!page) return context.skip()
    await open(page, 'Carte du ciel')
    const heights = new Set()
    const bar = page.locator('.timebar')
    const measure = async () => heights.add(await bar.evaluate((e) => Math.round(e.getBoundingClientRect().height)))
    await measure()
    for (const [unit, steps] of [['hour', 11], ['week', 3], ['month', 9], ['year', 12]]) {
      await page.locator('#step-unit').selectOption(unit)
      for (let i = 0; i < steps; i += 1) await page.locator('.timebar').getByRole('button', { name: /^Avancer/ }).evaluate((b) => b.click())
      await measure()
    }
    expect([...heights]).toHaveLength(1)
    await page.keyboard.press('Home')
  }, 30000)

  it('plays and pauses, and unfolds the secondary controls of a small screen', async (context) => {
    const page = pages.phone
    if (!page) return context.skip()
    await open(page, 'Explorer en 3D')
    const bar = page.locator('.timebar')
    const date = bar.locator('.timebar__date')
    const before = await date.textContent()
    await bar.getByRole('button', { name: 'Lecture', exact: true }).click()
    await expect.poll(() => date.textContent()).not.toBe(before)
    await bar.getByRole('button', { name: 'Pause', exact: true }).click()
    const paused = await date.textContent()
    await page.waitForTimeout(300)
    expect(await date.textContent()).toBe(paused)

    expect(await bar.locator('#goto-date').isVisible()).toBe(false)
    await bar.getByRole('button', { name: 'Options' }).click()
    expect(await bar.locator('#goto-date').isVisible()).toBe(true)
    await bar.getByRole('button', { name: 'Naissance' }).click()
    expect(await date.textContent()).toBe(before)
  }, 30000)
})
