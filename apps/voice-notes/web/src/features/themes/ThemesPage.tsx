// Themes: their notes count, creation, edition, order and deletion.
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { api, unwrap, type Schemas } from '../../api/client.ts'
import { useThemes } from '../../app/queries.ts'
import { useAction } from '../../app/useAction.ts'
import { Badge, Button, Empty, ErrorMessage, Loading, PageHeader, ThemeDot } from '../../components/ui.tsx'
import { ThemeDialog } from './ThemeDialog.tsx'

export function ThemesPage() {
  const themes = useThemes()
  const [editing, setEditing] = useState<Schemas['Theme'] | 'new' | null>(null)
  const reorder = useAction((ids: number[]) => unwrap(api().PUT('/api/themes/order', { body: { ids } })), { refresh: ['themes'] })
  if (themes.isPending) return <Loading />
  if (themes.isError) return <ErrorMessage error={themes.error} />
  const ids = themes.data.map((t) => t.id)
  const move = (index: number, by: number) => {
    const next = [...ids]
    const [moved] = next.splice(index, 1)
    if (moved === undefined) return
    next.splice(index + by, 0, moved)
    reorder.mutate(next)
  }
  return (
    <>
      <PageHeader title="Thèmes" actions={<Button variant="primary" onClick={() => setEditing('new')}>Nouveau thème</Button>} />
      {themes.data.length === 0 && <Empty>Créez des thèmes pour y classer vos notes : courses, idées, travail…</Empty>}
      <ul className="space-y-2">
        {themes.data.map((theme, index) => (
          <li key={theme.id} className="card flex items-center gap-3">
            <ThemeDot color={theme.color} />
            <Link to="/themes/$themeId" params={{ themeId: String(theme.id) }} className="flex-1 font-medium hover:text-accent">
              {theme.name}
            </Link>
            {theme.archived && <Badge>Archivé</Badge>}
            <span className="text-sm text-ink-3">{theme.noteCount}</span>
            <Button variant="ghost" aria-label={`Monter ${theme.name}`} disabled={index === 0} onClick={() => move(index, -1)}>↑</Button>
            <Button variant="ghost" aria-label={`Descendre ${theme.name}`} disabled={index === ids.length - 1} onClick={() => move(index, 1)}>↓</Button>
            <Button variant="ghost" onClick={() => setEditing(theme)}>Modifier</Button>
          </li>
        ))}
      </ul>
      {editing && <ThemeDialog theme={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  )
}
