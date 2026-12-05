// One note in a list: label, capture time, state and a preview of its text, linking to the note page.
import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import type { Schemas } from '../api/client.ts'
import { formatCapturedAt } from '../lib/format.ts'
import { noteLabel } from '../lib/triage.ts'
import { Badge } from './ui.tsx'

export function NoteCard({ note, children }: { note: Schemas['Note'], children?: ReactNode }) {
  return (
    <li className="card space-y-2">
      <div className="flex items-start justify-between gap-3">
        <Link to="/notes/$noteId" params={{ noteId: note.id }} className="font-medium hover:text-accent">
          {noteLabel(note)}
        </Link>
        <span className="shrink-0 text-xs text-ink-3">{formatCapturedAt(note.capturedAt)}</span>
      </div>
      {note.text && note.title && <p className="line-clamp-3 text-sm text-ink-2">{note.text}</p>}
      <div className="flex flex-wrap gap-1.5">
        {note.stage === 'RECEIVED' && <Badge>{note.nextAttemptAt
          ? `Moteur indisponible, nouvel essai ${formatCapturedAt(note.nextAttemptAt)}`
          : 'Transcription en cours'}</Badge>}
        {note.stage === 'FAILED' && <Badge className="bg-danger-soft text-danger">Échec de la transcription</Badge>}
        {note.noAi && <Badge>Privée</Badge>}
      </div>
      {children}
    </li>
  )
}
