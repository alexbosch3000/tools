// Microphone recording: mono Opus at 24 kbps where the browser can, AAC in MP4 on Safari, stopped at the longest duration.

/** Formats tried in order: WebM/Opus (Chrome, Firefox, Android), Ogg/Opus, then MP4/AAC (Safari). */
export const RECORDING_TYPES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'] as const

/** Enough for speech: about 180 kB per minute. */
export const AUDIO_BITS_PER_SECOND = 24_000

/** The first format the browser records, or undefined to let it choose. */
export function pickMimeType(isSupported: (type: string) => boolean): string | undefined {
  return RECORDING_TYPES.find((type) => isSupported(type))
}

export function recorderOptions(isSupported: (type: string) => boolean): MediaRecorderOptions {
  const mimeType = pickMimeType(isSupported)
  return { audioBitsPerSecond: AUDIO_BITS_PER_SECOND, ...(mimeType ? { mimeType } : {}) }
}

/** Why the microphone could not be used, in the owner's words. */
export function microphoneError(error: unknown, secure: boolean = window.isSecureContext): string {
  // Browsers hide the microphone from pages served over plain HTTP.
  if (!secure) return 'L’enregistrement demande une connexion sécurisée : ouvrez l’application en https://.'
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Micro refusé : autorisez-le pour ce site dans les réglages du navigateur.'
  }
  if (name === 'NotFoundError') return 'Aucun micro trouvé sur cet appareil.'
  if (typeof MediaRecorder === 'undefined') return 'Ce navigateur ne sait pas enregistrer : écrivez la note.'
  return 'Le micro est indisponible : écrivez la note ou réessayez.'
}

export interface Recording {
  /** Stops and gives the recording. */
  stop: () => Promise<Blob>
  /** Stops and throws the recording away. */
  cancel: () => void
}

/**
 * Starts recording the microphone. The recording stops by itself after maxSeconds; onLimit is then
 * called and stop() gives what was recorded.
 */
export async function startRecording(maxSeconds: number, onLimit: () => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  })
  const recorder = new MediaRecorder(stream, recorderOptions((type) => MediaRecorder.isTypeSupported(type)))
  const chunks: Blob[] = []
  const stopped = new Promise<Blob>((resolve) => {
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data) }
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop())
      resolve(new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || 'audio/webm' }))
    }
  })
  const limit = setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); onLimit() }, maxSeconds * 1000)
  recorder.start(1000)
  const halt = () => {
    clearTimeout(limit)
    if (recorder.state !== 'inactive') recorder.stop()
  }
  return {
    stop: () => { halt(); return stopped },
    cancel: () => { halt(); chunks.length = 0 },
  }
}
