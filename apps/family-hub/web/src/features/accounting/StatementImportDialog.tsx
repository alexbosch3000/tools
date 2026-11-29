// Imports a bank statement (OFX, CSV, PDF or photo): reads it, lets a parent check and categorise each line, records them.
import { useState } from 'react'
import { api, unwrap, type Schemas } from '../../api/client.ts'
import { useAction } from '../../app/useAction.ts'
import { formatDate, formatMoney } from '../../lib/format.ts'
import { BUDGET_GROUPS } from '../../lib/labels.ts'
import { encodeUpload } from '../../lib/photo.ts'
import { Dialog } from '../../components/Dialog.tsx'
import { Badge, Button, ErrorMessage, Field, Select } from '../../components/ui.tsx'
import { ACCOUNTING_AREAS } from './tabs.ts'

const NEW = '__new'
const FORMATS: Record<Schemas['StatementFormat'], string> = { OFX: 'export OFX', CSV: 'export CSV', PDF: 'relevé PDF', PHOTO: 'photo' }

type Row = Schemas['ProposedTransaction'] & {
  include: boolean
  category: string
  newName: string
  newGroup: Schemas['BudgetGroup']
}

function toRow(line: Schemas['ProposedTransaction']): Row {
  return { ...line, include: !line.alreadyImported && !line.possibleDuplicateId, category: line.categoryCode ?? '',
    newName: '', newGroup: 'NEEDS' }
}

interface Props {
  categories: Schemas['Category'][]
  accounts: Schemas['Account'][]
  onClose: () => void
}

export function StatementImportDialog({ categories, accounts, onClose }: Props) {
  const [accountId, setAccountId] = useState(accounts[0] ? String(accounts[0].id) : '')
  const [file, setFile] = useState<File | null>(null)
  const [proposal, setProposal] = useState<{ format: Schemas['StatementFormat'], rows: Row[] } | null>(null)
  const [status, setStatus] = useState<'APPROVED' | 'PENDING'>('APPROVED')
  const update = (i: number, patch: Partial<Row>) => setProposal((p) => p && { ...p, rows: p.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const included = proposal?.rows.filter((r) => r.include) ?? []

  const read = useAction(async () => {
    if (!file) throw new Error('Choisissez un fichier.')
    const result = await unwrap(api().POST('/api/accounting/imports/read', {
      body: { file: await encodeUpload(file), accountId: accountId ? Number(accountId) : null } }))
    setProposal({ format: result.format, rows: result.lines.map(toRow) })
  }, { inline: true })
  const save = useAction(() => {
    if (included.some((r) => !r.category || (r.category === NEW && !r.newName.trim()))) {
      throw new Error('Choisissez une catégorie pour chaque ligne cochée.')
    }
    const lines = included.map((r) => ({ day: r.day, label: r.label, amountCents: r.amountCents, sourceRef: r.sourceRef,
      ...(r.category === NEW
        ? { newCategory: { name: r.newName.trim(), direction: r.direction, group: r.direction === 'EXPENSE' ? r.newGroup : null } }
        : { categoryCode: r.category }) }))
    return unwrap(api().POST('/api/accounting/imports', { body: { accountId: accountId ? Number(accountId) : null, status, lines } }))
  }, { refresh: [...ACCOUNTING_AREAS], inline: true, success: (r) => `${r.created} opérations importées`, onSuccess: onClose })

  return (
    <Dialog title="Importer un relevé" wide onClose={onClose}
      footer={proposal && (
        <Button variant="primary" disabled={!included.length || save.isPending} onClick={() => save.mutate(undefined)}>
          Importer {included.length} opérations</Button>
      )}>
      {!proposal && (
        <form onSubmit={(e) => { e.preventDefault(); read.mutate(undefined) }} className="space-y-4">
          <Field label="Compte">
            <Select options={Object.fromEntries(accounts.map((a) => [String(a.id), a.name]))} value={accountId}
              placeholder="Non précisé" onChange={setAccountId} />
          </Field>
          <Field label="Relevé" hint="Crédit Agricole : téléchargez vos opérations au format OFX (le plus fiable) ou CSV ; un relevé PDF ou une photo marche aussi.">
            <input className="input" type="file" accept=".ofx,.csv,.pdf,image/*" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
          <ErrorMessage error={read.error} />
          <Button type="submit" variant="primary" disabled={read.isPending}>{read.isPending ? 'Lecture…' : 'Lire'}</Button>
        </form>
      )}
      {proposal && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-2">
            <p>{proposal.rows.length} opérations lues ({FORMATS[proposal.format]}). Décochez ce qui ne doit pas être importé.</p>
            <Select options={{ APPROVED: 'Approuvées', PENDING: 'À approuver' }} value={status} aria-label="Statut"
              onChange={(v) => v && setStatus(v)} />
          </div>
          <ul className="divide-y divide-line">
            {proposal.rows.map((row, i) => (
              <li key={row.sourceRef} className="space-y-2 py-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-accent" checked={row.include} disabled={row.alreadyImported}
                    aria-label={`Importer ${row.label}`} onChange={(e) => update(i, { include: e.target.checked })} />
                  <span className="tabular-nums text-ink-3">{formatDate(row.day)}</span>
                  <span className="min-w-0 flex-1 truncate">{row.label}</span>
                  <span className={`tabular-nums ${row.direction === 'INCOME' ? 'text-success' : ''}`}>
                    {row.direction === 'INCOME' ? '+' : '−'}{formatMoney(row.amountCents)}</span>
                  {row.alreadyImported && <Badge>Déjà importée</Badge>}
                  {!row.alreadyImported && row.possibleDuplicateId && <Badge className="bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200">Doublon possible</Badge>}
                </div>
                {row.include && (
                  <div className="grid gap-2 sm:grid-cols-[8rem_1fr]">
                    <Select options={{ EXPENSE: 'Dépense', INCOME: 'Revenu' }} value={row.direction} aria-label="Sens"
                      onChange={(v) => v && update(i, { direction: v, category: '' })} />
                    <Select options={{ ...Object.fromEntries(categories.filter((c) => c.direction === row.direction).map((c) => [c.code, c.name])),
                      [NEW]: 'Nouvelle catégorie…' }} value={row.category} placeholder="Catégorie" aria-label="Catégorie"
                    onChange={(v) => update(i, { category: v })} />
                    {row.category === NEW && (
                      <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
                        <input className="input" maxLength={60} placeholder="Nom de la catégorie" aria-label="Nom de la catégorie"
                          value={row.newName} onChange={(e) => update(i, { newName: e.target.value })} />
                        {row.direction === 'EXPENSE' && (
                          <Select options={BUDGET_GROUPS} value={row.newGroup} aria-label="Groupe"
                            onChange={(v) => v && update(i, { newGroup: v })} />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <ErrorMessage error={save.error} />
        </>
      )}
    </Dialog>
  )
}
