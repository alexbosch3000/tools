// Inbox: notes waiting to be filed with their suggested theme, those still being transcribed, and those whose transcription failed.
import { useState } from 'react'
import { api, unwrap, type Schemas } from '../../api/client.ts'
import { useNotes, useStatus, useThemes } from '../../app/queries.ts'
import { useAction } from '../../app/useAction.ts'
import { NoteCard } from '../../components/NoteCard.tsx'
import { ThemeSelect } from '../../components/ThemeSelect.tsx'
import { Button, Checkbox, Empty, ErrorMessage, Loading, PageHeader, ThemeDot } from '../../components/ui.tsx'
import { canAskAi, sortInbox, suggestionReason } from '../../lib/triage.ts'
import { TextCapture } from './TextCapture.tsx'

function AskAi({ note }: { note: Schemas['Note'] }) {
  const ask = useAction(() => unwrap(api().POST('/api/notes/{id}/ai', { params: { path: { id: note.id } } })),
    { refresh: ['notes', 'status'], success: 'Suggestion de l’IA reçue.' })
  return <Button disabled={ask.isPending} onClick={() => ask.mutate(undefined)}>{ask.isPending ? 'L’IA réfléchit…' : 'Clarifier avec l’IA'}</Button>
}

/**
 * Theme picker preset to the suggested theme, which may arrive after the note is shown, until the owner picks one;
 * the AI's clarified text and title are kept unless the owner unticks them.
 */
function FileNote({ note, themes, ai }: { note: Schemas['Note'], themes: Schemas['Theme'][], ai?: Schemas['Ai'] }) {
  const [chosen, setChosen] = useState<number | null | undefined>(undefined)
  const [useClarified, setUseClarified] = useState(true)
  const suggestion = note.suggestion
  const suggested = suggestion?.themeId ?? null
  const themeId = chosen === undefined ? (note.themeId ?? suggested) : chosen
  const suggestedTheme = themes.find((t) => t.id === suggested)
  const clarified = suggestion?.text && useClarified
  const accept = useAction(() => unwrap(api().POST('/api/notes/{id}/accept', {
    params: { path: { id: note.id } },
    body: { themeId, text: clarified ? suggestion?.text : null, title: clarified ? suggestion?.title : null },
  })), { refresh: ['notes', 'themes'], success: 'Note classée.' })
  return (
    <div className="space-y-2">
      {suggestion?.text && (
        <div className="space-y-1 rounded-md bg-surface-2 p-3 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-3">Version clarifiée par l’IA</p>
          {suggestion.title && <p className="font-medium">{suggestion.title}</p>}
          <p className="text-ink-2">{suggestion.text}</p>
          {suggestion.intent && <p className="text-xs text-ink-3">{suggestion.intent}</p>}
          <Checkbox label="Garder cette version" checked={useClarified} onChange={setUseClarified} />
        </div>
      )}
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
      {!suggested && suggestion?.newTheme && (
        <p className="text-xs text-ink-3">L’IA propose un nouveau thème : {suggestion.newTheme}</p>
      )}
      {ai && !suggestion?.text && canAskAi(note, ai) && <AskAi note={note} />}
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
  const status = useStatus()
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
            <NoteCard key={note.id} note={note}><FileNote note={note} themes={themes.data} ai={status.data?.ai} /></NoteCard>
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
