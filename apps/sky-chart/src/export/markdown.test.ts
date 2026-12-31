// Tests of the Markdown export: structure, tables that stay rectangular, and content a reader can rely on.
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_SETTINGS } from '../astro/chart'
import { BODY_IDS } from '../astro/zodiac'
import { DEFAULT_CONFIG, FAMILIES, PRESETS } from '../dominance/config'
import { EXAMPLE_BIRTH, resolveBirth, type BirthInput } from '../state/birth'
import { buildExport, type ExportInput } from './chartExport'
import { toMarkdown } from './markdown'
import { escapeCell } from './markdownTable'
import { READING_CONTRACT } from './readingNotes'

const resolved = resolveBirth(EXAMPLE_BIRTH)!
const place = { lat: EXAMPLE_BIRTH.lat, lon: EXAMPLE_BIRTH.lon }
const natal = computeChart(resolved.utcMs, place, DEFAULT_SETTINGS)
const base: ExportInput = {
  birth: EXAMPLE_BIRTH, resolved, natal, settings: DEFAULT_SETTINGS, bodies: [...BODY_IDS], generatedAt: new Date('2026-12-13T10:00:00Z'), maxLevel: 4, withPrompt: false,
  profile: DEFAULT_CONFIG, withDominance: true,
}
const markdown = toMarkdown(buildExport(base))

/** Number of cells of a table line: any escaped character, including an escaped pipe, is not a separator. */
const cells = (line: string) => line.replace(/\\./g, '').split('|').length - 2

describe('escapeCell', () => {
  it('escapes backslashes, then pipes, and turns line breaks into spaces', () => {
    expect(escapeCell('a|b')).toBe('a\\|b')
    expect(escapeCell('a\\b')).toBe('a\\\\b')
    expect(escapeCell('a\\|b')).toBe('a\\\\\\|b')
    expect(escapeCell('a\nb\r\nc')).toBe('a b c')
  })
})

