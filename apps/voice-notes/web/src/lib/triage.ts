// Sorting of the inbox: notes still being processed, notes that failed, and notes ready to file.
import type { Schemas } from '../api/client.ts'

type Note = Schemas['Note']

export interface Inbox {
  /** Waiting for their transcript. */
  processing: Note[]
  /** Transcription given up: the owner can try again. */
  failed: Note[]
  /** Transcribed, waiting to be filed. */
  ready: Note[]
}

const newestFirst = (a: Note, b: Note) => b.capturedAt.localeCompare(a.capturedAt)

export function sortInbox(notes: Note[]): Inbox {
  const sorted = [...notes].sort(newestFirst)
  return {
    processing: sorted.filter((n) => n.stage === 'RECEIVED'),
    failed: sorted.filter((n) => n.stage === 'FAILED'),
    ready: sorted.filter((n) => n.stage === 'TRANSCRIBED'),
  }
}

/** Whether the server is still working on the note: transcript or theme suggestion to come. */
export function inProgress(note: Note): boolean {
  return note.stage === 'RECEIVED'
    || (note.stage === 'TRANSCRIBED' && note.status === 'INBOX' && note.themeId == null && note.suggestion == null)
}

/** Polling interval of the inbox: only while a note is being processed, never otherwise. */
export function refreshInterval(notes: Note[] | undefined): number | false {
  return notes?.some(inProgress) ? 5_000 : false
}

/** Why a theme is suggested, in the owner's words. */
export function suggestionReason(source: Schemas['SuggestionSource']): string {
  if (source === 'AI') return 'proposé par l’IA'
  return source === 'HISTORY' ? 'comme vos notes semblables' : 'd’après ses mots-clés'
}

/** Whether the owner may ask the AI about a note: the same rules as the server, to hide a useless button. */
export function canAskAi(note: Note, ai: Schemas['Ai']): boolean {
  if (!ai.enabled || note.noAi || !note.text) return false
  const themeMissing = note.themeId == null && note.suggestion?.themeId == null
  return ai.clarify !== 'OFF' || (ai.classify !== 'OFF' && themeMissing)
}

/** What to show of a note in a list: its title, else the start of its text, else a placeholder. */
export function noteLabel(note: Note): string {
  if (note.title) return note.title
  if (note.text) return note.text.slice(0, 80)
  if (note.stage === 'TRANSCRIBED') return 'Aucune parole reconnue'
  return note.stage === 'FAILED' ? 'Transcription impossible' : 'Transcription en cours…'
}
