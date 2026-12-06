// Offline outbox: notes kept until the server has them, in capture order, with growing delays when it fails.
import { describe, expect, it } from 'vitest'
import { createOutbox, disposition, retryDelay, type OutboxStore, type PendingNote, type SendStatus } from './outbox.ts'

function memoryStore(): OutboxStore & { notes: Map<string, PendingNote> } {
  const notes = new Map<string, PendingNote>()
  return {
    notes,
    all: async () => [...notes.values()],
    put: async (note) => { notes.set(note.id, note) },
    delete: async (id) => { notes.delete(id) },
  }
}

const note = (id: string, capturedAt: string) => ({ id, capturedAt, text: id, themeId: null, noAi: false })

describe('disposition', () => {
  it('drops a note once stored, keeps it while the server cannot take it yet', () => {
    expect([201, 200, 409].map(disposition)).toEqual(['done', 'done', 'done'])
    expect([400, 413].map(disposition)).toEqual(['rejected', 'rejected'])
    expect((['network', 401, 429, 500, 503] as SendStatus[]).map(disposition)).toEqual(['retry', 'retry', 'retry', 'retry', 'retry'])
  })
})

describe('retryDelay', () => {
  it('doubles from 2 seconds up to 5 minutes', () => {
    expect([1, 2, 3, 10, 20].map(retryDelay)).toEqual([2_000, 4_000, 8_000, 300_000, 300_000])
  })
})

describe('createOutbox', () => {
  it('sends in capture order and forgets what the server stored', async () => {
    const store = memoryStore()
    const sent: string[] = []
    const outbox = createOutbox(store, async (n) => { sent.push(n.id); return n.id === 'bad' ? 400 : 201 }, () => 1_000)
    await outbox.add(note('b', '2026-11-03T09:01:00Z'))
    await outbox.add(note('a', '2026-11-03T09:00:00Z'))
    await outbox.add(note('bad', '2026-11-03T09:02:00Z'))

    expect(await outbox.flush()).toEqual({ sent: 2, rejected: 1, pending: 0 })
    expect(sent).toEqual(['a', 'b', 'bad'])
    expect(await outbox.pending()).toBe(0)
  })

  it('keeps every note while offline and sends them as soon as the network is back', async () => {
    const store = memoryStore()
    let online = false
    let calls = 0
    const outbox = createOutbox(store, async () => {
      calls++
      if (!online) throw new TypeError('Failed to fetch')
      return 201
    }, () => 1_000)
    await outbox.add(note('a', '2026-11-03T09:00:00Z'))
    await outbox.add(note('b', '2026-11-03T09:01:00Z'))

    expect(await outbox.flush()).toEqual({ sent: 0, rejected: 0, pending: 2 })
    expect(await outbox.flush()).toEqual({ sent: 0, rejected: 0, pending: 2 })
    expect(calls).toBe(2)
    expect(store.notes.get('a')).toMatchObject({ attempts: 0, nextAttemptAt: 0 })

    online = true
    expect(await outbox.flush()).toEqual({ sent: 2, rejected: 0, pending: 0 })
  })

  it('waits longer and longer while the server answers with an error', async () => {
    const store = memoryStore()
    let clock = 1_000
    let status = 503
    const outbox = createOutbox(store, async () => status, () => clock)
    await outbox.add(note('a', '2026-11-03T09:00:00Z'))
    await outbox.add(note('b', '2026-11-03T09:01:00Z'))

    expect(await outbox.flush()).toEqual({ sent: 0, rejected: 0, pending: 2 })
    expect(store.notes.get('a')).toMatchObject({ attempts: 1, nextAttemptAt: 3_000 })

    status = 201
    expect(await outbox.flush()).toEqual({ sent: 0, rejected: 0, pending: 2 })
    clock = 3_000
    expect(await outbox.flush()).toEqual({ sent: 2, rejected: 0, pending: 0 })
  })

  it('runs one flush at a time', async () => {
    const store = memoryStore()
    let calls = 0
    const outbox = createOutbox(store, async () => { calls++; return 201 })
    await outbox.add(note('a', '2026-11-03T09:00:00Z'))

    await Promise.all([outbox.flush(), outbox.flush()])
    expect(calls).toBe(1)
  })
})
