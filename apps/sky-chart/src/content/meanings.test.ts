// Tests of the meanings: the grid of strengths is the one of the reading contract, and the phases of the Moon say where they begin.
import { describe, expect, it } from 'vitest'
import { CLEAR_LEAD } from '../astro/analysis'
import { strengthOf } from '../astro/aspects'
import { READING_CONTRACT } from '../export/readingNotes'
import { MOON_PHASES, STRENGTH_LABELS } from './meanings'

describe('thresholds of the reading contract', () => {
  it('gives an aspect the word of the contract, limits included', () => {
    const rows = [...READING_CONTRACT.matchAll(/^\| (Moins de|\d+° (?:à moins de|ou plus)) ?(?:(\d+)°)? \| (.+) \|$/gm)]
    expect(rows).toHaveLength(5)
    for (const [, start, end, word] of rows) {
      const from = Number.parseInt(start, 10) || 0
      expect(STRENGTH_LABELS[strengthOf(from)], start).toBe(word)
      expect(STRENGTH_LABELS[strengthOf(end ? Number(end) - 0.001 : 30)], start).toBe(word)
    }
  })

  it('asks for the same lead to name a dominant element or mode', () => {
    expect(READING_CONTRACT).toContain(`La dominante est nette avec ${CLEAR_LEAD} planètes d'écart ou plus`)
  })
})

describe('MOON_PHASES', () => {
  it('describes the phases that an exact aspect opens as what follows it', () => {
    expect(MOON_PHASES.filter((_, i) => i % 2 === 0).map((p) => p.text.split(' :')[0])).toEqual([
      'À partir de la conjonction au Soleil', 'À partir du carré croissant', 'À partir de l’opposition', 'À partir du carré décroissant',
    ])
  })
})
