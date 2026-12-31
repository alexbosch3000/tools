// Tests of the chart export: the data matches the chart, is JSON-safe and carries what a later analysis needs.
import { describe, expect, it } from 'vitest'
import { diff180 } from '../astro/angles'
import { computeChart, DEFAULT_SETTINGS } from '../astro/chart'
import reference from '../astro/fixtures/swisseph.json'
import type { Strength } from '../astro/aspects'
import { nearestCusp } from '../astro/houses'
import { findEvents } from '../astro/timeline'
import { BODIES, BODY_IDS, ELEMENTS, EXALTATIONS, MODALITIES, PLANET_IDS, SIGNS } from '../astro/zodiac'
import { DATA_LEVELS } from '../content/levels'
import { STRENGTH_LABELS } from '../content/meanings'
import { configFingerprint, DEFAULT_CONFIG, parseDominanceConfig, PRESETS, presetById, toConfigFile } from '../dominance/config'
import { computeDominance, ranksOf } from '../dominance/engine'
import { quietChart, simulatedCharts } from '../reading/fixtures/charts'
import { STRENGTH_POINTS } from '../reading/tensions'
import { EXAMPLE_BIRTH, resolveBirth, type BirthInput } from '../state/birth'
import { buildExport, type ExportInput } from './chartExport'
import { FIELD_LEVELS } from './fieldLevels'
import { aiPrompt, READING_CONTRACT, READING_NOTES, type PromptPart } from './readingNotes'

const resolved = resolveBirth(EXAMPLE_BIRTH)!
const place = { lat: EXAMPLE_BIRTH.lat, lon: EXAMPLE_BIRTH.lon }
const natal = computeChart(resolved.utcMs, place, DEFAULT_SETTINGS)
const generatedAt = new Date('2026-12-13T10:00:00Z')

const input = (patch: Partial<ExportInput> = {}): ExportInput => ({
  birth: EXAMPLE_BIRTH, resolved, natal, settings: DEFAULT_SETTINGS, bodies: BODY_IDS.filter((id) => id !== 'fortune'),
  generatedAt, maxLevel: 4, withPrompt: false, profile: DEFAULT_CONFIG, withDominance: false, ...patch,
})

