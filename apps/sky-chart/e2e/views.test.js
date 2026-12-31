// Checks in a real browser that the views do what their texts announce: detail of a hidden body, choice of the aspects, time charts, import of a profile.
// Runs with `make test`, skipped without a browser (see browser.js).
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createServer } from 'vite'
import { launchBrowser } from './browser'

describe('views', () => {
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

  beforeEach(async (context) => {
    if (!browser) return context.skip()
    page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    page.setDefaultTimeout(5000)
    await page.goto(server.resolvedUrls.local[0], { timeout: 30000 })
    await page.getByRole('button', { name: 'Voir un exemple' }).click()
    return () => page.close()
  }, 60000)

  const openTab = (name) => page.locator('.tabs__tab', { hasText: name }).click()

  it('details a body hidden in the settings, without dimming the wheel', async () => {
    await page.getByRole('button', { name: 'Réglages' }).click()
    await page.getByRole('checkbox', { name: /Lune$/ }).uncheck()
    await page.keyboard.press('Escape')
    await openTab('Analyse')
    await page.getByRole('heading', { name: 'Étape 4 - Trio de base' }).click()
    await page.locator('.trio-card', { hasText: 'Lune' }).click()
    const card = page.locator('.details')
    expect(await card.locator('h3').innerText()).toContain('Lune')
    expect(await card.innerText()).toContain('Masqué dans les réglages')
    expect(await page.locator('.wheel__body.is-dim').count()).toBe(0)

    await page.locator('.wheel__body').first().click()
    expect(await card.innerText()).not.toContain('Masqué dans les réglages')
  }, 60000)

  it('opens the scale of the levels from a badge, over the current view, and closes it with Escape', async () => {
    const help = page.getByRole('dialog', { name: 'Cinq niveaux de données' })
    await openTab('Carte du ciel')
    expect(await help.isVisible()).toBe(false)
    await page.getByRole('button', { name: /3 Doctrine/ }).first().click()
    expect(await help.locator('.level-scale > li').count()).toBe(5)
    expect(await help.isVisible()).toBe(true)
    await page.keyboard.press('Escape')
    expect(await help.isVisible()).toBe(false)
    expect(await page.getByRole('heading', { name: 'Positions' }).isVisible()).toBe(true)
  }, 60000)

  it('exports the chart without the words of the application, unless their level is ticked', async () => {
    await page.getByRole('button', { name: 'Exporter', exact: true }).click()
    const box = (name) => page.locator('.export__levels').getByRole('checkbox', { name })
    const titles = async () => (await page.locator('#export-preview').inputValue()).match(/^## .+$/gm)
    expect(await titles()).not.toContain('## Interprétation de SkyChart')

    await box(/Doctrine/).uncheck()
    expect(await titles()).not.toContain('## Dominantes planétaires')
    expect(await page.getByRole('checkbox', { name: /^Dominantes planétaires/ }).isDisabled()).toBe(true)

    await box(/Interprétation/).check()
    expect(await box(/Doctrine/).isChecked()).toBe(true)
    expect(await titles()).toEqual(expect.arrayContaining(['## Dominantes planétaires', '## Interprétation de SkyChart']))
  }, 60000)

  it('shows the aspects of one body, then only those between the bodies picked in the list or on the wheel', async () => {
    await openTab('Aspects')
    const titles = () => page.locator('.aspect-card h3').evaluateAll((all) => all.map((e) => e.textContent.replace(/^\S+ /, '')))
    const lines = () => page.locator('.wheel__aspects > *').count()
    const chip = (name) => page.locator('.aspects__picker').getByRole('button', { name })
    expect(await titles()).toHaveLength(19)
    expect(await lines()).toBe(19)

    await chip('Lune').click()
    expect(await titles()).toEqual(['Lune carré Uranus', 'Lune opposition Saturne', 'Soleil sextile Lune'])
    await page.locator('.wheel__body[aria-label^="Uranus"]').click()
    expect(await titles()).toEqual(['Lune carré Uranus'])
    expect(await lines()).toBe(1)
    expect(await chip('Uranus').getAttribute('aria-pressed')).toBe('true')

    await openTab('Dominantes')
    await openTab('Aspects')
    expect(await titles()).toEqual(['Lune carré Uranus'])
    await chip('Tout afficher').click()
    expect(await titles()).toHaveLength(19)

    await page.getByRole('button', { name: /^Carré en T/ }).click()
    expect(await titles()).toEqual(['Lune carré Uranus', 'Lune opposition Saturne', 'Saturne carré Uranus'])
    expect(await page.locator('.wheel__body:not(.is-dim)').count()).toBe(3)
  }, 60000)

  it('selects a body of the wheel with Space, without starting the playback', async () => {
    for (const view of ['Carte du ciel', 'Aspects']) {
      await openTab(view)
      const body = page.locator('.wheel__body').first()
      await body.press('Space')
      expect(await body.getAttribute('aria-pressed'), view).toBe('true')
      expect(await page.getByRole('button', { name: 'Lecture', exact: true }).count(), view).toBe(1)
    }
  }, 60000)

  it('shows the recalculated chart for the hour chosen in the sensitivity chart', async () => {
    await openTab('Évolution')
    await page.getByRole('button', { name: 'Transits', exact: true }).click()
    await page.locator('.timeline-chart').click({ position: { x: 300, y: 60 } })
    expect(await page.getByRole('button', { name: 'Thème recalculé', exact: true }).getAttribute('aria-pressed')).toBe('true')
    expect(await page.locator('.timebar .badge').innerText()).not.toBe('naissance')
  }, 60000)

  it('thickens the retrograde parts of the longitude curves', async () => {
    await openTab('Évolution')
    const width = (name) => page.locator(name).first().evaluate((path) => Number.parseFloat(getComputedStyle(path).strokeWidth))
    expect(await page.locator('.ephemeris-chart__retro').evaluateAll((all) => all.some((path) => path.getAttribute('d')))).toBe(true)
    expect(await width('.ephemeris-chart__retro')).toBeGreaterThanOrEqual(2 * await width('.ephemeris-chart__line'))
  }, 60000)

  it('refuses a dominance profile written in another version of the format', async () => {
    await openTab('Dominantes')
    await page.getByText('Importer depuis un texte').click()
    const importText = async (profile) => {
      await page.fill('#dominance-paste', JSON.stringify(profile))
      await page.getByRole('button', { name: 'Appliquer' }).click()
    }
    const label = () => page.locator('#dominance-preset').evaluate((select) => select.selectedOptions[0].textContent)
    const profile = { format: 'sky-chart-dominance-config', formatVersion: 2, label: 'Essai', weights: { angularity: 100 } }
    await importText(profile)
    expect(await page.getByRole('alert').innerText()).toBe('Ce profil est écrit dans une autre version du format : seule la version 1 est lue.')
    expect(await label()).toBe('Hypothèse 40/25/25/10')

    await importText({ ...profile, formatVersion: 1 })
    expect(await label()).toBe('Essai')
    expect(await page.getByRole('alert').count()).toBe(0)
  }, 60000)
})
