// Imports tasks from a photo or pasted text: reads them, lets the family check each one, then adds them to the list.
import { useState } from 'react'
import { api, unwrap, type Schemas } from '../../api/client.ts'
import { useAction } from '../../app/useAction.ts'
import { useSession } from '../../app/useSession.ts'
import { combine, datePart, timePart } from '../../lib/dates.ts'
import { PRIORITIES } from '../../lib/labels.ts'
import { Dialog } from '../../components/Dialog.tsx'
import { ReadSource, type Source } from '../../components/ReadSource.tsx'
import { Button, ErrorMessage, Select } from '../../components/ui.tsx'

interface Row {
  include: boolean
  text: string
  title: string
  dueDate: string
  dueTime: string
  priority: Schemas['Priority']
  assigneeId: string
}

function toRow(task: Schemas['ProposedTask']): Row {
  return { include: true, text: task.text, title: task.title, dueDate: task.dueAt ? datePart(task.dueAt) : '',
    dueTime: task.dueAt ? timePart(task.dueAt) : '', priority: task.priority, assigneeId: '' }
}

export function TaskImportDialog({ listId, onClose }: { listId: number, onClose: () => void }) {
  const { members } = useSession()
  const [rows, setRows] = useState<Row[] | null>(null)
  const update = (i: number, patch: Partial<Row>) => setRows((all) => all && all.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const included = rows?.filter((r) => r.include) ?? []

  const read = async (source: Source) => {
    const tasks = await unwrap(api().POST('/api/todo/imports/read', { body: source }))
    if (!tasks.length) throw new Error('Aucune tâche reconnue.')
    setRows(tasks.map(toRow))
  }
  const add = useAction(() => {
    if (included.some((r) => !r.title.trim())) throw new Error('Chaque tâche cochée a besoin d’un intitulé.')
    const tasks = included.map((r) => ({ title: r.title.trim(), priority: r.priority,
      dueAt: r.dueDate ? combine(r.dueDate, r.dueTime || '18:00') : null, assigneeId: r.assigneeId ? Number(r.assigneeId) : null }))
    return unwrap(api().POST('/api/todo/lists/{id}/import', { params: { path: { id: listId } }, body: { tasks } }))
  }, { refresh: ['todo', 'dashboard', 'planning'], inline: true, success: (r) => `${r.length} tâches ajoutées`, onSuccess: onClose })

  return (
    <Dialog title="Importer des tâches" wide onClose={onClose}
      footer={rows && <Button variant="primary" disabled={!included.length || add.isPending} onClick={() => add.mutate(undefined)}>
        Ajouter {included.length} tâches</Button>}>
      {!rows && (
        <ReadSource onRead={read}
          textLabel="Une ligne par tâche (« Appeler le dentiste avant le 12/11 », « demain : sortir les poubelles », « Payer la cantine ! »)" />
      )}
      {rows && (
        <>
          <p className="text-sm text-ink-2">Vérifiez chaque tâche : décochez ce qui ne doit pas être ajouté. Les lignes déjà cochées comme faites ont été ignorées.</p>
          <ul className="divide-y divide-line">
            {rows.map((row, i) => (
              <li key={i} className="space-y-2 py-3">
                <label className="flex items-center gap-2 text-xs text-ink-3">
                  <input type="checkbox" className="h-4 w-4 accent-accent" checked={row.include} onChange={(e) => update(i, { include: e.target.checked })} />
                  Lu : « {row.text} »
                </label>
                {row.include && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input className="input sm:col-span-2" required maxLength={200} aria-label="Tâche" value={row.title}
                      onChange={(e) => update(i, { title: e.target.value })} />
                    <div className="flex gap-2">
                      <input className="input" type="date" aria-label="Échéance" value={row.dueDate} onChange={(e) => update(i, { dueDate: e.target.value })} />
                      <input className="input w-28" type="time" aria-label="Heure d'échéance" value={row.dueTime} disabled={!row.dueDate}
                        onChange={(e) => update(i, { dueTime: e.target.value })} />
                    </div>
                    <div className="flex gap-2">
                      <Select options={PRIORITIES} value={row.priority} aria-label="Priorité" onChange={(v) => v && update(i, { priority: v })} />
                      <Select options={Object.fromEntries(members.map((m) => [String(m.id), m.name]))} value={row.assigneeId}
                        placeholder="Personne" aria-label="Pour" onChange={(v) => update(i, { assigneeId: v })} />
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <ErrorMessage error={add.error} />
        </>
      )}
    </Dialog>
  )
}
