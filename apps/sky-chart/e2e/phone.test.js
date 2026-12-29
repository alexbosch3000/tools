// Checks in a real browser that no view is wider than the screen of a phone, which would let the whole page slide sideways.
// Runs with `make test`, skipped without a browser (see browser.js). WebGL is on: the legends only exist with the 3D scenes.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer } from 'vite'
import { launchBrowser } from './browser'

const VIEWS = ['Explorer en 3D', 'Carte du ciel', 'Aspects', 'Système solaire', 'Analyse', 'Dominantes', 'Évolution', 'Apprendre']
/** 390 and 360 px are the usual widths; 320 px is the smallest one a page must fit (WCAG 1.4.10, reflow). */
const WIDTHS = [390, 360, 320]
/** Text spacing a page must support (WCAG 1.4.12); it also stands for a wide system font, whatever the fonts installed. */
const WIDE_TEXT = '* { letter-spacing: 0.12em; }'

describe('width of the views on a phone', () => {
  let server
  let browser
  let page

  beforeAll(async () => {
    browser = await launchBrowser({ webgl: true })
    if (!browser) return
    server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' })
    await server.listen()
    page = await browser.newPage({ viewport: { width: WIDTHS[0], height: 844 } })
    await page.goto(server.resolvedUrls.local[0])
    await page.getByRole('button', { name: 'Voir un exemple' }).click()
  }, 120000)

  afterAll(async () => {
    await browser?.close()
    await server?.close()
  })

  /** Pixels by which the page exceeds the screen, per width. */
  const excess = async () => {
    const result = {}
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 844 })
      result[width] = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    }
    return result
  }

  it.for(VIEWS)('fits in the screen: %s', async (view, context) => {
    if (!page) return context.skip()
    await page.locator('.tabs__tab', { hasText: view }).click()
    await page.locator('.main details').evaluateAll((all) => all.forEach((e) => { e.open = true }))
    const none = Object.fromEntries(WIDTHS.map((width) => [width, 0]))
    expect(await excess()).toEqual(none)
    const style = await page.addStyleTag({ content: WIDE_TEXT })
    expect(await excess(), 'with wide text').toEqual(none)
    await style.evaluate((element) => element.remove())
  }, 30000)

  it('keeps the map of traits readable on the narrowest screen', async (context) => {
    if (!page) return context.skip()
    await page.setViewportSize({ width: 320, height: 844 })
    await page.locator('.tabs__tab', { hasText: 'Analyse' }).click()
    const { size, overflowing } = await page.locator('.trait-map__drawing').evaluate((svg) => ({
      size: Number.parseFloat(getComputedStyle(svg).fontSize) * (svg.getBoundingClientRect().width / svg.viewBox.baseVal.width),
      overflowing: [...svg.querySelectorAll('.trait-map__trait')].filter((trait) => {
        const [box, name] = ['rect', 'text'].map((tag) => trait.querySelector(tag).getBoundingClientRect())
        return name.left < box.left || name.right > box.right
      }).map((trait) => trait.textContent),
    }))
    expect(size).toBeGreaterThan(11)
    expect(overflowing).toEqual([])
  }, 30000)

  it('leaves room for the explanation of the aspects', async (context) => {
    if (!page) return context.skip()
    await page.setViewportSize({ width: 360, height: 844 })
    await page.locator('.tabs__tab', { hasText: 'Analyse' }).click()
    const widths = await page.locator('.aspect-list li > .muted').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().width))
    expect(widths.length).toBeGreaterThan(0)
    expect(Math.min(...widths)).toBeGreaterThan(180)
  }, 30000)
})
