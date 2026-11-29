// Imports a shopping list from a photo or pasted text: reads it, lets the family check each line, then adds them.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, unwrap, type Schemas } from '../../api/client.ts'
import { refresh } from '../../app/queryClient.ts'
import { useAction } from '../../app/useAction.ts'
import { findItem } from '../../lib/items.ts'
import { AISLES, ITEM_KINDS, STORE_TYPES, UNITS } from '../../lib/labels.ts'
import { Dialog } from '../../components/Dialog.tsx'
import { ItemPicker } from '../../components/ItemPicker.tsx'
import { ReadSource, type Source } from '../../components/ReadSource.tsx'
import { Button, ErrorMessage, Select } from '../../components/ui.tsx'

interface Row {
  include: boolean
  text: string
  name: string
  quantity: string
  unit: Schemas['Unit']
  kind: Schemas['ItemKind']
  storeType: Schemas['StoreType']
  aisle: Schemas['Aisle']
}

function toRow(line: Schemas['ProposedLine']): Row {
  return { include: true, text: line.text, name: line.name, quantity: String(line.quantity).replace('.', ','), unit: line.unit,
    kind: line.newItem?.kind ?? 'GOODS', storeType: line.newItem?.storeType ?? 'SUPERMARKET', aisle: line.newItem?.aisle ?? 'OTHER' }
}

export function ImportDialog({ listId, onDone }: { listId: number, onDone: () => void }) {
  const items = useQuery({ queryKey: ['catalog', 'items'], queryFn: () => unwrap(api().GET('/api/items')) })
  const [rows, setRows] = useState<Row[] | null>(null)
  const update = (i: number, patch: Partial<Row>) => setRows((all) => all && all.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const included = rows?.filter((r) => r.include) ?? []

  const read = async (source: Source) => {
    const lines = await unwrap(api().POST('/api/shopping/imports/read', { body: source }))
    if (!lines.length) throw new Error('Aucun article reconnu.')
    setRows(lines.map(toRow))
  }
  const add = useAction(() => {
    const lines = included.map((r) => {
      const quantity = Number(r.quantity.replace(',', '.'))
      if (!(quantity > 0)) throw new Error(`Quantité invalide pour « ${r.name} ».`)
      if (!r.name.trim()) throw new Error('Chaque ligne cochée a besoin d’un article.')
      const item = findItem(items.data, r.name)
      return item
        ? { itemId: item.id, quantity, unit: r.unit }
        : { newItem: { name: r.name.trim(), kind: r.kind, storeType: r.storeType, aisle: r.aisle, unit: r.unit }, quantity, unit: r.unit }
    })
    return unwrap(api().POST('/api/shopping/lists/{id}/import', { params: { path: { id: listId } }, body: { lines } }))
  }, { inline: true, success: `${included.length} articles ajoutés`,
    onSuccess: async () => { await refresh('shopping', 'catalog', 'dashboard'); onDone() } })

  return (
    <Dialog title="Importer une liste" wide onClose={onDone}
      footer={rows && <Button variant="primary" disabled={!included.length || add.isPending} onClick={() => add.mutate(undefined)}>
        Ajouter {included.length} articles</Button>}>
      {!rows && <ReadSource textLabel="Une ligne par article (par exemple « 2 kg pommes », « lait », « beurre 250g »)" onRead={read} />}
      {rows && (
        <>
          <p className="text-sm text-ink-2">Vérifiez chaque ligne : décochez ce qui ne doit pas être ajouté. Un nom absent du catalogue y sera créé.</p>
          <ul className="divide-y divide-line">
            {rows.map((row, i) => {
              const known = findItem(items.data, row.name)
              return (
                <li key={i} className="space-y-2 py-3">
                  <label className="flex items-center gap-2 text-xs text-ink-3">
                    <input type="checkbox" className="h-4 w-4 accent-accent" checked={row.include} onChange={(e) => update(i, { include: e.target.checked })} />
                    Lu : « {row.text} »
                  </label>
                  {row.include && (
                    <div className="grid gap-2 sm:grid-cols-[1fr_5rem_7rem]">
                      <ItemPicker items={items.data} value={row.name} onChange={(name) => update(i, { name })} placeholder="Article" />
                      <input className="input" inputMode="decimal" aria-label="Quantité" value={row.quantity} onChange={(e) => update(i, { quantity: e.target.value })} />
                      <Select options={UNITS} value={row.unit} aria-label="Unité" onChange={(v) => v && update(i, { unit: v })} />
                      {!known && (
                        <div className="grid gap-2 sm:col-span-3 sm:grid-cols-3">
                          <Select options={ITEM_KINDS} value={row.kind} aria-label="Type d'article" onChange={(v) => v && update(i, { kind: v })} />
                          <Select options={STORE_TYPES} value={row.storeType} aria-label="Magasin" onChange={(v) => v && update(i, { storeType: v })} />
                          <Select options={AISLES} value={row.aisle} aria-label="Rayon" onChange={(v) => v && update(i, { aisle: v })} />
                          <p className="text-xs text-ink-3 sm:col-span-3">Nouvel article : il sera ajouté au catalogue.</p>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          <ErrorMessage error={add.error} />
        </>
      )}
    </Dialog>
  )
}
