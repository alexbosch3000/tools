// Checks birth validation, shared link round trips and defensive parsing of stored state.
import { describe, expect, it } from 'vitest'
import { decodeShare, encodeShare, EXAMPLE_BIRTH, parseBirth, resolveBirth, validateBirth } from './birth'
import { DEFAULT_PREFERENCES, parseStoredState } from './storage'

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
  it('falls back to defaults on garbage', () => {
    expect(parseStoredState('{oops')).toEqual({ current: null, saved: [], preferences: DEFAULT_PREFERENCES })
  })

  it('keeps valid entries and drops invalid ones', () => {
    const raw = JSON.stringify({
      current: EXAMPLE_BIRTH,
      saved: [{ id: 'a', birth: EXAMPLE_BIRTH }, { id: 'b', birth: { date: 'bad' } }],
      preferences: { chart: { houseSystem: 'koch', orbFactor: 9, aspects: ['trine', 'nope'] }, bodies: ['sun', 'pluto', 'x'] },
    })
    const state = parseStoredState(raw)
    expect(state.current).toEqual(EXAMPLE_BIRTH)
    expect(state.saved.map((s) => s.id)).toEqual(['a'])
    expect(state.preferences.chart.houseSystem).toBe('koch')
    expect(state.preferences.chart.orbFactor).toBe(1)
    expect(state.preferences.chart.aspects).toEqual(['trine'])
    expect(state.preferences.bodies).toEqual(['sun', 'pluto'])
  })
})
