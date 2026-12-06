// Who calls the API: the access token and the owner's name, kept in the browser between visits.

const TOKEN_KEY = 'voicenotes.token'
const USERNAME_KEY = 'voicenotes.username'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Private browsing or blocked storage: the session simply does not survive a reload.
  }
}

export function token(): string | null {
  return read(TOKEN_KEY)
}

export function setToken(value: string | null): void {
  write(TOKEN_KEY, value)
  if (value === null) write(USERNAME_KEY, null)
}

/** The name shown while the server cannot confirm the session, for capturing offline. */
export function rememberedUsername(): string | null {
  return read(USERNAME_KEY)
}

export function rememberUsername(value: string): void {
  write(USERNAME_KEY, value)
}
