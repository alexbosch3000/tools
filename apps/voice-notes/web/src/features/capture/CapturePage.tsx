// Capture: one tap to record, one tap to stop; optional theme known in advance and "private" flag; text fallback.
import { useEffect, useRef, useState } from 'react'
import { enqueue, usePendingNotes } from '../../app/outbox.ts'
import { useStatus, useThemes } from '../../app/queries.ts'
import { useFeedback } from '../../app/useFeedback.ts'
import { ThemeSelect } from '../../components/ThemeSelect.tsx'
import { Card, Checkbox, PageHeader } from '../../components/ui.tsx'
import { formatDuration } from '../../lib/format.ts'
import { microphoneError, startRecording, type Recording } from '../../lib/recorder.ts'
import { TextCapture } from './TextCapture.tsx'

const DEFAULT_MAX_SECONDS = 300

export function CapturePage() {
  const themes = useThemes()
  const status = useStatus()
  const feedback = useFeedback()
  const pending = usePendingNotes()
  const [themeId, setThemeId] = useState<number | null>(null)
  const [noAi, setNoAi] = useState(false)
  const [recording, setRecording] = useState<{ handle: Recording, startedAt: Date } | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const maxSeconds = status.data?.maxAudioSeconds ?? DEFAULT_MAX_SECONDS
  // The recording in progress, also for the automatic stop at the longest duration and for leaving the page.
  const current = useRef<{ handle: Recording, startedAt: Date } | null>(null)
  const options = useRef({ themeId, noAi })
  useEffect(() => { options.current = { themeId, noAi } }, [themeId, noAi])

  useEffect(() => {
    if (!recording) return
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - recording.startedAt.getTime()) / 1000)), 250)
    return () => clearInterval(timer)
  }, [recording])

  // Leaving the page while recording keeps nothing and frees the microphone.
  useEffect(() => () => current.current?.handle.cancel(), [])

  const stop = async () => {
    const active = current.current
    if (!active) return
    current.current = null
    setRecording(null)
    const audio = await active.handle.stop()
    try {
      await enqueue({ id: crypto.randomUUID(), capturedAt: active.startedAt.toISOString(), audio, ...options.current })
      feedback.notify(navigator.onLine ? 'Note envoyée : transcription en cours.' : 'Note gardée sur l’appareil : envoi au retour du réseau.')
    } catch {
      feedback.notify('La note n’a pas pu être gardée sur l’appareil.', 'error')
    }
  }

  const start = async () => {
    setError(null)
    try {
      const handle = await startRecording(maxSeconds, () => { void stop() })
      current.current = { handle, startedAt: new Date() }
      setElapsed(0)
      setRecording(current.current)
    } catch (e) {
      setError(microphoneError(e))
    }
  }

  return (
    <>
      <PageHeader title="Noter" subtitle={pending > 0 ? `${pending} note(s) en attente d’envoi` : undefined} />
      <Card>
        <div className="flex flex-col items-center gap-4 py-4">
          <button type="button" onClick={() => { void (recording ? stop() : start()) }}
            aria-pressed={recording !== null}
            className={`flex h-32 w-32 items-center justify-center rounded-full text-white shadow-lg transition focus-visible:outline-4 focus-visible:outline-offset-4 ${recording ? 'animate-pulse bg-danger' : 'bg-accent hover:brightness-110'}`}>
            <span className="sr-only">{recording ? 'Arrêter l’enregistrement' : 'Enregistrer une note'}</span>
            <svg viewBox="0 0 24 24" className="h-14 w-14" fill="currentColor" aria-hidden="true">
              {recording ? <rect x="6" y="6" width="12" height="12" rx="2" />
                : <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zm7 10a7 7 0 0 1-14 0H3a9 9 0 0 0 8 8.94V23h2v-2.06A9 9 0 0 0 21 12z" />}
            </svg>
          </button>
          <p className={recording ? 'font-mono text-lg tabular-nums' : 'text-ink-2'} aria-live="polite">
            {recording ? `${formatDuration(elapsed)} / ${formatDuration(maxSeconds)}` : 'Touchez pour parler'}
          </p>
          {error && <p role="alert" className="text-center text-sm text-danger">{error}</p>}
        </div>
        <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          <ThemeSelect themes={themes.data ?? []} value={themeId} onChange={setThemeId}
            placeholder="Thème : à trier plus tard" label="Thème connu d’avance" />
          <Checkbox label="Ne pas envoyer à l’IA" checked={noAi} onChange={setNoAi} />
        </div>
      </Card>
      <Card className="mt-4"><TextCapture themeId={themeId} noAi={noAi} /></Card>
    </>
  )
}
