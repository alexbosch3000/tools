// Typed note, for when speaking is not possible: keyboard or the keyboard's own dictation.
import { useState } from 'react'
import { api, multipart, unwrap } from '../../api/client.ts'
import { useAction } from '../../app/useAction.ts'
import { Button, Checkbox, ErrorMessage } from '../../components/ui.tsx'

export function TextCapture() {
  const [text, setText] = useState('')
  const [noAi, setNoAi] = useState(false)
  const capture = useAction(() => unwrap(api().POST('/api/notes', {
    body: { id: crypto.randomUUID(), capturedAt: new Date().toISOString(), text, noAi },
    bodySerializer: multipart,
  })), { refresh: ['notes'], inline: true, success: 'Note enregistrée.', onSuccess: () => { setText(''); setNoAi(false) } })
  return (
    <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); capture.mutate(undefined) }}>
      <label className="block">
        <span className="sr-only">Note écrite</span>
        <textarea className="input min-h-20" placeholder="Écrire une note…" maxLength={10000} required value={text}
          onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Checkbox label="Ne pas envoyer à l'IA" checked={noAi} onChange={setNoAi} />
        <Button type="submit" variant="primary" disabled={capture.isPending || !text.trim()}>Enregistrer</Button>
      </div>
      <ErrorMessage error={capture.error} />
    </form>
  )
}
