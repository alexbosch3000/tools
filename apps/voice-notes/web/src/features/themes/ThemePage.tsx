// The notes filed in one theme, with a search, and the deletion of the theme.
import { useState } from 'react'
import { useNavigate, useParams } from '@tanstack/react-router'
import { api, unwrap } from '../../api/client.ts'
import { useNotes, useThemes } from '../../app/queries.ts'
import { useAction } from '../../app/useAction.ts'
import { useFeedback } from '../../app/useFeedback.ts'
import { NoteCard } from '../../components/NoteCard.tsx'
import { Button, Empty, ErrorMessage, Loading, PageHeader } from '../../components/ui.tsx'
import { ThemeDialog } from './ThemeDialog.tsx'

export function ThemePage() {
  const { themeId } = useParams({ from: '/themes/$themeId' })
  const id = Number(themeId)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(false)
  const themes = useThemes()
  const notes = useNotes({ status: 'FILED', themeId: id, q: query.trim() || undefined })
  const { confirm } = useFeedback()
  const navigate = useNavigate()
  const remove = useAction(() => unwrap(api().DELETE('/api/themes/{id}', { params: { path: { id } } })),
    { refresh: ['themes', 'notes'], success: 'Thème supprimé.', onSuccess: () => navigate({ to: '/themes' }) })
  if (themes.isPending) return <Loading />
  if (themes.isError) return <ErrorMessage error={themes.error} />
  const theme = themes.data.find((t) => t.id === id)
  if (!theme) return <Empty>Thème introuvable.</Empty>
  return (
    <>
      <PageHeader title={theme.name} subtitle={theme.description || undefined} actions={(
        <>
          <Button onClick={() => setEditing(true)}>Modifier</Button>
          <Button variant="danger" onClick={async () => {
            if (await confirm({ title: 'Supprimer le thème ?', message: 'Ses notes retourneront dans « À trier ».' })) remove.mutate(undefined)
          }}>Supprimer</Button>
        </>
      )} />
      <input className="input mb-4" type="search" placeholder="Rechercher dans ce thème" aria-label="Rechercher"
        value={query} onChange={(e) => setQuery(e.target.value)} />
      {notes.isPending && <Loading />}
      {notes.isError && <ErrorMessage error={notes.error} />}
      {notes.data?.length === 0 && <Empty>Aucune note.</Empty>}
      <ul className="space-y-3">{notes.data?.map((note) => <NoteCard key={note.id} note={note} />)}</ul>
      {editing && <ThemeDialog theme={theme} onClose={() => setEditing(false)} />}
    </>
  )
}
