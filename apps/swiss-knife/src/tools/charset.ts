// Repairs a text that was decoded with the wrong charset, such as "Ã©" instead of "é".
import { CHARSETS, decodeText, encodeText } from '../lib/bytes.ts'
import { ToolError, type Tool } from '../tool.ts'

export const charset: Tool = {
  id: 'charset',
  category: 'Encodage',
  name: 'Charset',
  summary: 'Réparer un texte lu avec le mauvais charset («\u00a0Ã©\u00a0» au lieu de «\u00a0é\u00a0»).',
  keywords: 'mojibake accents encoding utf-8 latin1 iso-8859 windows-1252 utf-16 caractères',
  example: 'DÃ©ploiement terminÃ© Ã\u00a0 NoÃ«l',
  options: [
    { id: 'wrong', label: 'Lu à tort en', choices: CHARSETS, initial: 'windows-1252' },
    { id: 'actual', label: 'Charset réel', choices: CHARSETS, initial: 'utf-8' },
  ],
  run(input, { wrong, actual }) {
    const text = decodeText(encodeText(input, wrong), actual)
    if (text === undefined) {
      throw new ToolError(`Le texte lu en ${wrong} ne donne pas de ${actual} valide : essayer une autre paire de charsets.`)
    }
    return { output: text }
  },
}
