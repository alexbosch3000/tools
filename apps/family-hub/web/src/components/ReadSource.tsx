// First step of an import: a photo (or PDF) to read on the server, or pasted text, one entry per line.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '../api/client.ts'
import { encodeUpload } from '../lib/photo.ts'
import { Button, ErrorMessage, Field } from './ui.tsx'

export type Source = { photo: { fileName: string, data: string } } | { text: string }

interface Props {
  textLabel: string
  /** Reads the source on the server; errors are shown here. */
  onRead: (source: Source) => Promise<unknown>
}

export function ReadSource({ textLabel, onRead }: Props) {
  const status = useQuery({ queryKey: ['ocr', 'status'], staleTime: Infinity,
    queryFn: () => unwrap(api().GET('/api/ocr/status')) })
  const photos = status.data?.photos ?? false
  const [mode, setMode] = useState<'photo' | 'text'>('text')
  const [file, setFile] = useState<File | null>(null)
  const [text, setText] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const current = photos ? mode : 'text'

  const read = async () => {
    setPending(true)
    setError(null)
    try {
      await onRead(current === 'photo' && file ? { photo: await encodeUpload(file) } : { text })
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void read() }} className="space-y-3">
      {photos && (
        <div role="radiogroup" aria-label="Source" className="flex w-fit rounded-lg bg-surface-2 p-1">
          {([['text', 'Texte'], ['photo', 'Photo ou PDF']] as const).map(([code, label]) => (
            <button key={code} type="button" role="radio" aria-checked={current === code} onClick={() => setMode(code)}
              className={`rounded-md px-3 py-1 text-sm ${current === code ? 'bg-surface font-medium shadow' : 'text-ink-2'}`}>{label}</button>
          ))}
        </div>
      )}
      {current === 'photo'
        ? (
          <Field label="Photo ou PDF" hint="Une liste imprimée ou tapée se lit bien ; l'écriture manuscrite beaucoup moins : préférez alors le texte.">
            <input className="input" type="file" accept="image/*,application/pdf" required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
        )
        : (
          <Field label={textLabel}>
            <textarea className="input" rows={8} required maxLength={10000} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
        )}
      <ErrorMessage error={error} />
      <Button type="submit" variant="primary" disabled={pending}>{pending ? 'Lecture…' : 'Lire'}</Button>
    </form>
  )
}
