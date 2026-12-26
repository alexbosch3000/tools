// Percent-encodes and decodes URLs and their components.
import { ToolError, type Tool } from '../tool.ts'

const OPERATIONS: Record<string, (input: string) => string> = {
  component: encodeURIComponent,
  url: encodeURI,
  decode: decodeURIComponent,
  form: (input) => decodeURIComponent(input.replace(/\+/g, ' ')),
}

export const url: Tool = {
  id: 'url',
  category: 'Encodage',
  name: 'URL',
  summary: 'Encoder ou décoder une URL ou un paramètre.',
  keywords: 'uri percent encode decode query param formulaire urlencoded',
  example: 'équipe=ops & dev?',
  options: [
    {
      id: 'mode',
      label: 'Opération',
      choices: [
        { value: 'component', label: 'Encoder un paramètre' },
        { value: 'url', label: 'Encoder une URL entière' },
        { value: 'decode', label: 'Décoder' },
        { value: 'form', label: 'Décoder un formulaire (+ = espace)' },
      ],
    },
  ],
  run(input, { mode }) {
    try {
      return { output: OPERATIONS[mode](input) }
    } catch {
      throw new ToolError('Séquence invalide : un « % » n\'est pas suivi de deux chiffres hexadécimaux formant de l\'UTF-8.')
    }
  },
}
