// Turns a text into a JSON string literal, and back.
import { ToolError, type Tool } from '../tool.ts'

export const stringify: Tool = {
  id: 'stringify',
  category: 'Données structurées',
  name: 'Stringify',
  summary: 'Échapper un texte en chaîne JSON, ou retrouver le texte d\'origine.',
  keywords: 'unstringify escape unescape échapper guillemets chaîne string literal json',
  example: '{\n  "message": "Bonjour"\n}',
  options: [
    {
      id: 'mode',
      label: 'Opération',
      choices: [
        { value: 'stringify', label: 'Texte vers chaîne JSON' },
        { value: 'unstringify', label: 'Chaîne JSON vers texte' },
      ],
    },
  ],
  run: (input, { mode }) => ({ output: mode === 'stringify' ? JSON.stringify(input) : unstringify(input) }),
}

/** The surrounding quotes are optional: the content of a string is often copied without them. */
function unstringify(input: string): string {
  const literal = input.trim()
  const quoted = literal.length > 1 && literal.startsWith('"') && literal.endsWith('"') ? literal : `"${literal}"`
  try {
    return JSON.parse(quoted) as string
  } catch (error) {
    throw new ToolError(`Chaîne JSON invalide : ${(error as Error).message}`)
  }
}
