// Typed note, for when speaking is not possible: keyboard or the keyboard's own dictation. Kept offline like a recording.
import { useState } from 'react'
import { enqueue } from '../../app/outbox.ts'
import { useFeedback } from '../../app/useFeedback.ts'
import { Button } from '../../components/ui.tsx'

export function TextCapture({ themeId, noAi }: { themeId: number | null, noAi: boolean }) {
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const feedback = useFeedback()
  const save = async () => {
    setSaving(true)
    try {
      await enqueue({ id: crypto.randomUUID(), capturedAt: new Date().toISOString(), text: text.trim(), themeId, noAi })
      setText('')
      feedback.notify(navigator.onLine ? 'Note enregistrée.' : 'Note gardée sur l’appareil : envoi au retour du réseau.')
    } catch {
      feedback.notify('La note n’a pas pu être gardée sur l’appareil.', 'error')
    } finally {
      setSaving(false)
    }
  }
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <label className="block">
        <span className="sr-only">Note écrite</span>
        <textarea className="input min-h-20" placeholder="Ou écrire une note…" maxLength={10000} required value={text}
          onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={saving || !text.trim()}>Enregistrer le texte</Button>
      </div>
    </form>
  )
}