describe('toMarkdown', () => {
  it('has a title and every section of the chart', () => {
    expect(markdown).toMatch(/^# Thème natal : Exemple$/m)
    for (const title of ['Niveaux des données', 'Naissance', 'Réglages de calcul', 'Angles', 'Maisons', 'Astres et points', 'Figures et concentrations', 'Équilibres', 'Lune', 'Maître d’Ascendant', 'Dominantes planétaires', 'Tensions et quinconces', 'Interprétation de SkyChart', 'Notes de lecture']) {
      expect(markdown, title).toContain(`## ${title}\n`)
    }
    expect(markdown).toMatch(/^## Aspects/m)
  })

  it('lists the Sun with its sign, degree and house', () => {
    const row = markdown.split('\n').find((line) => line.startsWith('| Soleil |'))!
    expect(row).toMatch(/\| 10°\d{2}'\d{2}" Capricorne \| 280\.\d+ \| \d+ \| non \|/)
  })

  it('gives both counts of the elements and modes, and the dominant only when it is clear', () => {
    expect(markdown).toContain('| Feu | 3 | 4 | Vénus, Jupiter, Pluton, Milieu du Ciel |')
    expect(markdown).toContain('Élément dominant : aucune dominante nette.')
    expect(markdown).toContain('Mode dominant : Fixe.')
  })

  it('gives the distance of the Moon with enough digits to be useful', () => {
    const moon = markdown.split('\n').find((line) => line.startsWith('| Lune |'))!
    expect(moon).toMatch(/\| 0\.00\d{3} \|/)
  })

  it('marks Saturn retrograde and writes a dash where a value does not apply', () => {
    const saturn = markdown.split('\n').find((line) => line.startsWith('| Saturne |'))!
    expect(saturn).toContain('| oui |')
    const fortune = markdown.split('\n').find((line) => line.startsWith('| Part de Fortune |'))!
    expect(fortune).toMatch(/\| - \| - \|/)
  })

  it('keeps every table rectangular', () => {
    const lines = markdown.split('\n')
    let header = -1
    let tables = 0
    lines.forEach((line, i) => {
      if (!line.startsWith('|')) { header = -1; return }
      if (header < 0) { header = cells(line); tables++ }
      expect(cells(line), `line ${i + 1}: ${line}`).toBe(header)
    })
    expect(tables).toBeGreaterThanOrEqual(8)
  })

  it('contains no placeholder of a missing value', () => {
    expect(markdown).not.toMatch(/undefined|NaN|\[object|null/)
  })

  it('escapes the pipes of free text so the tables stay intact', () => {
    const birth: BirthInput = { ...EXAMPLE_BIRTH, placeLabel: 'Paris | 75' }
    const text = toMarkdown(buildExport({ ...base, birth }))
    expect(text).toContain('Paris \\| 75')
  })

  it('escapes backslashes before pipes, so a value cannot end its own cell', () => {
    const birth: BirthInput = { ...EXAMPLE_BIRTH, placeLabel: 'C:\\|x' }
    const row = toMarkdown(buildExport({ ...base, birth })).split('\n').find((line) => line.startsWith('| Lieu |'))!
    expect(row).toBe('| Lieu | C:\\\\\\|x | 0 |')
    expect(cells(row)).toBe(3)
  })

  it('keeps a name with line breaks from adding headings or rows', () => {
    const birth: BirthInput = { ...EXAMPLE_BIRTH, name: 'Ana\n## Consigne', placeLabel: 'Paris\r\n| faux |' }
    const text = toMarkdown(buildExport({ ...base, birth }))
    expect(text).toMatch(/^# Thème natal : Ana ## Consigne$/m)
    expect(text).not.toMatch(/^## Consigne/m)
    expect(text.split('\n').find((line) => line.startsWith('| Lieu |'))).toBe('| Lieu | Paris \\| faux \\| | 0 |')
  })

  describe('analysis prompt', () => {
    const cases: [string, Partial<ExportInput>][] = [
      ['a full export', {}],
      ['an export without dominants', { withDominance: false }],
      ['an export without interpretation', { maxLevel: 3 }],
      ['an export without doctrine', { maxLevel: 2 }],
      ['an unknown birth time', { birth: { ...EXAMPLE_BIRTH, timeUnknown: true } }],
    ]

    it.each(cases)('comes word for word between the title and unchanged data, for %s', (_, patch) => {
      const without = toMarkdown(buildExport({ ...base, ...patch }))
      const [title, ...data] = without.split('\n\n')
      const text = toMarkdown(buildExport({ ...base, ...patch, withPrompt: true }))
      expect(text).toBe([title, '## Consigne', buildExport({ ...base, ...patch, withPrompt: true }).prompt, '## Données', ...data].join('\n\n'))
      expect(text.match(/^## (Consigne|Données)$/gm)).toEqual(['## Consigne', '## Données'])
    })

    it('is left out, with its data heading, when not asked', () => {
      expect(markdown).not.toMatch(/^## (Consigne|Données)$/m)
    })

    const moment = { chart: natal, offsetMinutes: 60 }
    /** Quoted in the prompt without being a section: its own parts, names of profiles and labels of the tables. */
    const NOT_SECTIONS = ['Contrat de lecture', 'Tables de la doctrine', 'Limites et fiabilité', 'Rang', 'Angularité', 'Traditionnel', 'Moderne', 'Hypothèse']

    it.each([
      ['every level and option', { moment, events: [] }],
      ['no interpretation', { maxLevel: 3, moment }],
      ['no dominants', { maxLevel: 3, withDominance: false, events: [] }],
      ['no doctrine', { maxLevel: 2 }],
    ] as [string, Partial<ExportInput>][])('names only sections that the export holds, with %s', (_, patch) => {
      const data = buildExport({ ...base, ...patch, withPrompt: true })
      const instructions = data.prompt!.split(READING_CONTRACT)[0]
      const sections = [...instructions.matchAll(/« (\p{Lu}[^»]*) »/gu)].map((match) => match[1]).filter((name) => !NOT_SECTIONS.includes(name))
      const headings = toMarkdown(data).split('\n').filter((line) => /^###? /.test(line)).map((line) => line.replace(/^#+ /, ''))
      expect(sections).toContain('Tensions et quinconces')
      expect(headings).toEqual(expect.arrayContaining(sections))
    })
  })

  it('adds the displayed moment with the natal houses and its transit aspects', () => {
    const momentMs = Date.UTC(2026, 11, 13, 10, 0)
    const chart = computeChart(momentMs, place, DEFAULT_SETTINGS, natal.houses)
    const text = toMarkdown(buildExport({ ...base, moment: { chart, offsetMinutes: 60 } }))
    expect(text).toContain('## Moment affiché (transits)')
    expect(text).toContain('maisons du thème natal')
  })

  const sectionOf = (text: string, title: string) => text.split(`## ${title}\n`)[1].split('\n## ')[0]

  it('gives the tensions with what balances them and the quincunxes, without a word of interpretation', () => {
    const section = sectionOf(markdown, 'Tensions et quinconces')
    expect(section).toContain('| Lune opposition Saturne, 2,43° (fort) | Lune : luminaire ; Saturne : dominante dans la plupart des profils | Carré en T (Uranus, Lune, Saturne) | Médiateur : Soleil')
    expect(section).toContain('- Saturne quinconce Pluton, 1,06° (fort)')
    expect(section).not.toContain('Heure de naissance inconnue')
    expect(section).not.toContain('Besoins émotionnels')
  })

  it('gathers the traits, their links and the words of the tensions in one section', () => {
    const section = sectionOf(markdown, 'Interprétation de SkyChart')
    expect(section).toContain('| Rigueur | l’affirmation de soi et les émotions | constance, sens des responsabilités |')
    expect(section).toContain('| Initiative / Confiance | renforcement | Mars sextile Jupiter, 2,68° (fort) |')
    expect(section).toContain('| Lune opposition Saturne, 2,43° (fort) | Besoins émotionnels / limites |')
    expect(section).toContain('- Vie extérieure / vie intime : 8 planètes au-dessus de l’horizon, 2 au-dessous.')
  })

  describe('levels of the data', () => {
    const at = (maxLevel: ExportInput['maxLevel']) => toMarkdown(buildExport({ ...base, maxLevel, moment: { chart: natal, offsetMinutes: 60 }, events: [] }))

    it('writes the level of each column, or of the section when its data share one', () => {
      expect(markdown).toContain('| Maison | Cuspide [2] | Maître moderne [3] | Maître traditionnel [3] | Le maître moderne est en [3] |')
      expect(markdown).toMatch(/\| Astre \| Position \[2\] \| Longitude \(°\) \[1\] \| .* \| Dignité \[3\] \|/)
      expect(sectionOf(markdown, 'Figures et concentrations')).toMatch(/^\nNiveau : 2 \(convention\)\./)
      expect(sectionOf(markdown, 'Dominantes planétaires')).toMatch(/^\nNiveau : 3 \(doctrine\)\./)
    })

    it('gives a level to every section of data', () => {
      for (const [title, ...lines] of at(4).split('\n## ').slice(1).map((part) => part.split('\n'))) {
        if (title !== 'Notes de lecture') expect(lines.join('\n'), title).toMatch(/\[\d\]|[Nn]iveau/)
      }
    })

    it('says which levels the export holds', () => {
      const row = (text: string, name: string) => text.split('\n').find((line) => line.includes(`| ${name} |`))!
      expect(row(at(4), 'Interprétation')).toMatch(/\| oui \|$/)
      expect(row(at(3), 'Interprétation')).toMatch(/\| non \|$/)
      expect(row(at(2), 'Doctrine')).toMatch(/\| non \|$/)
    })

    it('leaves out the section and the words of the interpretation below level 4', () => {
      expect(at(3)).toContain('### Tensions et contrepoids')
      expect(at(3)).not.toMatch(/^## Interprétation de SkyChart/m)
      expect(at(3)).not.toMatch(/Rigueur|Besoins émotionnels|Vie extérieure/)
    })

    it('leaves out the columns, the tables and the sections of the tradition below level 3', () => {
      const text = at(2)
      expect(text).not.toMatch(/\[3\]|^## (Maître d’Ascendant|Dominantes planétaires)|### Tensions|\((très )?fort\)|Élément dominant/m)
      expect(sectionOf(text, 'Équilibres')).toContain('| Au-dessus de l’horizon | 8 |')
      expect(sectionOf(text, 'Tensions et quinconces')).toContain('- Saturne quinconce Pluton, 1,06°\n')
      expect(text).not.toMatch(/undefined|NaN|null/)
    })
  })

  it('says what the traits and tensions leave out without a birth time', () => {
    const text = toMarkdown(buildExport({ ...base, birth: { ...EXAMPLE_BIRTH, timeUnknown: true } }))
    for (const title of ['Tensions et quinconces', 'Interprétation de SkyChart']) {
      const [notice, ...rest] = sectionOf(text, title).split('\n### ')
      expect(notice).toContain('> Heure de naissance inconnue. Non interprété ici : l’Ascendant, le Milieu du Ciel, le maître du thème')
      expect(rest.join('\n')).not.toMatch(/Ascendant|Milieu du Ciel|maître|dominante|horizon|Fortune/)
    }
  })

  it('ranks the dominant planets with the profile, its fingerprint and the ranks under every profile', () => {
    expect(markdown).toContain('Profil « Hypothèse 40/25/25/10 » v1.0.0, empreinte ')
    const lines = markdown.split('\n')
    const header = lines.findIndex((line) => line.startsWith('| Rang | Planète |'))
    expect(lines[header]).toContain('Rang, Traditionnel (points de Lilly)')
    const rows = lines.slice(header + 2, lines.indexOf('', header))
    expect(rows.map((line) => line.split(' | ')[0])).toEqual(['| 1', '| 2', '| 3', '| 4', '| 5', '| 6', '| 7', '| 8', '| 9', '| 10'])
    expect(markdown).toMatch(/^### 1\. \S+ \(\d+\.\d{2}\)$/m)
    expect(markdown).toMatch(/^- Angularité : /m)
    expect(markdown).toContain('### Dispositeurs (maîtrises traditionnelles)')
  })

  describe('comparison of the profiles', () => {
    const rowsOf = (text: string, title: string) => {
      const lines = text.slice(text.indexOf(`### ${title}`)).split('\n')
      const start = lines.findIndex((line) => line.startsWith('|'))
      return lines.slice(start, lines.indexOf('', start)).map((line) => line.slice(2, -2).split(' | '))
    }

    it('gives the rank, the score and the parts of each planet under every profile', () => {
      const [header, , ...rows] = rowsOf(markdown, 'Scores selon chaque profil')
      expect(header).toEqual(['Planète', ...PRESETS.map((p) => p.label)])
      expect(rows).toHaveLength(10)
      expect(rows.find((row) => row[0] === 'Uranus')).toEqual([
        'Uranus', '9. 12.66 (0.0 + 12.7 + 0.0 + 0.0)', '8. 22.34 (0.0 + 5.3 + 0.0 + 17.0)', '2. 41.26 (0.0 + 24.3 + 7.0 + 10.0)',
      ])
    })

    it('gives what separates the profiles', () => {
      const rows = Object.fromEntries(rowsOf(markdown, 'Conventions de chaque profil').map(([name, ...values]) => [name, values]))
      expect(rows['Système de maîtrises']).toEqual(['traditionnelles', 'traditionnelles', 'modernes'])
      expect(rows['Dignités : poids et barème']).toEqual(['10 %, de 0 à 10 points', '30 %, de -15 à 15 points', '10 %, de -5 à 5 points'])
      expect(rows['Orbe des angles']).toEqual(['15°', '10°', '10°'])
      expect(rows['Orbes des aspects'][2]).toContain('Quinconce 3°')
      expect(rows['Figures d’aspects']).toEqual(['non comptées', 'non comptées', 'membre +1, sommet +2'])
      expect(rows['Dignités comptées'][0]).toBe('Domicile +10, Exaltation +8')
      expect(rows['Dignités comptées'][1]).toContain('Pérégrin -5')
    })

    it.each(PRESETS)('lists the dispositors of both rulership systems once, the active one first: $label', (dominance) => {
      const titles = toMarkdown(buildExport({ ...base, profile: dominance })).match(/^### Dispositeurs .*$/gm)
      const both = ['### Dispositeurs (maîtrises traditionnelles)', '### Dispositeurs (maîtrises modernes)']
      expect(titles).toEqual(dominance.rulershipSystem === 'modern' ? both.reverse() : both)
    })
  })

  describe('scale of the profile', () => {
    const scaleOf = (text: string) => {
      const lines = text.slice(text.indexOf('### Barème du profil')).split('\n')
      return lines.slice(4, 4 + FAMILIES.length).map((line) => line.slice(2, -2).split(' | '))
    }

    it.each(PRESETS)('gives what it takes to find every part again from the points: $label', (preset) => {
      const data = buildExport({ ...base, profile: preset })
      const rows = scaleOf(toMarkdown(data))
      for (const planet of data.dominance!.planets) {
        FAMILIES.forEach((family, i) => {
          const [weight, floor, cap] = rows[i].slice(1, 4).map(Number)
          const points = planet.contributions.filter((c) => c.family === family).reduce((sum, c) => sum + c.points, 0)
          const part = weight * Math.min(1, Math.max(0, (points - floor) / (cap - floor)))
          expect(part, `${planet.name}, ${family}`).toBeCloseTo(planet.families[family].weighted, 2)
        })
      }
    })

    it('lists the orbs of the profile, whatever the orbs of the display', () => {
      const settings = { ...DEFAULT_SETTINGS, orbFactor: 1.3 }
      const wide = computeChart(resolved.utcMs, place, settings)
      const rows = scaleOf(toMarkdown(buildExport({ ...base, settings, natal: wide, profile: PRESETS[1] })))
      expect(rows).toEqual([
        ['Angularité', '30', '0', '15', '10° autour de chaque angle', 'linéaire'],
        ['Aspects', '15', '0', '3', 'Conjonction 8°, Opposition 8°, Trigone 7°, Carré 7°, Sextile 5°', 'linéaire'],
        ['Maîtrises', '25', '0', '20', '-', '-'],
        ['Dignités', '30', '-15', '15', '-', '-'],
      ])
    })

    it('says when a profile keeps its points up to the orb or counts no aspect', () => {
      const dominance = { ...DEFAULT_CONFIG, aspects: { ...DEFAULT_CONFIG.aspects, decay: 'step' as const, types: { trine: { orb: 0, weight: 1 } } } }
      expect(scaleOf(toMarkdown(buildExport({ ...base, profile: dominance })))[1].slice(4)).toEqual(['aucun aspect compté', 'aucune'])
    })
  })

  it('names the orb set in use, in the data and in the text', () => {
    const settings = { ...DEFAULT_SETTINGS, orbSet: 'astrotheme' as const }
    const data = buildExport({ ...base, settings, natal: computeChart(resolved.utcMs, place, settings) })
    expect(data.settings.orbSet).toBe('astrotheme')
    expect(toMarkdown(data)).toContain('| Jeu d’orbes | Astrothème |')
    expect(toMarkdown(buildExport(base))).toContain('| Jeu d’orbes | SkyChart |')
  })

  it('leaves the dominants out when no profile is given', () => {
    expect(toMarkdown(buildExport({ ...base, withDominance: false }))).not.toContain('Dominantes planétaires')
  })

  it('says when the birth time is unknown', () => {
    const birth: BirthInput = { ...EXAMPLE_BIRTH, timeUnknown: true }
    const text = toMarkdown(buildExport({ ...base, birth }))
    expect(text).toContain('heure inconnue, midi utilisé')
    expect(text).toContain('> Attention : Heure de naissance inconnue')
  })

  it('ends with a newline and no dash other than the hyphen', () => {
    expect(markdown.endsWith('\n')).toBe(true)
    expect(markdown).not.toMatch(/[–—]/)
  })
})
