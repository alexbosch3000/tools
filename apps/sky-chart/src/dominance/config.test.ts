// Checks the validation of dominance profiles read from storage or a file, and their fingerprint.
import { describe, expect, it } from 'vitest'
import {
  configFingerprint, CONFIG_FORMAT, DEFAULT_CONFIG, hasReadableVersion, matchingPreset, mixesDoctrines, parseDominanceConfig, PRESETS, presetById, renameIfEdited, toConfigFile, weightShares,
} from './config'

const parse = (value: unknown) => parseDominanceConfig(value)

describe('parseDominanceConfig', () => {
  it('reads every preset back from its file without change', () => {
    for (const preset of PRESETS) {
      const parsed = parse(JSON.parse(JSON.stringify(toConfigFile(preset))))!
      expect(parsed.issues).toEqual([])
      expect(parsed.config).toEqual(preset)
    }
  })

  it('refuses what is not a profile', () => {
    expect(parse(null)).toBeNull()
    expect(parse([1, 2])).toBeNull()
    expect(parse('{}')).toBeNull()
    expect(parse({ format: 'sky-chart-export' })).toBeNull()
  })

  it('recognises the version of the file format', () => {
    expect(hasReadableVersion(toConfigFile(DEFAULT_CONFIG))).toBe(true)
    expect(hasReadableVersion({ weights: { angularity: 70 } })).toBe(true)
    expect(hasReadableVersion({ ...toConfigFile(DEFAULT_CONFIG), formatVersion: 2 })).toBe(false)
    expect(hasReadableVersion({ ...toConfigFile(DEFAULT_CONFIG), formatVersion: '1' })).toBe(false)
  })

  it('fills missing fields with the default profile, silently', () => {
    const parsed = parse({ format: CONFIG_FORMAT, weights: { angularity: 70 } })!
    expect(parsed.issues).toEqual([])
    expect(parsed.config.weights).toEqual({ ...DEFAULT_CONFIG.weights, angularity: 70 })
    expect(parsed.config.dignities).toEqual(DEFAULT_CONFIG.dignities)
  })

  it('replaces out-of-range and mistyped fields, and says which', () => {
    const parsed = parse({
      weights: { angularity: -5, aspects: '25' },
      rulershipSystem: 'hellenistic',
      angularity: { maxOrb: 90, decay: 'cubic', angleWeights: 'all' },
      aspects: { includeAngles: 'yes', cap: 0 },
      dignities: { floor: 3, stationRatio: 2 },
    })!
    expect(parsed.config.weights.angularity).toBe(DEFAULT_CONFIG.weights.angularity)
    expect(parsed.config.rulershipSystem).toBe('traditional')
    expect(parsed.config.angularity.maxOrb).toBe(15)
    expect(parsed.config.aspects.cap).toBe(DEFAULT_CONFIG.aspects.cap)
    expect(parsed.issues).toEqual([
      'rulershipSystem : une valeur parmi traditional, modern',
      'weights.angularity : nombre attendu entre 0 et 100',
      'weights.aspects : nombre attendu entre 0 et 100',
      'angularity.maxOrb : nombre attendu entre 0 et 30',
      'angularity.decay : une valeur parmi linear, step',
      'angularity.angleWeights : objet attendu',
      'dignities.stationRatio : nombre attendu entre 0 et 1',
      'dignities.floor : nombre attendu entre -1000 et 0',
      'aspects.includeAngles : booléen attendu',
      'aspects.cap : nombre attendu entre 0.1 et 1000',
    ])
  })

  it('keeps only the known aspect types, completing each one', () => {
    const parsed = parse({ aspects: { types: { trine: { orb: 6 }, novile: { orb: 1, weight: 1 } } } })!
    expect(parsed.config.aspects.types).toEqual({ trine: { orb: 6, weight: 0 } })
    expect(parsed.issues).toEqual(['aspects.types.novile : aspect inconnu, ignoré'])
  })

  it('drops unknown fields and sanitises the name, label and version', () => {
    const parsed = parse({ id: 'Mon Profil!', label: `  a\nlabel ${'x'.repeat(80)}`, version: 'v2', script: '<b>' })!
    expect(parsed.config).not.toHaveProperty('script')
    expect(parsed.config.id).toBe('custom')
    expect(parsed.config.label).toHaveLength(60)
    expect(parsed.config.label.startsWith('a label')).toBe(true)
    expect(parsed.config.version).toBe('1.0.0')
  })
})

