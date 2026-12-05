// The session gate's choice: the server's answer, or the remembered sign-in while offline.
import { describe, expect, it } from 'vitest'
import { access } from './access.ts'

const signedIn = { token: 't', username: 'alex' }
const unknown = { token: null, username: null }

describe('access', () => {
  it('follows the server once it answered', () => {
    expect(access({ setupRequired: true, username: null }, null, signedIn)).toEqual({ view: 'setup' })
    expect(access({ setupRequired: false, username: null }, null, signedIn)).toEqual({ view: 'login' })
    expect(access({ setupRequired: false, username: 'alex' }, null, unknown))
      .toEqual({ view: 'app', username: 'alex', confirmed: true })
  })

  it('opens the app with the remembered name while waiting or offline', () => {
    expect(access(undefined, null, signedIn)).toEqual({ view: 'app', username: 'alex', confirmed: false })
    expect(access(undefined, 0, signedIn)).toEqual({ view: 'app', username: 'alex', confirmed: false })
  })

  it('without an earlier sign-in, or on a server error, waits or reports it', () => {
    expect(access(undefined, null, unknown)).toEqual({ view: 'loading' })
    expect(access(undefined, 0, unknown)).toEqual({ view: 'unreachable' })
    expect(access(undefined, 500, signedIn)).toEqual({ view: 'unreachable' })
  })
})
