// Checks birth validation, shared link round trips and defensive parsing of stored state.
import { describe, expect, it } from 'vitest'
import { BLANK_BIRTH, birthFormStart, decodeShare, encodeShare, EXAMPLE_BIRTH, parseBirth, resolveBirth, validateBirth } from './birth'
import { presetById } from '../dominance/config'
import { DEFAULT_DOMINANCE, DEFAULT_PREFERENCES, parseStoredState } from './storage'

describe('birth', () => {
  it('resolves the example to UTC', () => {
    expect(new Date(resolveBirth(EXAMPLE_BIRTH)!.utcMs).toISOString()).toBe('2000-01-01T11:00:00.000Z')
  })

  it('rejects dates outside 1900-2030 and unknown zones', () => {
    expect(validateBirth({ ...EXAMPLE_BIRTH, date: '1899-12-31' })).toBe('range')
    expect(validateBirth({ ...EXAMPLE_BIRTH, date: '2031-01-01' })).toBe('range')
    expect(validateBirth({ ...EXAMPLE_BIRTH, zone: { kind: 'iana', zone: 'Mars/Olympus' } })).toBe('zone')
    expect(validateBirth({ ...EXAMPLE_BIRTH, lat: 91 })).toBe('place')
  })

  it('round-trips a shared link with accents', () => {
    const birth = { ...EXAMPLE_BIRTH, name: 'Hélène', placeLabel: 'Montluçon (03), France' }
    expect(decodeShare(encodeShare(birth))).toEqual(birth)
  })

  it('rejects tampered links and data', () => {
    expect(decodeShare('not base64 at all!')).toBeNull()
    expect(parseBirth({ ...EXAMPLE_BIRTH, lat: 'x' })).toBeNull()
    expect(parseBirth({ ...EXAMPLE_BIRTH, zone: { kind: 'other' } })).toBeNull()
  })
})

describe('parseStoredState', () => {
  it('keeps the chosen orb set, and the default one for settings saved without it', () => {
    const setOf = (chart: object) => parseStoredState(JSON.stringify({ preferences: { chart } })).preferences.chart.orbSet
    expect(setOf({ orbSet: 'astrotheme' })).toBe('astrotheme')
    expect(setOf({ houseSystem: 'koch' })).toBe('skychart')
  })

  it('falls back to defaults on garbage', () => {
    expect(parseStoredState('{oops')).toEqual({ current: null, saved: [], preferences: DEFAULT_PREFERENCES })
  })

  it('keeps valid entries and drops invalid ones', () => {
    const raw = JSON.stringify({
      current: EXAMPLE_BIRTH,
      saved: [{ id: 'a', birth: EXAMPLE_BIRTH }, { id: 'b', birth: { date: 'bad' } }],
      preferences: { chart: { houseSystem: 'koch', orbFactor: 9, orbSet: 'nope', aspects: ['trine', 'nope'] }, bodies: ['sun', 'pluto', 'x'] },
    })
    const state = parseStoredState(raw)
    expect(state.current).toEqual(EXAMPLE_BIRTH)
    expect(state.saved.map((s) => s.id)).toEqual(['a'])
    expect(state.preferences.chart.houseSystem).toBe('koch')
    expect(state.preferences.chart.orbFactor).toBe(1)
    expect(state.preferences.chart.orbSet).toBe('skychart')
    expect(state.preferences.chart.aspects).toEqual(['trine'])
    expect(state.preferences.bodies).toEqual(['sun', 'pluto'])
  })
})

describe('birthFormStart', () => {
  const mine = { ...EXAMPLE_BIRTH, name: 'Autre', placeLabel: 'Lyon (69), France', lat: 45.764, lon: 4.8357 }

  it('opens a blank form over the example, so that nothing of it is kept by mistake', () => {
    expect(birthFormStart(EXAMPLE_BIRTH, false, true)).toBe(BLANK_BIRTH)
    expect(birthFormStart(EXAMPLE_BIRTH, true, true)).toBe(BLANK_BIRTH)
    expect(BLANK_BIRTH.name).toBe('')
    expect(BLANK_BIRTH.placeLabel).toBe('')
  })

  it('opens a blank form for a new chart and the current birth to edit it', () => {
    expect(birthFormStart(mine, false, false)).toBe(BLANK_BIRTH)
    expect(birthFormStart(mine, true, false)).toBe(mine)
  })

  it('cannot be submitted blank', () => {
    expect(validateBirth(BLANK_BIRTH)).toBe('date')
    expect(validateBirth({ ...BLANK_BIRTH, date: '2000-01-01', time: '12:00' })).toBe('place')
  })
})

describe('Lilith setting', () => {
  const stored = (lilithType: unknown) => JSON.stringify({ preferences: { chart: { lilithType } } })

  it('keeps the true Lilith and defaults to the mean one', () => {
    expect(parseStoredState(stored('true')).preferences.chart.lilithType).toBe('true')
    expect(parseStoredState(stored('mean')).preferences.chart.lilithType).toBe('mean')
    expect(parseStoredState(stored('osculating')).preferences.chart.lilithType).toBe('mean')
    expect(DEFAULT_PREFERENCES.chart.lilithType).toBe('mean')
  })
})

describe('dominance preferences', () => {
  const stored = (dominance: unknown) => JSON.stringify({ preferences: { dominance } })

  it('defaults when absent, as in states saved before the Dominantes view', () => {
    expect(parseStoredState(JSON.stringify({ preferences: {} })).preferences.dominance).toEqual(DEFAULT_DOMINANCE)
  })

  it('keeps a valid profile and comparison', () => {
    const modern = presetById('modern')!
    const dominance = parseStoredState(stored({ config: modern, compareWith: 'custom-dominance' })).preferences.dominance
    expect(dominance).toEqual({ config: modern, compareWith: 'custom-dominance' })
  })

  it('gives a preset stored under another name its name back', () => {
    const preset = presetById('traditional')!
    const renamed = { ...preset, id: 'custom', label: 'Personnalisé (d’après Traditionnel (points de Lilly))' }
    expect(parseStoredState(stored({ config: renamed })).preferences.dominance.config).toEqual(preset)
  })

  it('repairs a tampered profile and an unknown comparison', () => {
    const dominance = parseStoredState(stored({ config: { weights: { angularity: 1e9 } }, compareWith: 'astrodienst' })).preferences.dominance
    expect(dominance.config.weights).toEqual(DEFAULT_DOMINANCE.config.weights)
    expect(dominance.compareWith).toBe('traditional')
    expect(parseStoredState(stored({ config: 'x' })).preferences.dominance.config).toEqual(DEFAULT_DOMINANCE.config)
  })
})
