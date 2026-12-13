// Tests of the export file names.
import { describe, expect, it } from 'vitest'
import { exportFileName } from './files'

describe('exportFileName', () => {
  it('builds a name from the person and the birth date', () => {
    expect(exportFileName('Marie Curie', '1867-11-07', 'md')).toBe('theme-marie-curie-1867-11-07.md')
    expect(exportFileName('Marie Curie', '1867-11-07', 'json')).toBe('theme-marie-curie-1867-11-07.json')
  })

  it('removes accents and unsafe characters', () => {
    expect(exportFileName('Éloïse d’Été / Œuvre?', '2000-01-01', 'md')).toBe('theme-eloise-d-ete-uvre-2000-01-01.md')
    expect(exportFileName('../../etc/passwd', '2000-01-01', 'md')).toBe('theme-etc-passwd-2000-01-01.md')
  })

  it('falls back to the date alone when the name is empty or has no usable character', () => {
    expect(exportFileName('', '2000-01-01', 'md')).toBe('theme-2000-01-01.md')
    expect(exportFileName('???', '2000-01-01', 'md')).toBe('theme-2000-01-01.md')
  })

  it('cuts very long names without leaving a trailing hyphen', () => {
    const file = exportFileName('a'.repeat(39) + ' bbbbbbbb', '2000-01-01', 'md')
    expect(file).toBe(`theme-${'a'.repeat(39)}-2000-01-01.md`)
  })

  it('ignores a malformed date', () => {
    expect(exportFileName('Test', 'not a date', 'json')).toBe('theme-test.json')
  })
})
