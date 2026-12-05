// Notes waiting to be uploaded: stored on the device at once, sent in capture order, retried with growing delays.

/** A captured note not yet acknowledged by the server. */
export interface PendingNote {
  id: string
  capturedAt: string
  audio?: Blob
  text?: string
  themeId: number | null
  noAi: boolean
  attempts: number
  /** Epoch milliseconds before which the note is not sent again. */
  nextAttemptAt: number
}

/** Where pending notes survive a closed tab or a restart: IndexedDB in the browser, memory in tests. */
export interface OutboxStore {
  all: () => Promise<PendingNote[]>
  put: (note: PendingNote) => Promise<void>
  delete: (id: string) => Promise<void>
}

/** HTTP status of an upload, or 'network' when the server could not be reached. */
export type SendStatus = number | 'network'

export type Disposition = 'done' | 'rejected' | 'retry'

/**
 * done: stored (201), or already stored by an earlier attempt (200, 409); rejected: the server will
 * never take it (invalid, too large); retry: offline, signed out, rate-limited or server error, the
 * last three after a growing delay.
 */
export function disposition(status: SendStatus): Disposition {
  if (status === 'network') return 'retry'
  if ((status >= 200 && status < 300) || status === 409) return 'done'
  if (status === 400 || status === 413 || status === 415 || status === 422) return 'rejected'
  return 'retry'
}

const MAX_DELAY = 5 * 60_000

/** 2 s, 4 s, 8 s… up to 5 minutes. */
export function retryDelay(attempts: number): number {
  return Math.min(2_000 * 2 ** Math.max(attempts - 1, 0), MAX_DELAY)
}

export interface FlushResult {
  sent: number
  rejected: number
  pending: number
}

export interface Outbox {
  add: (note: Omit<PendingNote, 'attempts' | 'nextAttemptAt'>) => Promise<void>
  /** Sends every note that is due, oldest capture first; one flush at a time. */
  flush: () => Promise<FlushResult>
  pending: () => Promise<number>
}

export function createOutbox(store: OutboxStore, send: (note: PendingNote) => Promise<SendStatus>,
  now: () => number = Date.now): Outbox {
  let running: Promise<FlushResult> | null = null

  async function run(): Promise<FlushResult> {
    const notes = (await store.all()).sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
    const result: FlushResult = { sent: 0, rejected: 0, pending: 0 }
    for (const note of notes) {
      if (note.nextAttemptAt > now()) {
        result.pending++
        continue
      }
      const status = await send(note).catch((): SendStatus => 'network')
      const outcome = disposition(status)
      if (status === 'network') {
        // Offline: the next notes would fail the same way. No delay: the next flush comes with the network.
        result.pending += notes.length - notes.indexOf(note)
        break
      }
      if (outcome === 'retry') {
        const attempts = note.attempts + 1
        await store.put({ ...note, attempts, nextAttemptAt: now() + retryDelay(attempts) })
        result.pending++
      } else {
        await store.delete(note.id)
        if (outcome === 'done') result.sent++
        else result.rejected++
      }
    }
    return result
  }

  return {
    add: (note) => store.put({ ...note, attempts: 0, nextAttemptAt: 0 }),
    flush: () => {
      running ??= run().finally(() => { running = null })
      return running
    },
    pending: async () => (await store.all()).length,
  }
}
