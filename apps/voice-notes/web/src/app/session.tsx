// Session gate: first-run setup and login before the application.
import { useEffect, useMemo, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, onUnauthorized, unwrap, type Schemas } from '../api/client.ts'
import { setToken } from './connection.ts'
import { forgetData, queryClient } from './queryClient.ts'
import { LoginPage, SetupPage, Unreachable } from '../features/auth/AccessPages.tsx'
import { Loading } from '../components/ui.tsx'
import { SessionContext, type Session } from './useSession.ts'

function signedOut(): void {
  setToken(null)
  queryClient.setQueryData<Schemas['SessionState']>(['session'], (s) => s && { ...s, username: null })
}

/** Shows what is needed before the application: setup, login, or the server being unreachable. */
export function SessionGate({ children }: { children: ReactNode }) {
  const state = useQuery({ queryKey: ['session'], queryFn: () => unwrap(api().GET('/api/session')) })
  const username = state.data?.username ?? null

  useEffect(() => onUnauthorized(signedOut), [])

  const session = useMemo<Session | null>(() => username === null ? null : {
    username,
    logout: async () => {
      await api().POST('/api/auth/logout').catch(() => undefined)
      signedOut()
      forgetData()
    },
  }, [username])

  if (state.isPending) return <div className="mx-auto max-w-sm p-10"><Loading /></div>
  if (state.isError) return <Unreachable error={state.error} retry={() => state.refetch()} />
  if (state.data.setupRequired) return <SetupPage />
  if (!session) return <LoginPage />
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
}
