// Renders the 3D sphere in a real browser and checks that each construction step draws the layers its legend announces.
// Runs with `make test`, skipped without a browser (see browser.js).
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer } from 'vite'
import { ASPECT_COLORS, ELEMENTS } from '../src/astro/zodiac'
import { SCENE_COLORS } from '../src/content/legend'
import { launchBrowser } from './browser'

const STEPS = ['Astres', 'Zodiaque', 'Angles', 'Maisons', 'Aspects']
const COLORS = { fire: ELEMENTS.fire.color, meridian: SCENE_COLORS.meridian, tense: ASPECT_COLORS.tense, equator: SCENE_COLORS.equator }

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** Pixels of a PNG close to each colour (within 30 on the RGB scale), counted in a blank page of the browser. */
async function countColors(page, png, colors) {
  return page.evaluate(async ({ src, targets }) => {
    const image = new Image()
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
    const counts = {}
    for (const [name, [r, g, b]] of Object.entries(targets)) {
      let n = 0
      for (let i = 0; i < data.length; i += 4) {
        const dr = data[i] - r
        const dg = data[i + 1] - g
        const db = data[i + 2] - b
        if (dr * dr + dg * dg + db * db < 900) n++
      }
      counts[name] = n
    }
    return counts
  }, { src: `data:image/png;base64,${png.toString('base64')}`, targets: Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, rgb(v)])) })
}

describe('3D rendering of the construction steps', () => {
  let server
  let browser
  /** Colour counts per step, in the order of STEPS. */
  const counts = []

  beforeAll(async () => {
    browser = await launchBrowser({ webgl: true })
    if (!browser) return
    server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' })
    await server.listen()
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(server.resolvedUrls.local[0])
    await page.getByRole('button', { name: 'Voir un exemple' }).click()
    const blank = await browser.newPage()
    for (const step of STEPS) {
      await page.locator('.stepper button', { hasText: step }).click()
      await page.waitForTimeout(700)
      counts.push(await countColors(blank, await page.locator('.scene__canvas').screenshot(), COLORS))
    }
    if (errors.length) throw new Error(`page errors: ${errors.join('; ')}`)
  }, 120000)

  afterAll(async () => {
    await browser?.close()
    await server?.close()
  })

  const [stars, zodiac, angles, houses, aspects] = [0, 1, 2, 3, 4]

  it('draws the celestial equator from the first step', (context) => {
    if (!browser) return context.skip()
    expect(counts[stars].equator).toBeGreaterThan(300)
  })

  it('draws the ring of signs, coloured by element, from step 2 only', (context) => {
    if (!browser) return context.skip()
    expect(counts[zodiac].fire).toBeGreaterThan(150)
    expect(counts[zodiac].fire).toBeGreaterThan(4 * counts[stars].fire)
  })

  it('adds the meridian at step 3', (context) => {
    if (!browser) return context.skip()
    expect(counts[angles].meridian).toBeGreaterThan(counts[zodiac].meridian + 150)
  })

  it('adds the tense aspect chords at step 5', (context) => {
    if (!browser) return context.skip()
    expect(counts[aspects].tense).toBeGreaterThan(counts[houses].tense + 50)
  })
})
