// Conversions between text, bytes and the notations of bytes: Base64, hexadecimal, binary, decimal.
import { ToolError, type Choice } from '../tool.ts'

export const CHARSETS: Choice[] = [
  { value: 'utf-8', label: 'UTF-8' },
  { value: 'utf-16le', label: 'UTF-16 LE (PowerShell)' },
  { value: 'windows-1252', label: 'Windows-1252 (ISO-8859-1)' },
  { value: 'iso-8859-15', label: 'ISO-8859-15 (Latin-9)' },
]

export function encodeText(text: string, charset: string): Uint8Array {
  if (charset === 'utf-8') return new TextEncoder().encode(text)
  if (charset === 'utf-16le') {
    const view = new DataView(new ArrayBuffer(text.length * 2))
    for (let i = 0; i < text.length; i++) view.setUint16(i * 2, text.charCodeAt(i), true)
    return new Uint8Array(view.buffer)
  }
  const codes = singleByteCodes(charset)
  return Uint8Array.from(text, (character) => {
    const code = codes.get(character)
    if (code === undefined) throw new ToolError(`Le caractère « ${character} » n'existe pas en ${charset}.`)
    return code
  })
}

/** Returns undefined when the bytes are not valid in that charset. A byte order mark is kept. */
export function decodeText(bytes: Uint8Array, charset: string): string | undefined {
  try {
    return new TextDecoder(charset, { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    return undefined
  }
}

// Browsers decode every charset but only encode UTF-8: the reverse table comes from decoding the 256 bytes.
function singleByteCodes(charset: string): Map<string, number> {
  const decoder = new TextDecoder(charset)
  return new Map(Array.from({ length: 256 }, (_, code) => [decoder.decode(Uint8Array.of(code)), code]))
}

export function toBase64(bytes: Uint8Array): string {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
}

/** Accepts the standard and URL-safe alphabets, line breaks and missing padding. */
export function fromBase64(text: string): Uint8Array {
  const compact = text.replace(/\s/g, '').replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/')
  const invalid = compact.match(/[^A-Za-z0-9+/]/u)
  if (invalid) throw new ToolError(`Caractère interdit en Base64 : « ${invalid[0]} ».`)
  if (compact.length % 4 === 1) throw new ToolError('Base64 incomplet : il manque des caractères.')
  return Uint8Array.from(atob(compact), (character) => character.charCodeAt(0))
}

export function toHex(bytes: Uint8Array, separator = ' '): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(separator)
}

/** Accepts "48 65", "4865", "48:65", "0x48, 0x65" and "\x48\x65". */
export function fromHex(text: string): Uint8Array {
  const digits = text.replace(/0x|\\x|[\s:,;-]/gi, '')
  if (!/^[0-9a-f]*$/i.test(digits)) throw new ToolError('Hexadécimal invalide : seuls 0-9 et a-f sont permis.')
  if (digits.length % 2 !== 0) throw new ToolError('Hexadécimal incomplet : il faut deux chiffres par octet.')
  return Uint8Array.from(digits.match(/../g) ?? [], (pair) => parseInt(pair, 16))
}

export function toBinary(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(2).padStart(8, '0')).join(' ')
}

export function fromBinary(text: string): Uint8Array {
  const digits = text.replace(/0b|[\s,;_]/gi, '')
  if (!/^[01]*$/.test(digits)) throw new ToolError('Binaire invalide : seuls 0 et 1 sont permis.')
  if (digits.length % 8 !== 0) throw new ToolError('Binaire incomplet : il faut huit chiffres par octet.')
  return Uint8Array.from(digits.match(/.{8}/g) ?? [], (group) => parseInt(group, 2))
}

export function toDecimal(bytes: Uint8Array): string {
  return Array.from(bytes).join(' ')
}

export function fromDecimal(text: string): Uint8Array {
  const numbers = text.split(/[\s,;[\]]+/).filter(Boolean)
  return Uint8Array.from(numbers, (number) => {
    if (!/^\d+$/.test(number) || Number(number) > 255) {
      throw new ToolError(`« ${number} » n'est pas un octet : une valeur de 0 à 255 est attendue.`)
    }
    return Number(number)
  })
}
