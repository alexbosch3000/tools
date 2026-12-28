// Tests of the guided reading: its order, what each step and theme shows, and what it leaves out without a birth time.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS, type Chart } from '../astro/chart'
import { ASPECTS, BODIES, SIGNS } from '../astro/zodiac'
import { STEPS, TENSIONS_TITLE, THEME_TEXTS } from '../content/reading'
import { DEFAULT_CONFIG } from '../dominance/config'
import { chartAt, quietChart, SAMPLE, simulatedCharts } from '../reading/fixtures/charts'
import { AnalysisView } from './AnalysisView'

const render = (chart: Chart, timeUnknown = false, momentLabel: string | null = null) =>
  renderToStaticMarkup(createElement(AnalysisView, { chart, timeUnknown, profile: DEFAULT_CONFIG, momentLabel, onSelect: () => {} }))
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim()
const all = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].map((m) => textOf(m[1]))

/** Html of each folded section, by title; a section holds folded parts of its own. */
const sectionsOf = (html: string) => new Map(html.split('<details class="panel section">').slice(1).map((part) => [textOf(/<h3>(.*?)<\/h3>/.exec(part)![1]), part]))
const step = (html: string, number: number) => sectionsOf(html).get(`Étape ${number} - ${STEPS[number - 1].title}`)!

const THEME_TITLES = [...Object.values(THEME_TEXTS).map((t) => t.title), TENSIONS_TITLE]

