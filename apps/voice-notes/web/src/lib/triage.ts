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

/** Polling interval of the inbox: only while a note is being processed, never otherwise. */
export function refreshInterval(notes: Note[] | undefined): number | false {
  return notes?.some((n) => n.stage === 'RECEIVED') ? 5_000 : false
}

/** What to show of a note in a list: its title, else the start of its text, else a placeholder. */
export function noteLabel(note: Note): string {
  if (note.title) return note.title
  if (note.text) return note.text.slice(0, 80)
  if (note.stage === 'TRANSCRIBED') return 'Aucune parole reconnue'
  return note.stage === 'FAILED' ? 'Transcription impossible' : 'Transcription en cours…'
}
