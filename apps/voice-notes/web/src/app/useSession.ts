// The signed-in owner, for every page rendered inside SessionGate.
import { createContext, useContext } from 'react'
import type { Schemas } from '../api/client.ts'
import { setToken } from './connection.ts'
import { forgetData, queryClient } from './queryClient.ts'

export interface Session {
  username: string
  logout: () => Promise<void>
}

export const SessionContext = createContext<Session | null>(null)

export function useSession(): Session {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession outside SessionGate')
  return session
}

/** Stores a token received from login, setup or a password change, and shows the owner at once. */
export function signIn({ token, username }: Schemas['Session']): void {
  setToken(token)
  forgetData()
  queryClient.setQueryData<Schemas['SessionState']>(['session'], { setupRequired: false, username })
}
