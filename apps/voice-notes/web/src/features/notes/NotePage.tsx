// A note in full: its recording, the transcript as produced, the text kept, its theme, and what can be done with it.
import { useState } from 'react'
import { useNavigate, useParams } from '@tanstack/react-router'
import { api, unwrap, type Schemas } from '../../api/client.ts'
import { useNote, useThemes } from '../../app/queries.ts'
import { useAction } from '../../app/useAction.ts'
import { useFeedback } from '../../app/useFeedback.ts'
import { AudioPlayer } from '../../components/AudioPlayer.tsx'
import { ThemeSelect } from '../../components/ThemeSelect.tsx'
import { Button, Card, Checkbox, ErrorMessage, Field, Loading, PageHeader } from '../../components/ui.tsx'
import { formatCapturedAt } from '../../lib/format.ts'
import { noteLabel } from '../../lib/triage.ts'

const STATUS: Record<Schemas['NoteStatus'], string> = { INBOX: 'À trier', FILED: 'Classée', ARCHIVED: 'Archivée' }

function Editor({ note, themes }: { note: Schemas['Note'], themes: Schemas['Theme'][] }) {
  const { confirm } = useFeedback()
  const navigate = useNavigate()
  const [form, setForm] = useState({ title: note.title ?? '', text: note.text ?? '', themeId: note.themeId ?? null,
    status: note.status, noAi: note.noAi })
  const save = useAction(() => unwrap(api().PUT('/api/notes/{id}', { params: { path: { id: note.id } }, body: form })),
    { refresh: ['notes', 'themes'], inline: true, success: 'Note enregistrée.' })
  const remove = useAction(() => unwrap(api().DELETE('/api/notes/{id}', { params: { path: { id: note.id } } })),
    { refresh: ['notes', 'themes'], success: 'Note supprimée.', onSuccess: () => navigate({ to: '/a-trier' }) })
  const ready = note.stage === 'TRANSCRIBED'

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(undefined) }}>
      <Field label="Titre">
        <input className="input" maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </Field>
      <Field label="Texte">
        <textarea className="input min-h-40" maxLength={10000} disabled={!ready} value={form.text}
          onChange={(e) => setForm({ ...form, text: e.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Thème">
          <ThemeSelect themes={themes} value={form.themeId} label="Thème" placeholder="Aucun"
            onChange={(themeId) => setForm({ ...form, themeId, status: themeId === null && form.status === 'FILED' ? 'INBOX' : form.status })} />
        </Field>
        <Field label="État">
          <select className="input" value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as Schemas['NoteStatus'] })}>
            {Object.entries(STATUS).map(([code, label]) => (
              <option key={code} value={code} disabled={code === 'FILED' && form.themeId === null}>{label}</option>
            ))}
          </select>
        </Field>
      </div>
      <Checkbox label="Ne pas envoyer à l'IA" checked={form.noAi} onChange={(noAi) => setForm({ ...form, noAi })} />
      <ErrorMessage error={save.error} />
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="danger" onClick={async () => {
          if (await confirm({ title: 'Supprimer la note ?', message: 'Le texte et l’enregistrement seront effacés.' })) remove.mutate(undefined)
        }}>Supprimer</Button>
        <Button type="submit" variant="primary" disabled={save.isPending}>Enregistrer</Button>
      </div>
    </form>
  )
}

export function NotePage() {
  const { noteId } = useParams({ from: '/notes/$noteId' })
  const note = useNote(noteId)
  const themes = useThemes()
  if (note.isPending || themes.isPending) return <Loading />
  if (note.isError || themes.isError) return <ErrorMessage error={note.error ?? themes.error} />
  const data = note.data
  return (
    <>
      <PageHeader title={noteLabel(data)} subtitle={`${formatCapturedAt(data.capturedAt)} · ${STATUS[data.status]}`} />
      <div className="space-y-4">
        {data.hasAudio && <Card title="Enregistrement"><AudioPlayer noteId={data.id} /></Card>}
        {data.rawText && data.rawText !== data.text && (
          <Card title="Transcription d’origine"><p className="whitespace-pre-wrap text-sm text-ink-2">{data.rawText}</p></Card>
        )}
        {/* Keyed on the stage so that the form picks the transcript up once it arrives. */}
        <Card><Editor key={`${data.id}-${data.stage}`} note={data} themes={themes.data} /></Card>
      </div>
    </>
  )
}
