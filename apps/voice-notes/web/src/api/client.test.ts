// Unwrapping of API results into data or French errors.
import { describe, expect, it } from 'vitest'
import { ApiError, errorMessage, multipart, unwrap } from './client.ts'

const response = (status: number) => new Response(null, { status })

describe('unwrap', () => {
  it('returns the data of a successful call', async () => {
    await expect(unwrap(Promise.resolve({ data: { id: 1 }, response: response(200) }))).resolves.toEqual({ id: 1 })
  })

  it('throws the detail of a problem response', async () => {
    const call = unwrap(Promise.resolve({ error: { detail: 'Note introuvable.' }, response: response(409) }))
    await expect(call).rejects.toEqual(new ApiError(409, 'Note introuvable.'))
  })

  it('replaces technical details and network failures by French messages', async () => {
    expect(errorMessage(400, 'Invalid request content.')).toBe('Données invalides : vérifiez le formulaire.')
    await expect(unwrap(Promise.reject(new TypeError('Failed to fetch')))).rejects.toMatchObject({ status: 0 })
  })
})

describe('multipart', () => {
  it('sends fields as text and leaves absent ones out', () => {
    const form = multipart({ id: 'a', noAi: false, themeId: 3, text: undefined, audio: null })
    expect([...form.keys()]).toEqual(['id', 'noAi', 'themeId'])
    expect(form.get('noAi')).toBe('false')
    expect(form.get('themeId')).toBe('3')
  })
})
