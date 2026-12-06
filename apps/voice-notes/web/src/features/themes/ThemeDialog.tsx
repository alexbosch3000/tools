// Creation or edition of a theme: name, description and keywords that guide the suggestions, colour, archive.
import { useState } from 'react'
import { api, unwrap, type Schemas } from '../../api/client.ts'
import { useAction } from '../../app/useAction.ts'
import { Dialog } from '../../components/Dialog.tsx'
import { Button, Checkbox, ErrorMessage, Field } from '../../components/ui.tsx'

const COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#475569']

export function ThemeDialog({ theme, onClose }: { theme?: Schemas['Theme'], onClose: () => void }) {
  const [form, setForm] = useState({
    name: theme?.name ?? '', description: theme?.description ?? '', keywords: theme?.keywords.join(', ') ?? '',
    color: theme?.color ?? COLORS[0] ?? '#2563eb', archived: theme?.archived ?? false,
  })
  const body = () => ({ ...form, keywords: form.keywords.split(',').map((k) => k.trim()).filter(Boolean) })
  const save = useAction(() => unwrap(theme
    ? api().PUT('/api/themes/{id}', { params: { path: { id: theme.id } }, body: body() })
    : api().POST('/api/themes', { body: body() })),
  { refresh: ['themes'], inline: true, success: theme ? 'Thème modifié.' : 'Thème créé.', onSuccess: onClose })

  return (
    <Dialog title={theme ? 'Modifier le thème' : 'Nouveau thème'} onClose={onClose} footer={(
      <>
        <Button onClick={onClose}>Annuler</Button>
        <Button variant="primary" type="submit" form="theme-form" disabled={save.isPending}>Enregistrer</Button>
      </>
    )}>
      <form id="theme-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(undefined) }}>
        <Field label="Nom">
          <input className="input" required maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Description" hint="Ce que ce thème rassemble : aide à proposer le bon thème.">
          <textarea className="input" maxLength={500} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Field label="Mots-clés" hint="Séparés par des virgules, par exemple : pain, lait, supermarché.">
          <input className="input" value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} />
        </Field>
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-ink-2">Couleur</legend>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((color) => (
              <button key={color} type="button" aria-label={`Couleur ${color}`} aria-pressed={form.color === color}
                onClick={() => setForm({ ...form, color })} style={{ backgroundColor: color }}
                className={`h-8 w-8 rounded-full ${form.color === color ? 'ring-2 ring-accent ring-offset-2' : ''}`} />
            ))}
          </div>
        </fieldset>
        {theme && <Checkbox label="Archivé (masqué à la capture et des suggestions)" checked={form.archived}
          onChange={(archived) => setForm({ ...form, archived })} />}
        <ErrorMessage error={save.error} />
      </form>
    </Dialog>
  )
}