describe('configFingerprint', () => {
  it('is eight hexadecimal digits, stable across key order', () => {
    const reverse = (value: unknown): unknown => (typeof value === 'object' && value !== null
      ? Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, reverse(v)]))
      : value)
    const reordered = reverse(DEFAULT_CONFIG) as typeof DEFAULT_CONFIG
    expect(JSON.stringify(reordered)).not.toBe(JSON.stringify(DEFAULT_CONFIG))
    expect(configFingerprint(DEFAULT_CONFIG)).toMatch(/^[0-9a-f]{8}$/)
    expect(configFingerprint(reordered)).toBe(configFingerprint(DEFAULT_CONFIG))
  })

  it('changes with a scoring parameter, not with the name', () => {
    const renamed = { ...DEFAULT_CONFIG, id: 'mine', label: 'Mine', version: '2.0.0' }
    expect(configFingerprint(renamed)).toBe(configFingerprint(DEFAULT_CONFIG))
    const changed = { ...DEFAULT_CONFIG, weights: { ...DEFAULT_CONFIG.weights, dignities: 11 } }
    expect(configFingerprint(changed)).not.toBe(configFingerprint(DEFAULT_CONFIG))
  })

  it('tells the presets apart', () => {
    expect(new Set(PRESETS.map(configFingerprint)).size).toBe(PRESETS.length)
    expect(presetById('modern')?.rulershipSystem).toBe('modern')
  })
})

describe('renameIfEdited', () => {
  it('keeps a preset as it is', () => {
    expect(renameIfEdited(DEFAULT_CONFIG)).toBe(DEFAULT_CONFIG)
  })

  it('renames an edited preset, which no longer matches any', () => {
    const edited = renameIfEdited({ ...DEFAULT_CONFIG, weights: { ...DEFAULT_CONFIG.weights, aspects: 30 } })
    expect(edited.id).toBe('custom')
    expect(edited.label).toBe('Personnalisé (d’après Hypothèse 40/25/25/10)')
    expect(matchingPreset(edited)).toBeUndefined()
    expect(renameIfEdited(edited)).toBe(edited)
  })

  it('gives a preset its name back when the edit is undone', () => {
    const traditional = presetById('traditional')!
    const edited = renameIfEdited({ ...traditional, rulershipSystem: 'modern' })
    expect(edited.id).toBe('custom')
    expect(renameIfEdited({ ...edited, rulershipSystem: 'traditional' })).toEqual(traditional)
  })

  it('takes the name of a preset away from a file with other parameters', () => {
    const { config } = parse({ ...toConfigFile(presetById('traditional')!), rulershipSystem: 'modern' })!
    expect(config.id).toBe('traditional')
    expect(renameIfEdited(config)).toMatchObject({ id: 'custom', label: 'Personnalisé (d’après Traditionnel (points de Lilly))' })
  })

  it('recognises a renamed copy of a preset', () => {
    expect(matchingPreset({ ...presetById('modern')!, id: 'copy', label: 'Copie' })?.id).toBe('modern')
  })
})

describe('mixesDoctrines', () => {
  const traditional = presetById('traditional')!

  it('is true for modern rulers with the dignities of the seven traditional planets, and only then', () => {
    const mixed = (rulershipSystem: 'traditional' | 'modern') => PRESETS.filter((p) => mixesDoctrines({ ...p, rulershipSystem })).map((p) => p.id)
    expect(mixed('modern')).toEqual(['traditional'])
    expect(mixed('traditional')).toEqual([])
  })

  it('is false when the dignities do not count', () => {
    expect(mixesDoctrines({ ...traditional, rulershipSystem: 'modern', weights: { ...traditional.weights, dignities: 0 } })).toBe(false)
  })
})

describe('weightShares', () => {
  it('turns the weights into percentages', () => {
    expect(weightShares(DEFAULT_CONFIG)).toEqual({ angularity: 40, aspects: 25, rulerships: 25, dignities: 10 })
    expect(weightShares({ ...DEFAULT_CONFIG, weights: { angularity: 1, aspects: 1, rulerships: 0, dignities: 2 } }).dignities).toBe(50)
    expect(Object.values(weightShares({ ...DEFAULT_CONFIG, weights: { angularity: 0, aspects: 0, rulerships: 0, dignities: 0 } }))).toEqual([0, 0, 0, 0])
  })
})
