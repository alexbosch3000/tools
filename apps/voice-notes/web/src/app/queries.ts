// Queries shared by several pages: themes, notes and the status of the engines.
import { useQuery } from '@tanstack/react-query'
import { api, unwrap, type Schemas } from '../api/client.ts'
import { refreshInterval } from '../lib/triage.ts'

export function useStatus() {
  return useQuery({ queryKey: ['status'], queryFn: () => unwrap(api().GET('/api/status')) })
}

export function useThemes() {
  return useQuery({ queryKey: ['themes'], queryFn: () => unwrap(api().GET('/api/themes')) })
}

type Filter = { status?: Schemas['NoteStatus'], themeId?: number, q?: string }

export function useNotes(filter: Filter) {
  return useQuery({
    queryKey: ['notes', filter],
    queryFn: () => unwrap(api().GET('/api/notes', { params: { query: filter } })),
    refetchInterval: (query) => refreshInterval(query.state.data),
  })
}

export function useNote(id: string) {
  return useQuery({
    queryKey: ['notes', id],
    queryFn: () => unwrap(api().GET('/api/notes/{id}', { params: { path: { id } } })),
    refetchInterval: (query) => refreshInterval(query.state.data && [query.state.data]),
  })
}