describe('AnalysisView', () => {
  const html = render(SAMPLE)

  it('opens on the personality, then folds the eight steps and the twelve themes', () => {
    expect(all(html, /<h2[^>]*>(.*?)<\/h2>/g)).toEqual(['Personnalité', 'Lecture en 8 étapes', 'Thématiques'])
    expect([...sectionsOf(html).keys()]).toEqual([...STEPS.map((s, i) => `Étape ${i + 1} - ${s.title}`), ...THEME_TITLES])
    expect(html).not.toMatch(/<details[^>]* open/)
  })

  it('says what each step looks for before giving the facts', () => {
    STEPS.forEach(({ guide }, i) => expect(textOf(step(html, i + 1))).toContain(guide))
  })

  it('backs each trait with facts, and names the traits that contradict or reinforce each other', () => {
    const personality = textOf(html.split('id="steps-title"')[0])
    expect(personality).toContain('Ces traits sont une lecture symbolique du thème, pas un constat sur la personne.')
    expect(all(html.split('id="steps-title"')[0], /<li class="trait"><h3>(.*?)<\/h3>/g)).toEqual([
      'Rigueur très fort', 'Initiative très fort', 'Confiance fort', 'Idéalisme fort', 'Sensibilité fort', 'Indépendance notable',
    ])
    expect(personality).toContain("Appui : Soleil trigone Saturne, 0°04' ; Lune opposition Saturne, 2°26'.")
    const [links, evidence] = all(html.split('Liens entre ces traits</h3>')[1].split('id="steps-title"')[0], /<ol[^>]*>(.*?)<\/ol>/g)
    expect(links).toMatch(/^Sensibilité \/ Indépendance : contradiction .*Initiative \/ Confiance : renforcement/)
    expect(links.match(/contradiction/g)).toHaveLength(4)
    expect(evidence).toContain("Mars sextile Jupiter, 2°41' (fort)")
  })

  it('warns about the positions that a few minutes can move to another house or sign', () => {
    const text = textOf(step(html, 1))
    expect(text).toContain('Heure connue, 2 positions sensibles')
    expect(text).toContain('de la cuspide de la maison VIII')
    expect(text).toContain("Milieu du Ciel est à 2°04' du signe voisin, Capricorne")
    expect(textOf(step(render(quietChart({ asc: 15, mc: 285, moon: 163 })), 1))).not.toContain('signe voisin')
    expect(textOf(step(render(quietChart({ asc: 28, mc: 285, moon: 150.5 })), 1))).toMatch(/Ascendant est à 2°00' du signe voisin, Taureau.*Lune est à 0°30' du signe voisin, Lion/)
  })

  it('lists the planets near an angle and the aspects to the angles, without the secondary points', () => {
    const text = textOf(step(html, 2))
    expect(text).toContain("Mercure à 3°53' après le Milieu du Ciel.")
    expect(text).toContain('Mars sextile Milieu du Ciel')
    expect(text).not.toMatch(/Chiron|Nœud|Lilith|Fortune/)
  })

  it('gives the traditional ruler of the Ascendant first, then the modern one when it differs', () => {
    expect(all(step(html, 3), /<h4>(.*?)<\/h4>/g)).toEqual(['Maître d’Ascendant : Jupiter', 'Maître moderne : Neptune'])
    expect(all(step(render(chartAt('2000-01-01T13:00:00Z')), 3), /<h4>(.*?)<\/h4>/g)).toHaveLength(1)
  })

  it('shows the Sun, the Moon and the Ascendant with the sect and the Moon phase', () => {
    expect(all(step(html, 4), /trio-card__title">(.*?)<\/span>/g)).toEqual(['Soleil', 'Lune', 'Ascendant'])
    expect(textOf(step(html, 4))).toMatch(/Soleil sextile Lune.*Thème diurne.*Dernier quartier/)
    expect(textOf(step(render(chartAt('2000-01-01T23:00:00Z')), 4))).toContain('Thème nocturne')
  })

  it('names a dominant element or mode only when it is clear, gives both counts and the weak categories', () => {
    const text = textOf(step(html, 5))
    expect(text).toContain('Aucune dominante nette')
    expect(text).toContain('Dominante nette : maintenir.')
    expect(text).toContain('faible : émotions.')
    expect(text).toContain('Énergie Feu 3 (4)')
    expect(text).toContain('Adapter Mutable 2 (4)')
    expect(text).toContain('Vie extérieure Au-dessus de l’horizon 8')
    expect(text).toContain('Stellium en Verseau : Mars, Uranus et Neptune')
  })

  it('ranks the planets with what the other profiles say of each rank, and their roles', () => {
    const text = textOf(step(html, 6))
    expect(text).toContain('1 Jupiter intermédiaire (3 places d’écart) maître du thème')
    expect(text).toContain('2 Saturne robuste (1 place d’écart) dispositeur du Soleil')
    expect(text).toContain('9 Uranus dépend du profil (7 places d’écart) sommet : Carré en T')
  })

  it('keeps Chiron, the node and Lilith out of the main list of aspects', () => {
    const [main, secondary] = all(step(html, 7), /<ul class="aspect-list">(.*?)<\/ul>/g)
    expect(main).not.toMatch(/Chiron|Nœud|Lilith/)
    expect(main.match(/orbe/g)).toHaveLength(8)
    expect(main).toMatch(/orbe 0°\d+' · très fort/)
    const lines = secondary.split('orbe').slice(0, -1)
    expect(lines).toHaveLength(4)
    for (const line of lines) expect(line).toMatch(/Chiron|Nœud|Lilith/)
  })

  it('gives both rulers of a house when they differ', () => {
    expect(textOf(step(html, 7))).toMatch(/VIII ♏\uFE0E? Scorpion Mars en Verseau, maison XII Moderne : Pluton en Sagittaire, maison IX/)
  })

  it('shows a kite and a mystic rectangle', () => {
    expect(textOf(step(render(quietChart({ sun: 0, moon: 120, mars: 240, venus: 180 })), 7))).toContain('Cerf-volant : ')
    expect(textOf(step(render(quietChart({ sun: 0, moon: 60, mars: 180, venus: 240 })), 7))).toContain('Rectangle mystique : ')
  })

  it('gathers in the synthesis the planets with several roles and what contradicts', () => {
    const [recurring, opposed] = step(html, 8).split('Ce qui se contredit</h4>').map(textOf)
    expect(recurring).toContain('Saturne , rigueur : rang 2, robuste ; dispositeur du Soleil')
    expect(recurring).not.toContain('Pluton')
    expect(opposed).toContain('Sensibilité / Indépendance')
    expect(opposed).toContain('8 planètes au-dessus de l’horizon')
  })

  it('names every planet, sign and aspect whose glyph it shows', () => {
    const symbols = [...Object.values(BODIES), ...SIGNS, ...ASPECTS].filter((s) => !/^\w+$/.test(s.glyph))
    for (const chart of [SAMPLE, ...simulatedCharts(10)]) {
      const view = render(chart)
      expect(view).not.toContain('℞')
      for (const part of view.split(/<(?=(?:li|tr|article|button)\b)/)) {
        for (const { glyph, name } of symbols.filter((s) => part.includes(s.glyph))) expect(textOf(part).toLowerCase(), glyph).toContain(name.toLowerCase())
      }
    }
  })

  it('gives each theme its factors, then what agrees and what disagrees', () => {
    const text = textOf(sectionsOf(html).get('Amour et couple')!)
    expect(text).toMatch(/Facteurs Vénus en Sagittaire, maison VIII .*Maison VII .*Maison V .*Concordances Vénus sextile Neptune.*Discordances Vénus carré Mars/)
  })

  it('lists six tensions at most with their counterweights, and says how many there are', () => {
    const tensions = (chart: Chart) => sectionsOf(render(chart)).get(TENSIONS_TITLE)!
    const count = (part: string) => part.split('<ol class="tensions">')[1].split('</ol>')[0].match(/<h4 class="pull">/g)?.length ?? 0
    expect(count(tensions(SAMPLE))).toBe(5)
    expect(textOf(tensions(SAMPLE))).toMatch(/Besoins émotionnels \/ limites Force : fort Relie les deux : affirmation de soi .*Fait Lune opposition Saturne.*Contrepoids Médiateur : Soleil/)
    expect(textOf(tensions(SAMPLE))).not.toContain('premières sur')
    const crowded = simulatedCharts(40).map(tensions).filter((part) => textOf(part).includes('premières sur'))
    expect(crowded.length).toBeGreaterThan(0)
    for (const part of crowded) expect(count(part)).toBe(6)
  })

  it('does not depend on the aspects that the settings tick', () => {
    expect(render({ ...SAMPLE, settings: { ...DEFAULT_SETTINGS, aspects: [] } })).toBe(html)
  })

  it('says that a recalculated chart is not the birth', () => {
    const text = textOf(render(SAMPLE, false, '3 mars 2010'))
    expect(text).toContain('Thème recalculé pour le 3 mars 2010')
    expect(text).toContain('Phase de la Lune')
    expect(text).not.toContain('Phase de la Lune natale')
  })

  it('names the houses that replace Placidus near the poles', () => {
    const polar = computeChart(Date.parse('2000-01-01T11:00:00Z'), { lat: 78, lon: 15 }, DEFAULT_SETTINGS)
    expect(textOf(step(render(polar), 1))).toContain('Placidus n’est pas défini à cette latitude : maisons de Porphyre utilisées.')
  })
})

describe('AnalysisView without a birth time', () => {
  /** The names of the angles and houses, then the everyday words that stand for the angles and the chart ruler. */
  const HOUR = /[Ii]mage de soi|[Vv]ie (publique|privée)|[Cc]onduite de sa vie|Ascendant|Milieu du Ciel|Fond du Ciel|Descendant|[Mm]aisons?(?!\p{L})|[Mm]aître|[Ss]ecte|horizon|Fortune|MC(?!\p{L})/u

  /** What a section says beyond its title, its guide, the sentence on what it leaves out and the notes on the method. */
  const interpreted = (part: string) => textOf(part
    .replace(/<h[23][^>]*>.*?<\/h[23]>/g, '').replace(/<p class="(section__guide|warning unread|notice|card__note)"[^>]*>.*?<\/p>/g, ''))

  it('keeps every section, and says in each one what it does not interpret', () => {
    const sections = sectionsOf(render(SAMPLE, true))
    expect([...sections.keys()]).toEqual([...sectionsOf(render(SAMPLE)).keys()])
    for (const [title, part] of sections) expect(textOf(part), title).toContain('Heure de naissance inconnue. Non interprété ici : ')
  })

  it('interprets neither the angles, nor the houses, nor what depends on them', () => {
    for (const chart of [SAMPLE, ...simulatedCharts(25)]) {
      const html = render(chart, true)
      expect(interpreted(html.split('id="steps-title"')[0])).not.toMatch(HOUR)
      for (const [title, part] of sectionsOf(html)) expect(interpreted(part), title).not.toMatch(HOUR)
    }
  })

  it('catches such an interpretation when the time is known', () => {
    for (const number of [2, 3, 4, 5, 6, 7]) expect(interpreted(step(render(SAMPLE), number))).toMatch(HOUR)
  })

  it('warns that the Moon can change sign within the day', () => {
    const first = (moon: number, timeUnknown: boolean) => textOf(step(render(quietChart({ asc: 15, mc: 285, moon }), timeUnknown), 1))
    const warning = "Lune est à 5°00' du signe voisin, Scorpion : son signe dépend de l’heure de naissance."
    expect(first(205, true)).toContain(warning)
    expect(first(205, false)).not.toContain('Scorpion')
    expect(first(203, true)).not.toContain('Scorpion')
  })

  it('counts the ten planets alone and gives no rank', () => {
    const html = render(SAMPLE, true)
    expect(textOf(step(html, 5))).not.toMatch(/\(\d\)/)
    expect(textOf(step(html, 6))).not.toContain('Rang')
    expect(textOf(html)).toContain('la Lune peut être décalée de ±6°')
  })
})
