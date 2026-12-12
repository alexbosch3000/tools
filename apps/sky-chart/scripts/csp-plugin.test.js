// Tests of the Content Security Policy written into the built page.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CSP, cspPlugin, injectCsp } from './csp-plugin.js'

describe('injectCsp', () => {
  it('puts the policy first in <head>', () => {
    const html = injectCsp('<!doctype html><html><head><title>x</title><script src="/a.js"></script></head></html>')
    expect(html.indexOf('http-equiv="Content-Security-Policy"')).toBeLessThan(html.indexOf('<title>'))
    expect(html).toContain(`content="${CSP}"`)
  })

  it('refuses a page without <head>', () => {
    expect(() => injectCsp('<html></html>')).toThrow()
  })

  it('applies to builds only', () => {
    expect(cspPlugin().apply).toBe('build')
  })
})

describe('CSP', () => {
  it('matches the policy NGINX sends, except frame-ancestors', () => {
    const conf = readFileSync(new URL('../nginx/security-headers.conf', import.meta.url), 'utf8')
    const header = /Content-Security-Policy "([^"]+)"/.exec(conf)[1]
    const withoutFrame = header.split(';').map((d) => d.trim()).filter((d) => !d.startsWith('frame-ancestors')).join('; ')
    expect(CSP).toBe(withoutFrame)
  })

  it('forbids inline and third-party scripts', () => {
    expect(CSP).toContain("default-src 'self'")
    expect(CSP).not.toContain('unsafe-inline')
  })
})
