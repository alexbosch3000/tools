// Encodes a text in Base64 or Base64URL, and decodes both.
import { CHARSETS, decodeText, encodeText, fromBase64, toBase64, toHex } from '../lib/bytes.ts'
import type { OptionValues, Result, Tool } from '../tool.ts'

export const base64: Tool = {
  id: 'base64',
  category: 'Encodage',
  name: 'Base64',
  summary: 'Encoder ou décoder en Base64 et Base64URL.',
  keywords: 'b64 base64url encode decode secret kubernetes jwt powershell encodedcommand',
  example: 'admin:s3cr3t',
  options: [
    {
      id: 'mode',
      label: 'Opération',
      choices: [
        { value: 'encode', label: 'Encoder' },
        { value: 'decode', label: 'Décoder' },
      ],
    },
    {
      id: 'alphabet',
      label: 'Alphabet (encodage)',
      choices: [
        { value: 'standard', label: 'Standard' },
        { value: 'url', label: 'URL, sans remplissage' },
      ],
    },
    { id: 'charset', label: 'Charset du texte', choices: CHARSETS },
  ],
  run: (input, options) => (options.mode === 'encode' ? encode(input, options) : decode(input, options)),
}

function encode(input: string, { alphabet, charset }: OptionValues): Result {
  const encoded = toBase64(encodeText(input, charset))
  if (alphabet === 'standard') return { output: encoded }
  return { output: encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
}

function decode(input: string, { charset }: OptionValues): Result {
  const bytes = fromBase64(input)
  const text = decodeText(bytes, charset)
  if (text !== undefined) return { output: text }
  return {
    output: toHex(bytes),
    notes: [`Le contenu n'est pas du texte ${charset} : ses octets sont affichés en hexadécimal.`],
  }
}
