// Who calls the API: the access token, kept in the browser between visits.

const TOKEN_KEY = 'voicenotes.token'

export function token(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(TOKEN_KEY)
    else localStorage.setItem(TOKEN_KEY, value)
  } catch {
    // Private browsing or blocked storage: the session simply does not survive a reload.
  }
}
