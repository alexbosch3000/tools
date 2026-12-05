// What the session gate shows, including the offline case: a signed-in device keeps capturing without the server.

export interface SessionAnswer {
  setupRequired: boolean
  username?: string | null
}

/** What this device remembers from its last sign-in. */
export interface Remembered {
  token: string | null
  username: string | null
}

export type Access =
  | { view: 'loading' | 'unreachable' | 'setup' | 'login' }
  | { view: 'app', username: string, confirmed: boolean }

/**
 * The server's answer wins. Before it, or when the server cannot be reached (status 0), a device that
 * signed in earlier opens the application at once with the remembered name: recording works offline,
 * and a revoked token still leads back to login as soon as the server answers.
 */
export function access(answer: SessionAnswer | undefined, errorStatus: number | null, remembered: Remembered): Access {
  if (answer) {
    if (answer.setupRequired) return { view: 'setup' }
    return answer.username ? { view: 'app', username: answer.username, confirmed: true } : { view: 'login' }
  }
  const waiting = errorStatus === null || errorStatus === 0
  if (waiting && remembered.token && remembered.username) {
    return { view: 'app', username: remembered.username, confirmed: false }
  }
  return { view: errorStatus === null ? 'loading' : 'unreachable' }
}
