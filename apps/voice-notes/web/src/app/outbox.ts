// The device's outbox: IndexedDB storage, upload to POST /api/notes, and when to try again.
import { useEffect, useSyncExternalStore } from 'react'
import { api, multipart } from '../api/client.ts'
import { createOutbox, type OutboxStore, type PendingNote, type SendStatus } from '../lib/outbox.ts'
import { queryClient } from './queryClient.ts'

const DB = 'voicenotes'
const STORE = 'outbox'

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return database().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const request = run(tx.objectStore(STORE))
    tx.oncomplete = () => { db.close(); resolve(request.result) }
    tx.onerror = () => { db.close(); reject(tx.error) }
  }))
}

const indexedDbStore: OutboxStore = {
  all: () => transaction('readonly', (s) => s.getAll() as IDBRequest<PendingNote[]>),
  put: (note) => transaction('readwrite', (s) => s.put(note)).then(() => undefined),
  delete: (id) => transaction('readwrite', (s) => s.delete(id)).then(() => undefined),
}

async function send(note: PendingNote): Promise<SendStatus> {
  const { response } = await api().POST('/api/notes', {
    // The generated type says string for a binary field; the form carries the Blob itself.
    body: { id: note.id, capturedAt: note.capturedAt, text: note.text, audio: note.audio as unknown as string,
      themeId: note.themeId, noAi: note.noAi },
    bodySerializer: multipart,
  })
  return response.status
}

export const outbox = createOutbox(indexedDbStore, send)

let pendingCount = 0
const listeners = new Set<() => void>()

function publish(count: number) {
  pendingCount = count
  listeners.forEach((listener) => listener())
}

/** Sends what is due, then refreshes the notes when something reached the server. */
export async function flushOutbox(): Promise<void> {
  const result = await outbox.flush()
  publish(result.pending)
  if (result.sent > 0 || result.rejected > 0) await queryClient.invalidateQueries({ queryKey: ['notes'] })
}

/** Keeps the note on the device first, then tries to send it at once. */
export async function enqueue(note: Parameters<typeof outbox.add>[0]): Promise<void> {
  await outbox.add(note)
  publish(await outbox.pending())
  await flushOutbox()
}

/** Notes still on the device, for the capture page. */
export function usePendingNotes(): number {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, () => pendingCount)
}

/** Sends at startup, when the network comes back, and every 30 seconds while notes wait. */
export function useOutboxSync(): void {
  useEffect(() => {
    const flush = () => { void flushOutbox().catch(() => undefined) }
    flush()
    window.addEventListener('online', flush)
    const timer = setInterval(() => { if (pendingCount > 0) flush() }, 30_000)
    return () => {
      window.removeEventListener('online', flush)
      clearInterval(timer)
    }
  }, [])
}
