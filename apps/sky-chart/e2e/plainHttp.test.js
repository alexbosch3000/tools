// Checks in a real browser that charts are saved and texts copied on a page served over plain HTTP, as on a NAS: outside
// HTTPS and localhost, browsers provide neither `crypto.randomUUID` nor `navigator.clipboard`.
// Runs with `make test`, skipped without a browser (see browser.js).
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer } from 'vite'
import { launchBrowser } from './browser'

const HOST = 'sky-chart.test'

describe('page served over plain HTTP', () => {
  let server
  let browser
  let page
  const errors = []

  beforeAll(async () => {
    browser = await launchBrowser({ webgl: false })
    if (!browser) return
    server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' })
    await server.listen()
    const { port } = new URL(server.resolvedUrls.local[0])
    page = await browser.newPage()
    page.on('pageerror', (error) => errors.push(error.message))
    // The browser believes it visits another host than localhost; the requests are answered by the local server.
    await page.route(`http://${HOST}/**`, async (route) => {
      const { pathname, search } = new URL(route.request().url())
      const response = await fetch(`http://localhost:${port}${pathname}${search}`)
      await route.fulfill({
        status: response.status, contentType: response.headers.get('content-type') ?? undefined, body: Buffer.from(await response.arrayBuffer()),
      })
    })
    await page.goto(`http://${HOST}/`)
    await page.getByRole('button', { name: 'Voir un exemple' }).click()
  }, 120000)

  afterAll(async () => {
    await browser?.close()
    await server?.close()
  })

  /** What the clipboard holds, read by pasting it in the name field of the birth form, cut at 80 characters. */
  const pasted = async () => {
    await page.getByRole('button', { name: 'Nouveau thème' }).click()
    await page.locator('#birth-name').press('ControlOrMeta+v')
    const text = await page.inputValue('#birth-name')
    await page.getByRole('button', { name: 'Annuler' }).click()
    return text
  }

  it('runs without the functions reserved to secure pages', async (context) => {
    if (!page) return context.skip()
    expect(await page.evaluate(() => [window.isSecureContext, typeof crypto.randomUUID, typeof navigator.clipboard]))
      .toEqual([false, 'undefined', 'undefined'])
  }, 30000)

  it('saves a chart', async (context) => {
    if (!page) return context.skip()
    await page.getByRole('button', { name: 'Enregistrés' }).click()
    await page.getByRole('button', { name: 'Enregistrer « Exemple »' }).click()
    expect(errors).toEqual([])
    expect(await page.locator('.saved-list li').count()).toBe(1)
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('sky-chart:v1')).saved)
    expect(stored).toHaveLength(1)
    expect(stored[0].id).toMatch(/^[0-9a-f]{32}$/)
    await page.getByRole('button', { name: 'Fermer' }).click()
  }, 30000)

  it('copies the link, the export and the dominance profile', async (context) => {
    if (!page) return context.skip()
    await page.getByRole('button', { name: 'Partager' }).click()
    await page.getByText('Lien copié : il contient les données de naissance.').waitFor({ timeout: 2000 })
    expect(await pasted()).toContain(`http://${HOST}/#t=`)

    await page.getByRole('button', { name: 'Exporter' }).click()
    await page.getByRole('button', { name: 'Copier' }).click()
    const message = page.getByText('Export copié dans le presse-papiers.')
    await message.waitFor({ timeout: 2000 })
    // The browser draws a popover opened after a modal dialog over it, and everything else behind.
    expect(await message.evaluate((element) => element.matches(':popover-open')), 'message over the dialog').toBe(true)
    await page.getByRole('button', { name: 'Fermer' }).first().click()
    expect(await pasted()).toContain('# Thème natal : Exemple')

    await page.locator('.tabs__tab', { hasText: 'Dominantes' }).click()
    await page.getByRole('button', { name: 'Copier le JSON' }).click()
    await page.getByText('Profil copié dans le presse-papiers.').waitFor({ timeout: 2000 })
    expect(await pasted()).toContain('sky-chart-dominance-config')
    expect(errors).toEqual([])
  }, 60000)
})
