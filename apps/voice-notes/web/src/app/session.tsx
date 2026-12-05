// Session gate: first-run setup and login before the application, which also opens offline once signed in.
import { useEffect, useMemo, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, ApiError, onUnauthorized, unwrap, type Schemas } from '../api/client.ts'
import { access } from '../lib/access.ts'
import { rememberedUsername, rememberUsername, setToken, token } from './connection.ts'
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
  const errorStatus = state.error ? (state.error instanceof ApiError ? state.error.status : 0) : null
  const gate = access(state.data, errorStatus, { token: token(), username: rememberedUsername() })
  const username = gate.view === 'app' ? gate.username : null
  const confirmed = gate.view === 'app' && gate.confirmed

  useEffect(() => onUnauthorized(signedOut), [])
  useEffect(() => { if (username && confirmed) rememberUsername(username) }, [username, confirmed])

  const session = useMemo<Session | null>(() => username === null ? null : {
    username,
    logout: async () => {
      await api().POST('/api/auth/logout').catch(() => undefined)
      signedOut()
      forgetData()
    },
  }, [username])

  switch (gate.view) {
    case 'loading': return <div className="mx-auto max-w-sm p-10"><Loading /></div>
    case 'unreachable': return <Unreachable error={state.error ?? new Error()} retry={() => state.refetch()} />
    case 'setup': return <SetupPage />
    case 'login': return <LoginPage />
    case 'app': return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
  }
}
