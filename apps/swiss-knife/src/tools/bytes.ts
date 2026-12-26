// Shows a text or a sequence of bytes in every notation at once.
import {
  CHARSETS, decodeText, encodeText, fromBase64, fromBinary, fromDecimal, fromHex, toBase64, toBinary, toDecimal, toHex,
} from '../lib/bytes.ts'
import type { OptionValues, Result, Row, Tool } from '../tool.ts'

export const bytes: Tool = {
  id: 'bytes',
  category: 'Encodage',
  name: 'Octets et ASCII',
  summary: 'Voir un texte en hexadécimal, binaire, décimal et points de code, ou l\'inverse.',
  keywords: 'byte hex hexadecimal binary binaire decimal ascii unicode code point dump bom invisible',
  example: 'Été 5€',
  options: [
    {
      id: 'from',
      label: 'Entrée',
      choices: [
        { value: 'text', label: 'Texte' },
        { value: 'hex', label: 'Hexadécimal' },
        { value: 'binary', label: 'Binaire' },
        { value: 'decimal', label: 'Décimal' },
        { value: 'base64', label: 'Base64' },
      ],
    },
    { id: 'charset', label: 'Charset du texte', choices: CHARSETS },
  ],
  run,
}

const READERS: Record<string, (input: string, charset: string) => Uint8Array> = {
  text: encodeText,
  hex: fromHex,
  binary: fromBinary,
  decimal: fromDecimal,
  base64: fromBase64,
}

function run(input: string, { from, charset }: OptionValues): Result {
  const content = READERS[from](input, charset)
  const text = decodeText(content, charset)
  const characters = [...(text ?? '')]
  const rows: Row[] = [
    { label: 'Hexadécimal', value: toHex(content) },
    { label: 'Binaire', value: toBinary(content) },
    { label: 'Décimal', value: toDecimal(content) },
    { label: 'Base64', value: toBase64(content) },
    { label: 'Taille en octets', value: String(content.length) },
  ]
  if (text === undefined) return { output: rows, notes: [`Ces octets ne sont pas du texte ${charset} valide.`] }
  return {
    output: [
      { label: 'Texte', value: text },
      { label: 'Points de code', value: characters.map(codePoint).join(' ') },
      ...rows,
      { label: 'Nombre de caractères', value: String(characters.length) },
    ],
  }
}

function codePoint(character: string): string {
  return `U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`
}