describe('buildExport', () => {
  const data = buildExport(input())

  it('warns when the place did not follow the time of Paris', () => {
    const birth: BirthInput = { ...EXAMPLE_BIRTH, date: '1940-12-15', placeLabel: 'Lyon (69), France' }
    const warningsOf = (b: BirthInput) => buildExport(input({ birth: b, resolved: resolveBirth(b)! })).birth.warnings
    expect(warningsOf(birth).join(' ')).toMatch(/zone non occupée/)
    expect(warningsOf({ ...birth, zone: { kind: 'offset', minutes: 60 } })).toEqual([])
  })

  it('describes the birth instant and place', () => {
    expect(data.format).toBe('sky-chart-export')
    expect(data.version).toBe(1)
    expect(data.generatedAt).toBe('2026-12-13T10:00:00Z')
    expect(data.birth).toMatchObject({
      name: 'Exemple', localDate: '2000-01-01', localTime: '12:00', timeKnown: true, utc: '2000-01-01T11:00:00Z',
      timeZone: 'Europe/Paris', place: { label: 'Paris (75), France', latitude: 48.8534, longitude: 2.3488 }, warnings: [],
    })
    expect(data.birth.utcOffset).toMatch(/\+01:00/)
  })

  it('lists every planet and point whatever the application displays', () => {
    expect(data.points.map((p) => p.id)).toEqual([...BODY_IDS])
    expect(data.settings.bodies).not.toContain('fortune')
    expect(data.points.some((p) => p.id === 'fortune')).toBe(true)
  })

  it('reports the chart positions to the arc second', () => {
    for (const p of data.points) {
      const source = natal.points[p.id as keyof typeof natal.points]
      expect(p.position.longitude).toBeCloseTo(source.lon, 3)
      expect(p.house).toBe(source.house)
      expect(p.position.degree + p.position.minute / 60).toBeLessThanOrEqual(30)
    }
  })

  it('places the Sun in Capricorn and the Moon in Scorpio on 1 January 2000', () => {
    const sun = data.points.find((p) => p.id === 'sun')!
    const moon = data.points.find((p) => p.id === 'moon')!
    expect(sun.position.sign).toBe('capricorn')
    expect(sun.position.degree).toBe(10)
    expect(moon.position.sign).toBe('scorpio')
  })

  it('gives the angles and the twelve cusps, the Ascendant opening the first house', () => {
    expect(data.angles.map((a) => a.id)).toEqual(['asc', 'dsc', 'mc', 'ic'])
    expect(data.angles[0].position.text).toMatch(/^25°10' Poissons$/)
    expect(data.houses).toHaveLength(12)
    expect(data.houses[0].cusp.longitude).toBeCloseTo(data.angles[0].position.longitude, 3)
    expect(data.angles[1].position.longitude).toBeCloseTo((data.angles[0].position.longitude + 180) % 360, 3)
  })

  it('flags retrograde planets and leaves it empty for points that cannot be', () => {
    expect(data.points.find((p) => p.id === 'saturn')!.retrograde).toBe(true)
    expect(data.points.find((p) => p.id === 'sun')!.retrograde).toBe(false)
    for (const id of ['node', 'lilith', 'fortune']) expect(data.points.find((p) => p.id === id)!.retrograde).toBeNull()
    expect(data.points.find((p) => p.id === 'fortune')!.speed).toBeNull()
  })

  it('exports the aspects of the chart with their orb and phase', () => {
    expect(data.aspects).toHaveLength(natal.aspects.length)
    const orbs = data.aspects.map((a) => a.orb)
    expect(orbs).toEqual([...orbs].sort((a, b) => a - b))
    for (const a of data.aspects) {
      expect(a.orb).toBeLessThanOrEqual(a.maxOrb)
      expect(['applying', 'separating', null]).toContain(a.applying)
    }
    expect(data.aspects.some((a) => a.applying === 'applying')).toBe(true)
  })

  it('counts each element and mode over the ten planets and the two angles', () => {
    const total = (rows: Record<string, { count: number }>) => Object.values(rows).reduce((sum, r) => sum + r.count, 0)
    expect(total(data.balance.elements!)).toBe(12)
    expect(total(data.balance.modalities!)).toBe(12)
    const { above, below, east, west } = data.balance.hemispheres
    expect(above.length + below.length).toBe(PLANET_IDS.length)
    expect(east.length + west.length).toBe(PLANET_IDS.length)
  })

  it('declares a dominant only when it is clear among the ten planets', () => {
    expect(data.balance.dominantElements).toEqual([])
    expect(data.balance.dominantModalities).toEqual(['fixed'])
  })

  it('exports a kite and a mystic rectangle', () => {
    const figures = (longitudes: Parameters<typeof quietChart>[0]) => buildExport(input({ natal: quietChart(longitudes) })).patterns.map((p) => p.name)
    expect(figures({ sun: 0, moon: 120, mars: 240, venus: 180 })).toEqual(['Cerf-volant'])
    expect(figures({ sun: 0, moon: 60, mars: 180, venus: 240 })).toEqual(['Rectangle mystique'])
  })

  it('counts the Ascendant and the Midheaven in the figures when the birth time is known', () => {
    const chart = quietChart({ sun: 10, saturn: 190, asc: 100 })
    expect(buildExport(input({ natal: chart })).patterns).toMatchObject([{ type: 'tSquare', points: ['asc', 'sun', 'saturn'], maxOrb: 0 }])
    expect(buildExport(input({ natal: chart, birth: { ...EXAMPLE_BIRTH, timeUnknown: true } })).patterns).toEqual([])
  })

  describe('reading', () => {
    const { reading } = data

    it('gives the traits with their words and what they rest on', () => {
      expect(reading.traits!.map((t) => t.name)).toEqual(['Rigueur', 'Initiative', 'Confiance', 'Idéalisme', 'Sensibilité', 'Indépendance'])
      expect(reading.traits![0]).toEqual({
        name: 'Rigueur', quality: 'saturn', areas: 'l’affirmation de soi et les émotions', resource: 'constance, sens des responsabilités',
        excess: 'rigidité, dureté envers soi', strength: 'très fort', supports: ['Soleil trigone Saturne, 0,07°', 'Lune opposition Saturne, 2,43°'],
      })
    })

    it('gives the links between traits and the aspects that can make one', () => {
      expect(reading.traitLinks![0]).toMatchObject({ kind: 'contradiction', traits: ['Sensibilité', 'Indépendance'], figure: { type: 'tSquare', points: ['uranus', 'moon', 'saturn'] } })
      expect(reading.traitLinks![2]).toMatchObject({ kind: 'reinforcement', traits: ['Initiative', 'Confiance'], figure: null })
      expect(reading.factorAspects).toHaveLength(6)
    })

    it('gives the tensions with the score, the roles and the counterweights', () => {
      expect(reading.tensions!.map((t) => [t.a, t.aspect, t.b, t.score])).toEqual([
        ['moon', 'opposition', 'saturn', 5], ['moon', 'square', 'uranus', 4], ['saturn', 'quincunx', 'pluto', 3], ['saturn', 'square', 'uranus', 3], ['venus', 'square', 'mars', 1],
      ])
      expect(reading.tensions![0]).toMatchObject({ roles: { moon: ['luminary'], saturn: ['dominant'] }, mediators: ['sun'], supports: [], outOfSign: false })
      expect(reading.secondaryTensions).toHaveLength(3)
      expect(reading.structuralTensions!.map((t) => t.kind)).toEqual(['horizon', 'meridian'])
    })

    it('gives the quincunxes that it reads, which the list of aspects follows the settings for', () => {
      expect(data.aspects.some((a) => a.aspect === 'quincunx')).toBe(false)
      expect(reading.quincunxes.map((q) => q.text)).toEqual(['Saturne quinconce Pluton, 1,06° (fort)', 'Saturne quinconce Chiron, 1,22° (fort)'])
    })

    it('does not change with the aspects that the settings tick', () => {
      const settings = { ...DEFAULT_SETTINGS, aspects: [] }
      expect(buildExport(input({ settings, natal: computeChart(resolved.utcMs, place, settings) })).reading).toEqual(reading)
    })

    it('is the same whatever the profile in use, and whether or not the dominants are exported', () => {
      expect(buildExport(input({ withDominance: true })).reading).toEqual(reading)
      for (const chart of simulatedCharts(20)) {
        const [first, ...others] = PRESETS.map((profile) => buildExport(input({ natal: chart, profile })).reading)
        for (const other of others) expect(other).toEqual(first)
      }
    })
  })

  it('records the sect, the Moon phase and the ruler of the Ascendant', () => {
    expect(data.sky.sect).toBe('diurnal')
    expect(data.moonPhase.elongation).toBeGreaterThanOrEqual(0)
    expect(data.moonPhase.elongation).toBeLessThan(360)
    expect(data.ascendantRuler).toMatchObject({ sign: 'pisces', ruler: 'neptune', traditionalRuler: 'jupiter' })
  })

  it('ships the reading conventions', () => {
    expect(data.notes).toEqual(READING_NOTES)
    expect(data.moment).toBeUndefined()
    expect(data.events).toBeUndefined()
    expect(data.prompt).toBeUndefined()
    expect(data.dominance).toBeUndefined()
  })

  it('survives a JSON round trip unchanged, so it holds no NaN or undefined value', () => {
    expect(JSON.parse(JSON.stringify(data))).toEqual(data)
  })

  it('is deterministic', () => {
    expect(buildExport(input())).toEqual(data)
  })
})

describe('levels of the data', () => {
  const moment = { chart: computeChart(Date.UTC(2026, 11, 13, 10, 0), place, DEFAULT_SETTINGS, natal.houses), offsetMinutes: 60 }
  const exportAt = (maxLevel: ExportInput['maxLevel']) => buildExport(input({ maxLevel, moment, events: [], withPrompt: true, withDominance: true }))
  const ABOUT_THE_FILE = ['format', 'version', 'generatedAt', 'prompt', 'levels', 'notes']
  /** Path of every field, without the indexes of the lists. */
  const pathsOf = (value: unknown, path = ''): string[] => {
    if (Array.isArray(value)) return value.flatMap((item) => pathsOf(item, path))
    if (value === null || typeof value !== 'object') return []
    return Object.entries(value).flatMap(([key, child]) => {
      const at = path ? `${path}.${key}` : key
      return [at, ...pathsOf(child, at)]
    })
  }
  const parentOf = (path: string) => path.split('.').slice(0, -1).join('.')
  const levelOf = (path: string): number => FIELD_LEVELS[path] ?? levelOf(parentOf(path))
  const dataPaths = (data: object) => [...new Set(pathsOf(data))].filter((path) => !ABOUT_THE_FILE.includes(path.split('.')[0]))

  it('gives a level to every section, and none to a field that does not exist', () => {
    const full = exportAt(4)
    expect(Object.keys(full).filter((key) => !(key in FIELD_LEVELS))).toEqual(ABOUT_THE_FILE)
    expect(Object.keys(FIELD_LEVELS).filter((path) => !dataPaths(full).includes(path))).toEqual([])
  })

  it('never puts a field below the one that holds it, so that a level left out takes no lower one with it', () => {
    for (const path of Object.keys(FIELD_LEVELS).filter((path) => path.includes('.'))) {
      expect(FIELD_LEVELS[path], path).toBeGreaterThanOrEqual(levelOf(parentOf(path)))
    }
  })

  it.each([2, 3, 4] as const)('keeps every field up to level %i, unchanged, and none above', (maxLevel) => {
    const data = exportAt(maxLevel)
    expect(dataPaths(data)).toEqual(dataPaths(exportAt(4)).filter((path) => levelOf(path) <= maxLevel))
    expect(exportAt(4)).toMatchObject({ ...data, prompt: expect.any(String), levels: { fields: data.levels.fields } })
  })

  it('carries the scale and the level of its own fields', () => {
    const { levels } = exportAt(3)
    expect(levels.max).toBe(3)
    expect(levels.scale).toEqual(DATA_LEVELS.slice(0, 4).map(({ level, name, definition }) => ({ level, name, definition })))
    expect(levels.fields).toMatchObject({ birth: 0, points: 1, 'points.position.sign': 2, 'points.dignity': 3, dominance: 3 })
    expect(Object.values(levels.fields)).not.toContain(4)
    expect(buildExport(input()).levels.fields).not.toHaveProperty('moment')
  })

  it('leaves the words of the application out below level 4: traits, links, words of the tensions and of the balance', () => {
    const words = (maxLevel: ExportInput['maxLevel']) => JSON.stringify({ ...exportAt(maxLevel), prompt: '', notes: [] })
    for (const word of ['Rigueur', 'constance', 'Besoins émotionnels', 'Vie extérieure']) {
      expect(words(4), word).toContain(word)
      expect(words(3), word).not.toContain(word)
    }
  })

  it('leaves the tables and the weights of the tradition out below level 3', () => {
    const data = exportAt(2)
    expect(data).not.toHaveProperty('dominance')
    expect(data).not.toHaveProperty('ascendantRuler')
    expect(data.points[0]).not.toHaveProperty('dignity')
    expect(Object.keys(data.balance)).toEqual(['hemispheres'])
    expect(Object.keys(data.reading)).toEqual(['quincunxes'])
    expect(data.patterns).toEqual(exportAt(4).patterns)
  })
})

describe('buildExport options', () => {
  it('adds the analysis prompt on request', () => {
    expect(buildExport(input({ withPrompt: true })).prompt).toBe(aiPrompt({ doctrine: true, words: true, dominance: false, moment: false, events: false }))
    expect(buildExport(input())).not.toHaveProperty('prompt')
  })

  it('sends the chat instructions, then the whole reading contract', () => {
    const AI_PROMPT = buildExport(input({ withPrompt: true })).prompt!
    expect(AI_PROMPT).toMatch(/^Tu es un astrologue pédagogue\./)
    expect(AI_PROMPT.endsWith(`\n\n${READING_CONTRACT}`)).toBe(true)
    expect(AI_PROMPT.match(/^#{1,6} Contrat de lecture$/gm)).toHaveLength(1)
    for (const text of ['☉ Soleil', '♈ Bélier', '⚹ sextile', '⚸ Lilith']) expect(AI_PROMPT, text).toContain(text)
    expect(AI_PROMPT).toBe(AI_PROMPT.trim())
    expect(AI_PROMPT).not.toMatch(/[\u2013\u2014]/)
  })

  describe('analysis prompt, by content of the export', () => {
    const PARTS: PromptPart[] = ['doctrine', 'words', 'dominance', 'moment', 'events']
    const contents = Array.from({ length: 2 ** PARTS.length }, (_, bits) =>
      Object.fromEntries(PARTS.map((part, i) => [part, Boolean(bits & (1 << i))])) as Record<PromptPart, boolean>)
    const everything = contents.at(-1)!

    it.each(contents)('leaves no marker and no condition to the assistant, for %j', (content) => {
      const instructions = aiPrompt(content).split(`\n\n${READING_CONTRACT}`)[0]
      for (const leftover of ['<!--', '-->', '\n\n\n']) expect(instructions).not.toContain(leftover)
      expect(instructions).not.toMatch(/[Ss]i cette section|[Ss]i elles sont présentes|[Ss]i l'export ne contient/)
      for (const once of ['**Angles**', '**Dominantes**', '**Interprétation**', '**Tensions**']) expect(instructions.split(once), once).toHaveLength(2)
    })

    it('asks for the interpretation without the words of the application, and starts from them otherwise', () => {
      expect(aiPrompt({ ...everything, words: false })).toContain('l\'interprétation te revient entièrement')
      expect(aiPrompt({ ...everything, words: false })).not.toContain('Interprétation de SkyChart')
      expect(aiPrompt(everything)).toContain('pars des traits, des liens et des mots de la section « Interprétation de SkyChart »')
      expect(aiPrompt(everything)).not.toContain('l\'interprétation te revient entièrement')
    })

    it('gives the tables of the doctrine only when the export leaves it out, and they are those of the application', () => {
      expect(aiPrompt(everything)).not.toContain('Tables de la doctrine')
      const prompt = aiPrompt({ ...everything, doctrine: false, words: false, dominance: false })
      const exalted = (sign: number) => PLANET_IDS.filter((id) => EXALTATIONS[id] === sign).map((id) => BODIES[id].name)[0] ?? '-'
      SIGNS.forEach(({ name, element, modality, ruler, traditionalRuler }, i) => {
        const cells = [name, ELEMENTS[element].name, MODALITIES[modality].name, BODIES[traditionalRuler].name, BODIES[ruler].name, exalted(i), SIGNS[(i + 6) % 12].name]
        expect(prompt).toContain(`\n| ${cells.join(' | ')} |\n`)
      })
      const points = Object.entries(STRENGTH_POINTS).map(([strength, value]) => `${STRENGTH_LABELS[strength as Strength]} ${value}`).join(', ')
      expect(prompt).toContain(`Classe-les par points : ${points} ;`)
    })
  })

  describe('reading contract', () => {
    const plan = /```markdown\n([\s\S]*?)\n```/.exec(READING_CONTRACT)![1]
    const titles = (level: number) => [...plan.matchAll(new RegExp(`^#{${level}} (.+)$`, 'gm'))].map((match) => match[1])
    /** First cells of the rows of the table under a heading. */
    const firstCells = (heading: string) => READING_CONTRACT.split(`#### ${heading}\n`)[1].split('\n#### ')[0]
      .split('\n').filter((line) => line.startsWith('| ')).slice(2).map((line) => line.split(' | ')[0].slice(2))

    it('plans a portrait and the personality first, then eight steps and twelve themes', () => {
      expect(titles(2)).toEqual([
        'Avertissement', 'Portrait', 'Personnalité', 'Signatures principales', 'Partie 1 - Lecture en 8 étapes', 'Partie 2 - Thématiques', 'Limites et fiabilité',
      ])
      expect(titles(3).filter((title) => /^Étape \d - /.test(title))).toHaveLength(8)
      expect(titles(3)).toHaveLength(20)
      expect(titles(4)).toEqual([...PLANET_IDS.map((id) => BODIES[id].name), 'Points secondaires', 'Figures'])
    })

    it('gives the factors of every theme of the plan', () => {
      expect(firstCells('Facteurs par thématique')).toEqual(titles(3).slice(8))
    })

    it('describes only sections of the plan', () => {
      const known = [...titles(2), ...titles(3).map((title) => title.replace(/^(Étape \d) - .+/, '$1')), 'Lignes Source et Méthode', 'Thématiques']
      for (const cell of firstCells('Contenu des sections')) expect(known).toContain(cell)
    })

    it('links the personality traits that contradict or reinforce each other, with their source', () => {
      const personality = READING_CONTRACT.split('\n| Personnalité | ')[1].split('\n')[0]
      expect(personality).toContain('Traits, Lien, Appui, Force')
      expect(personality).toContain('« contradiction » ou « renforcement »')
      expect(READING_CONTRACT).toMatch(/\*\*Liens entre traits\*\* :.*la figure et ses astres/)
      expect(buildExport(input({ withPrompt: true })).prompt).toContain('chaque contradiction ou renforcement entre traits cite sa figure ou son aspect')
    })

    it('keeps its own headings below those of the export', () => {
      expect(READING_CONTRACT.replace(plan, '')).not.toMatch(/^#{1,2} /m)
    })
  })

  describe('dominants', () => {
    const data = buildExport(input({ profile: DEFAULT_CONFIG, withDominance: true }))
    const dominance = data.dominance!
    const result = computeDominance(natal, DEFAULT_CONFIG)

    it('ranks the natal planets with the profile given, to four decimals', () => {
      expect(dominance.methodology).toEqual(result.methodology)
      expect(dominance.planets.map((p) => p.id)).toEqual(result.planets.map((p) => p.id))
      dominance.planets.forEach((p, i) => {
        expect(p.rank).toBe(i + 1)
        expect(p.total).toBe(Number(result.planets[i].total.toFixed(4)))
        expect(p.contributions).toHaveLength(result.planets[i].contributions.length)
      })
    })

    it('explains every contribution in words', () => {
      for (const p of dominance.planets) {
        for (const c of p.contributions) {
          expect(c.text.length).toBeGreaterThan(5)
          expect(c.text).not.toMatch(/undefined|NaN/)
        }
      }
      expect(dominance.dispositors.text.length).toBeGreaterThan(1)
    })

    it('gives the rank of each planet under every shipped profile', () => {
      expect(dominance.presets.map((p) => p.id)).toEqual(PRESETS.map((p) => p.id))
      const traditional = ranksOf(computeDominance(natal, presetById('traditional')!))
      for (const p of dominance.planets) {
        expect(Object.keys(p.presetRanks)).toEqual(PRESETS.map((x) => x.id))
        expect(p.presetRanks[DEFAULT_CONFIG.id]).toBe(p.rank)
        expect(p.presetRanks.traditional).toBe(traditional[p.id as keyof typeof traditional])
      }
    })

    it('gives the scores, the parts and the dispositors of every shipped profile', () => {
      expect(dominance.profiles.map((p) => p.id)).toEqual(PRESETS.map((p) => p.id))
      dominance.profiles.forEach((profile, i) => {
        const expected = computeDominance(natal, PRESETS[i])
        expect(profile).toMatchObject(expected.methodology)
        expect(profile.planets.map((p) => p.id)).toEqual(expected.planets.map((p) => p.id))
        profile.planets.forEach((p, k) => {
          expect(p.rank).toBe(k + 1)
          expect(p.total).toBe(Number(expected.planets[k].total.toFixed(4)))
          expect(Object.values(p.families).reduce((sum, f) => sum + f.weighted, 0)).toBeCloseTo(p.total, 3)
          expect(dominance.planets.find((x) => x.id === p.id)!.presetRanks[profile.id]).toBe(p.rank)
        })
        expect(profile.dispositors).toMatchObject({ system: PRESETS[i].rulershipSystem, final: expected.dispositors.final })
        const imported = parseDominanceConfig(JSON.parse(JSON.stringify(toConfigFile(profile.config))))!
        expect(configFingerprint(imported.config)).toBe(profile.fingerprint)
      })
    })

    it('gives the same profiles whatever the active one, customized included', () => {
      const custom = { ...DEFAULT_CONFIG, id: 'custom', label: 'Personnalisé', weights: { ...DEFAULT_CONFIG.weights, aspects: 80 } }
      for (const active of [...PRESETS, custom]) {
        expect(buildExport(input({ profile: active, withDominance: true })).dominance!.profiles, active.id).toEqual(dominance.profiles)
      }
    })

    it('compares the ranks with the active profile too, absent from the shipped ones when customized', () => {
      const custom = { ...DEFAULT_CONFIG, id: 'custom', label: 'Personnalisé' }
      const exported = buildExport(input({ profile: custom, withDominance: true })).dominance!
      expect(Object.keys(exported.planets[0].presetRanks)).not.toContain(exported.methodology.id)
      const rule = READING_CONTRACT.split('\n- **Planète dominante** : ')[1].split('\n')[0]
      expect(rule).toMatch(/^compare ses rangs selon les profils fournis et selon le profil actif\./)
    })

    it('carries the exact profile, which imports back with the same fingerprint', () => {
      const parsed = parseDominanceConfig(JSON.parse(JSON.stringify(toConfigFile(dominance.config))))!
      expect(parsed.issues).toEqual([])
      expect(configFingerprint(parsed.config)).toBe(dominance.methodology.fingerprint)
    })

    it('survives a JSON round trip unchanged', () => {
      expect(JSON.parse(JSON.stringify(data))).toEqual(data)
    })

    it('warns when the birth time is unknown', () => {
      const unknown = buildExport(input({ birth: { ...EXAMPLE_BIRTH, timeUnknown: true }, withDominance: true }))
      expect(unknown.dominance!.warnings.join(' ')).toMatch(/Heure de naissance inconnue/)
      expect(dominance.warnings.join(' ')).not.toMatch(/Heure de naissance inconnue/)
    })
  })

  it('adds the displayed moment read against the natal houses, with transit aspects', () => {
    const momentMs = Date.UTC(2026, 11, 13, 10, 0)
    const chart = computeChart(momentMs, place, DEFAULT_SETTINGS, natal.houses)
    const data = buildExport(input({ moment: { chart, offsetMinutes: 60 } }))
    expect(data.moment!.utc).toBe('2026-12-13T10:00:00Z')
    expect(data.moment!.local).toMatch(/2026/)
    expect(data.moment!.points).toHaveLength(BODY_IDS.length)
    for (const p of data.moment!.points) expect(p.house).toBe(chart.points[p.id as keyof typeof chart.points].house)
    expect(JSON.parse(JSON.stringify(data))).toEqual(data)
  })

  it('writes the events of a period in local time with a plain description', () => {
    const from = Date.UTC(2026, 0, 1)
    const to = Date.UTC(2026, 6, 1)
    const events = findEvents(from, to, {
      place, system: 'placidus', bodies: ['jupiter', 'saturn'], angles: false, natal, aspects: ['conjunction', 'trine', 'square', 'opposition'],
      natalTargets: [...PLANET_IDS, 'asc', 'mc'],
    })
    expect(events.length).toBeGreaterThan(0)
    const data = buildExport(input({ events, offsetAt: () => 60 }))
    expect(data.events).toHaveLength(events.length)
    for (const e of data.events!) {
      expect(e.utc).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
      expect(e.precision).toMatch(/^(hour|day)$/)
      expect(e.local).toMatch(e.precision === 'hour' ? /, vers \d{1,2} h$/ : /\d{4}$/)
      expect(e.description.length).toBeGreaterThan(5)
      expect(e.description).not.toMatch(/undefined|NaN/)
    }
  })

  it('warns when the birth time is unknown', () => {
    const unknown: BirthInput = { ...EXAMPLE_BIRTH, timeUnknown: true }
    const data = buildExport(input({ birth: unknown }))
    expect(data.birth.timeKnown).toBe(false)
    expect(data.birth.warnings.join(' ')).toMatch(/Heure de naissance inconnue/)
  })

  it('warns when Placidus is replaced by Porphyry at a polar latitude', () => {
    const polar: BirthInput = { ...EXAMPLE_BIRTH, lat: 70, lon: 25, zone: { kind: 'offset', minutes: 60 } }
    const polarResolved = resolveBirth(polar)!
    const chart = computeChart(polarResolved.utcMs, { lat: 70, lon: 25 }, DEFAULT_SETTINGS)
    const data = buildExport(input({ birth: polar, resolved: polarResolved, natal: chart }))
    expect(data.settings.houseSystem).toBe('placidus')
    expect(data.settings.housesUsed).toBe('porphyry')
    expect(data.birth.warnings.join(' ')).toMatch(/Placidus n’est pas défini/)
    expect(data.birth.timeZone).toBe('décalage manuel UTC+01:00')
  })

  it('describes local mean time', () => {
    const lmt: BirthInput = { ...EXAMPLE_BIRTH, zone: { kind: 'lmt' } }
    const data = buildExport(input({ birth: lmt, resolved: resolveBirth(lmt)! }))
    expect(data.birth.timeZone).toBe('heure moyenne locale')
  })
})

describe('buildExport on the Swiss Ephemeris reference charts', () => {
  type Reference = (typeof reference)[number]
  const exportOf = (ref: Reference, lilithType: 'mean' | 'true') => {
    const birth: BirthInput = {
      name: '', date: ref.utc.slice(0, 10), time: ref.utc.slice(11, 16), timeUnknown: false, placeLabel: 'Référence',
      lat: ref.lat, lon: ref.lon, zone: { kind: 'offset', minutes: 0 },
    }
    const at = resolveBirth(birth)!
    const settings = { ...DEFAULT_SETTINGS, lilithType }
    const chart = computeChart(at.utcMs, { lat: ref.lat, lon: ref.lon }, settings)
    return { chart, data: buildExport({ ...input(), birth, resolved: at, natal: chart, settings }) }
  }
  const point = (data: ReturnType<typeof buildExport>, id: string) => data.points.find((p) => p.id === id)!

  it.each(reference)('flags exactly the points less than 1° from a cusp at $utc', (ref) => {
    const { chart, data } = exportOf(ref, 'mean')
    for (const p of data.points) {
      const near = nearestCusp(chart.points[p.id as keyof typeof chart.points].lon, chart.houses.cusps)
      expect(p.nearCusp !== null, p.id).toBe(Math.abs(near.distance) < 1)
    }
  })

  it.each(reference)('puts each angle in the house it opens at $utc', (ref) => {
    const { chart, data } = exportOf(ref, 'mean')
    const houses = Object.fromEntries(data.angles.map((a) => [a.id, a.house]))
    expect(['placidus', 'porphyry']).toContain(chart.houses.system)
    expect(houses).toEqual({ asc: 1, ic: 4, dsc: 7, mc: 10 })
  })

  it('flags Mars 6 arcminutes before the cusp of house VIII in Reykjavik on 3 November 2029', () => {
    const mars = point(exportOf(reference.find((r) => r.utc.startsWith('2029'))!, 'mean').data, 'mars')
    expect(mars.house).toBe(7)
    expect(mars.nearCusp?.house).toBe(8)
    expect(mars.nearCusp!.distance).toBeCloseTo(-0.1, 1)
  })

  it.each(reference)('names and computes the Lilith variant of the settings at $utc', (ref) => {
    const mean = exportOf(ref, 'mean').data
    const real = exportOf(ref, 'true').data
    expect(point(mean, 'lilith').name).toBe('Lilith moyenne')
    expect(Math.abs(diff180(ref.bodies.lilith.lon, point(mean, 'lilith').position.longitude))).toBeLessThan(0.05)
    expect(point(real, 'lilith').name).toBe('Lilith vraie')
    expect(Math.abs(diff180(ref.bodies.trueLilith.lon, point(real, 'lilith').position.longitude))).toBeLessThan(0.2)
    expect(real.settings.lilithType).toBe('true')
    expect(point(mean, 'node').name).toBe('Nœud Nord vrai')
  })

  it('writes positions to the second as well', () => {
    for (const p of exportOf(reference[0], 'mean').data.points) {
      expect(p.position.textSeconds).toMatch(/^\d{1,2}°\d{2}'\d{2}" \S+$/)
      expect(p.position.textSeconds.startsWith(p.position.text.split(' ')[0])).toBe(true)
    }
  })
})
