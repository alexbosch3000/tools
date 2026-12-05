// Recording format: Opus where possible, MP4 on Safari, the browser's choice otherwise; microphone errors.
import { describe, expect, it } from 'vitest'
import { AUDIO_BITS_PER_SECOND, microphoneError, pickMimeType, recorderOptions } from './recorder.ts'

const supports = (...types: string[]) => (type: string) => types.includes(type)

describe('pickMimeType', () => {
  it('prefers WebM Opus, then Ogg Opus, then MP4', () => {
    expect(pickMimeType(supports('audio/mp4', 'audio/webm;codecs=opus'))).toBe('audio/webm;codecs=opus')
    expect(pickMimeType(supports('audio/mp4', 'audio/ogg;codecs=opus'))).toBe('audio/ogg;codecs=opus')
    expect(pickMimeType(supports('audio/mp4'))).toBe('audio/mp4')
    expect(pickMimeType(supports())).toBeUndefined()
  })
})

describe('recorderOptions', () => {
  it('asks for 24 kbps and lets the browser pick the format when none is known', () => {
    expect(recorderOptions(supports('audio/mp4'))).toEqual({ audioBitsPerSecond: AUDIO_BITS_PER_SECOND, mimeType: 'audio/mp4' })
    expect(recorderOptions(supports())).toEqual({ audioBitsPerSecond: 24_000 })
  })
})

describe('microphoneError', () => {
  it('explains a refusal and a missing microphone', () => {
    expect(microphoneError(new DOMException('no', 'NotAllowedError'), true)).toMatch(/Micro refusé/)
    expect(microphoneError(new DOMException('none', 'NotFoundError'), true)).toBe('Aucun micro trouvé sur cet appareil.')
  })

  it('points to HTTPS when the page is not a secure context', () => {
    expect(microphoneError(new TypeError('mediaDevices is undefined'), false)).toMatch(/https:\/\//)
  })
})
