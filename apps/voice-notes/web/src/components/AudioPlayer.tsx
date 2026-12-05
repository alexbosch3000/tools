// Plays the recording of a note: fetched with the access token, then played from a blob: URL.
import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '../api/client.ts'

export function AudioPlayer({ noteId }: { noteId: string }) {
  const audio = useQuery({
    queryKey: ['notes', noteId, 'audio'],
    queryFn: () => unwrap(api().GET('/api/notes/{id}/audio', { params: { path: { id: noteId } }, parseAs: 'blob' })),
    staleTime: Infinity,
  })
  const url = useMemo(() => (audio.data ? URL.createObjectURL(audio.data as Blob) : null), [audio.data])
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])
  if (audio.isError) return <p className="text-sm text-ink-3">{audio.error.message}</p>
  if (!url) return null
  return <audio controls preload="metadata" src={url} className="w-full" aria-label="Enregistrement de la note" />
}
