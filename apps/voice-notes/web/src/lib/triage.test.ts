// Inbox sorting, polling only while something is being processed, labels of notes.
import { describe, expect, it } from 'vitest'
import type { Schemas } from '../api/client.ts'
import { canAskAi, noteLabel, refreshInterval, sortInbox, suggestionReason } from './triage.ts'

const note = (id: string, stage: Schemas['Stage'], capturedAt: string, title: string | null = null): Schemas['Note'] => ({
  id, source: 'AUDIO', capturedAt, stage, status: 'INBOX', noAi: false, rawText: null, text: null, title,
  themeId: null, hasAudio: true, attempts: 0, nextAttemptAt: null, suggestion: { themeId: null, source: null, newTheme: null, title: null, text: null, intent: null },
})

describe('sortInbox', () => {
  it('splits by stage, newest first', () => {
    const inbox = sortInbox([
      note('a', 'TRANSCRIBED', '2026-11-01T08:00:00Z'),
      note('b', 'RECEIVED', '2026-11-02T08:00:00Z'),
      note('c', 'TRANSCRIBED', '2026-11-03T08:00:00Z'),
      note('d', 'FAILED', '2026-11-01T09:00:00Z'),
    ])
    expect(inbox.ready.map((n) => n.id)).toEqual(['c', 'a'])
    expect(inbox.processing.map((n) => n.id)).toEqual(['b'])
    expect(inbox.failed.map((n) => n.id)).toEqual(['d'])
  })
})

describe('refreshInterval', () => {
  it('polls only while a note waits for its transcript', () => {
    expect(refreshInterval([note('a', 'RECEIVED', '2026-11-01T08:00:00Z')])).toBe(5000)
    expect(refreshInterval([note('a', 'TRANSCRIBED', '2026-11-01T08:00:00Z')])).toBe(false)
    expect(refreshInterval(undefined)).toBe(false)
  })

  it('polls until a transcribed note in the inbox has its suggestion', () => {
    const waiting = { ...note('a', 'TRANSCRIBED', '2026-11-01T08:00:00Z'), suggestion: null }
    expect(refreshInterval([waiting])).toBe(5000)
    expect(refreshInterval([{ ...waiting, themeId: 1 }])).toBe(false)
    expect(refreshInterval([{ ...waiting, status: 'FILED' }])).toBe(false)
  })
})

describe('suggestionReason', () => {
  it('names where the suggestion comes from', () => {
    expect(suggestionReason('HISTORY')).toBe('comme vos notes semblables')
    expect(suggestionReason('RULE')).toBe('d’après ses mots-clés')
    expect(suggestionReason('AI')).toBe('proposé par l’IA')
  })
})

describe('canAskAi', () => {
  const ai: Schemas['Ai'] = {
    enabled: true, model: 'claude-haiku-5-5', effort: 'low', clarify: 'MANUAL', classify: 'OFF', redact: true,
    maxCallsPerDay: 50, callsToday: 0,
  }
  const text = { ...note('a', 'TRANSCRIBED', '2026-11-01T08:00:00Z'), text: 'appeler le garage' }

  it('offers the AI for a transcribed note that is not private', () => {
    expect(canAskAi(text, ai)).toBe(true)
    expect(canAskAi({ ...text, noAi: true }, ai)).toBe(false)
    expect(canAskAi({ ...text, text: null }, ai)).toBe(false)
    expect(canAskAi(text, { ...ai, enabled: false })).toBe(false)
  })

  it('offers a theme only when none is known', () => {
    const classifyOnly = { ...ai, clarify: 'OFF' as const, classify: 'MANUAL' as const }
    expect(canAskAi(text, classifyOnly)).toBe(true)
    expect(canAskAi({ ...text, themeId: 2 }, classifyOnly)).toBe(false)
    expect(canAskAi(text, { ...classifyOnly, classify: 'OFF' })).toBe(false)
  })
})

describe('noteLabel', () => {
  it('prefers the title, then the text, then the stage', () => {
    expect(noteLabel(note('a', 'TRANSCRIBED', '', 'Courses'))).toBe('Courses')
    expect(noteLabel({ ...note('a', 'TRANSCRIBED', ''), text: 'acheter du pain' })).toBe('acheter du pain')
    expect(noteLabel(note('a', 'RECEIVED', ''))).toBe('Transcription en cours…')
    expect(noteLabel(note('a', 'FAILED', ''))).toBe('Transcription impossible')
    expect(noteLabel({ ...note('a', 'TRANSCRIBED', ''), text: '' })).toBe('Aucune parole reconnue')
  })
})
