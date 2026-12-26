// Tests that the step explanations describe what the 3D sphere draws: colours, counts and house rules.
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS } from '../astro/chart'
import { BODY_IDS } from '../astro/zodiac'
import { EXAMPLE_BIRTH, resolveBirth } from '../state/birth'
import { skyAspects } from '../three/sceneAspects'
import { colorName } from './colors'
import { SCENE_COLORS } from './legend'
import { explainStep, type Paragraph, type StepContext } from './steps'

const birthMs = resolveBirth(EXAMPLE_BIRTH)!.utcMs
const place = { lat: EXAMPLE_BIRTH.lat, lon: EXAMPLE_BIRTH.lon }
const chart = computeChart(birthMs, place, DEFAULT_SETTINGS)
const bodies = BODY_IDS.filter((id) => id !== 'fortune')
const context: StepContext = { chart, bodies, latitudeScale: 4, transitMode: false }

const textOf = (paragraphs: Paragraph[]) => paragraphs.map((p) => (typeof p === 'string' ? p : `${p.strong} ${p.text}`)).join('\n')
const explain = (step: number, patch: Partial<StepContext> = {}) => textOf(explainStep(step, { ...context, ...patch }).paragraphs)

describe('explainStep', () => {
  it('names the colour the horizon and the meridian are drawn with', () => {
    const text = explain(3)
    expect(text).toContain(`plan translucide en ${colorName(SCENE_COLORS.horizon)}`)
    expect(text).toContain(`cercle en ${colorName(SCENE_COLORS.meridian)}`)
    expect(text).not.toMatch(/plan gris/)
  })

  it('names the colours of the equator, the ecliptic and the elements', () => {
    const first = explain(1)
    expect(first).toContain(`Le cercle en ${colorName(SCENE_COLORS.equator)} est l’équateur céleste`)
    expect(first).toContain(`étoiles brillantes (en ${colorName(SCENE_COLORS.stars)})`)
    const second = explain(2)
    expect(second).toContain(`cercle en ${colorName(SCENE_COLORS.ecliptic)}`)
    for (const phrase of ['Feu en rouge', 'Terre en vert', 'Air en jaune', 'Eau en bleu']) expect(second).toContain(phrase)
  })

  it('gives the real obliquity of the chart', () => {
    expect(explain(2)).toMatch(/incliné de 23,4°/)
  })

  it('mentions the amplification of the latitudes only when it applies', () => {
    expect(explain(2, { latitudeScale: 4 })).toContain('amplifiée ×4')
    expect(explain(2, { latitudeScale: 1 })).toContain('à l’échelle réelle')
    expect(explain(2, { latitudeScale: 1 })).not.toContain('amplifiée')
  })

  it('counts the aspects the sphere draws, tightest first', () => {
    const drawn = skyAspects(chart, bodies, true)
    const text = explain(5)
    expect(text).toContain(`${drawn.length} aspects tracés`)
    expect(text).toMatch(/Le plus serré : /)
    expect(text).toContain('Les conjonctions ne sont pas tracées')
  })

  it('says which colour carries harmonious and tense aspects', () => {
    expect(explain(5)).toMatch(/bleu pour les aspects harmoniques, rouge pour les tendus/)
  })

  it('explains that the wheel and the sphere differ in transit mode', () => {
    expect(explain(5, { transitMode: true })).toContain('Mode transits')
    expect(explain(5, { transitMode: false })).not.toContain('Mode transits')
  })

  it('describes whole-sign houses as signs, not as sectors starting at the Ascendant', () => {
    const wholeSign = computeChart(birthMs, place, { ...DEFAULT_SETTINGS, houseSystem: 'wholeSign' })
    const text = explain(4, { chart: wholeSign })
    expect(text).toContain('Chaque maison est un signe entier')
    expect(text).not.toContain('commence à l’Ascendant')
    expect(explain(4)).toContain('commence à l’Ascendant')
  })

  it('warns when the house system is undefined at the latitude', () => {
    const polar = computeChart(birthMs, { lat: 70, lon: 25 }, DEFAULT_SETTINGS)
    expect(explainStep(4, { ...context, chart: polar }).warnings[0]).toMatch(/Placidus n’est pas défini/)
    expect(explainStep(4, context).warnings).toEqual([])
  })

  it('puts houses I to VI on the side of the horizon they are on, near the poles too', () => {
    expect(explain(4)).toContain('les maisons I à VI sont sous l’horizon')
    const tromso = computeChart(Date.UTC(1990, 0, 17, 10, 20), { lat: 69.6489, lon: 18.9551 }, DEFAULT_SETTINGS)
    expect(explain(4, { chart: tromso })).toContain('les maisons I à VI sont au-dessus de l’horizon')
    expect(explain(1, { chart: tromso })).toContain('c’est un thème nocturne')
  })

  it('points to the legend in the free view', () => {
    expect(explain(6)).toContain('légende')
  })
})
