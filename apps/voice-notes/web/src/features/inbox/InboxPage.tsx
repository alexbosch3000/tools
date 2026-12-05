// Inbox: notes waiting to be filed with their suggested theme, those still being transcribed, and those whose transcription failed.
import { useState } from 'react'
import { api, unwrap, type Schemas } from '../../api/client.ts'
import { useNotes, useThemes } from '../../app/queries.ts'
import { useAction } from '../../app/useAction.ts'
import { NoteCard } from '../../components/NoteCard.tsx'
import { ThemeSelect } from '../../components/ThemeSelect.tsx'
import { Button, Empty, ErrorMessage, Loading, PageHeader, ThemeDot } from '../../components/ui.tsx'
import { sortInbox, suggestionReason } from '../../lib/triage.ts'
import { TextCapture } from './TextCapture.tsx'

/** Theme picker preset to the suggested theme, which may arrive after the note is shown, until the owner picks one. */
function FileNote({ note, themes }: { note: Schemas['Note'], themes: Schemas['Theme'][] }) {
  const [chosen, setChosen] = useState<number | null | undefined>(undefined)
  const suggested = note.suggestion?.themeId ?? null
  const themeId = chosen === undefined ? (note.themeId ?? suggested) : chosen
  const suggestedTheme = themes.find((t) => t.id === suggested)
  const accept = useAction(() => unwrap(api().POST('/api/notes/{id}/accept', {
    params: { path: { id: note.id } }, body: { themeId },
  })), { refresh: ['notes', 'themes'], success: 'Note classée.' })
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-40 flex-1"><ThemeSelect themes={themes} value={themeId} onChange={setChosen} label="Thème de la note" /></div>
        <Button variant="primary" disabled={themeId === null || accept.isPending} onClick={() => accept.mutate(undefined)}>Classer</Button>
      </div>
      {suggestedTheme && note.suggestion?.source && (
        <p className="flex items-center gap-1.5 text-xs text-ink-3">
          <ThemeDot color={suggestedTheme.color} />
          Suggéré : {suggestedTheme.name}, {suggestionReason(note.suggestion.source)}
        </p>
      )}
    </div>
  )
}

function Retry({ note }: { note: Schemas['Note'] }) {
  const retry = useAction(() => unwrap(api().POST('/api/notes/{id}/transcribe', { params: { path: { id: note.id } } })),
    { refresh: ['notes'], success: 'Transcription relancée.' })
  return <Button disabled={retry.isPending} onClick={() => retry.mutate(undefined)}>Réessayer</Button>
}

export function InboxPage() {
  const notes = useNotes({ status: 'INBOX' })
  const themes = useThemes()
  if (notes.isPending || themes.isPending) return <Loading />
  if (notes.isError || themes.isError) return <ErrorMessage error={notes.error ?? themes.error} />
  const inbox = sortInbox(notes.data)
  const empty = notes.data.length === 0
  return (
    <>
      <PageHeader title="À trier" subtitle={empty ? undefined : `${notes.data.length} note(s) en attente`} />
      <TextCapture />
      {empty && <Empty>Rien à trier.</Empty>}
      {inbox.ready.length > 0 && (
        <ul className="mt-6 space-y-3">
          {inbox.ready.map((note) => (
            <NoteCard key={note.id} note={note}><FileNote note={note} themes={themes.data} /></NoteCard>
          ))}
        </ul>
      )}
      {inbox.processing.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-3">En cours de transcription</h2>
          <ul className="space-y-3">{inbox.processing.map((note) => <NoteCard key={note.id} note={note} />)}</ul>
        </section>
      )}
      {inbox.failed.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-3">Transcription impossible</h2>
          <ul className="space-y-3">
            {inbox.failed.map((note) => <NoteCard key={note.id} note={note}><Retry note={note} /></NoteCard>)}
          </ul>
        </section>
      )}
    </>
  )
}
