// Checks in a real browser that the birth form never calculates a chart for another place than the one written in it.
// Runs with `make test`, skipped without a browser (see browser.js).
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createServer } from 'vite'
import { launchBrowser } from './browser'

describe('place of the birth form', () => {
  let server
  let browser
  let page

  beforeAll(async () => {
    browser = await launchBrowser({ webgl: false })
    if (!browser) return
    server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' })
    await server.listen()
  }, 120000)

  afterAll(async () => {
    await browser?.close()
    await server?.close()
  })

  const submit = () => page.getByRole('button', { name: 'Calculer le thème' })

  beforeEach(async (context) => {
    if (!browser) return context.skip()
    page = await browser.newPage()
    await page.goto(server.resolvedUrls.local[0])
    await page.fill('#birth-date', '1985-06-15')
    await page.fill('#birth-time', '08:30')
    await page.fill('#birth-place', '45.75, 4.85')
    await page.getByRole('option', { name: /position saisie/ }).click()
    expect(await submit().isEnabled()).toBe(true)
    return () => page.close()
  }, 60000)

  it('waits for a choice when another place is typed over the chosen one', async () => {
    await page.fill('#birth-place', 'Marseille')
    expect(await submit().isEnabled()).toBe(false)
    expect(await page.locator('.preview').innerText()).toBe('Choisissez un lieu dans la liste ou saisissez des coordonnées.')
    expect(await page.locator('.combobox + .field__hint').innerText()).not.toContain('45')

    await page.getByRole('option', { name: /^Marseille \(13\), France/ }).click()
    expect(await submit().isEnabled()).toBe(true)
    await submit().click()
    expect(await page.locator('.header__birth').innerText()).toContain('Marseille (13), France')
  }, 60000)

  it('keeps the chosen place when its text is typed back', async () => {
    const chosen = await page.inputValue('#birth-place')
    await page.fill('#birth-place', `${chosen} `)
    expect(await submit().isEnabled()).toBe(false)
    await page.fill('#birth-place', chosen)
    expect(await submit().isEnabled()).toBe(true)
  }, 60000)
})
