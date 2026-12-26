// Converts, formats and minifies JSON, YAML and TOML without changing a value silently.
import { parse as parseToml, stringify as stringifyToml, TomlError } from 'smol-toml'
import { isScalar, parseAllDocuments, stringify as stringifyYaml, visit, type Document } from 'yaml'
import { ToolError, type OptionValues, type Result, type Tool } from '../tool.ts'

type Format = 'json' | 'yaml' | 'toml'

/** Integers are BigInt and other numbers are Number, so that 64-bit identifiers keep all their digits. */
interface Parsed {
  value: unknown
  notes: string[]
}

const READERS: Record<Format, (text: string) => Parsed> = { json: readJson, yaml: readYaml, toml: readToml }
const WRITERS: Record<Format, (value: unknown, indent: string) => string> = {
  json: writeJson,
  yaml: writeYaml,
  toml: writeToml,
}

export const data: Tool = {
  id: 'data',
  category: 'Données structurées',
  name: 'JSON, YAML, TOML',
  summary: 'Convertir, formater, indenter ou minifier.',
  keywords: 'jsonify yamlify tomlify beautify prettify format convert minify indent sort trier clés',
  example: '# Déploiement\nservice: api\nreplicas: 3\nports: [8080, 9090]\nenv:\n  LOG_LEVEL: info\n',
  options: [
    {
      id: 'from',
      label: 'Format d\'entrée',
      choices: [
        { value: 'auto', label: 'Détection automatique' },
        { value: 'json', label: 'JSON' },
        { value: 'yaml', label: 'YAML' },
        { value: 'toml', label: 'TOML' },
      ],
    },
    {
      id: 'to',
      label: 'Format de sortie',
      choices: [
        { value: 'json', label: 'JSON' },
        { value: 'yaml', label: 'YAML' },
        { value: 'toml', label: 'TOML' },
      ],
    },
    {
      id: 'indent',
      label: 'Indentation',
      choices: [
        { value: '2', label: '2 espaces' },
        { value: '4', label: '4 espaces' },
        { value: 'tab', label: 'Tabulation (JSON seul)' },
        { value: 'none', label: 'Minifié (JSON seul)' },
      ],
    },
    {
      id: 'sort',
      label: 'Ordre des clés',
      choices: [
        { value: 'no', label: 'D\'origine' },
        { value: 'yes', label: 'Alphabétique' },
      ],
    },
  ],
  run,
}

function run(input: string, options: OptionValues): Result {
  const text = input.replace(/^\uFEFF/, '')
  if (text.trim() === '') return { output: '' }

  const detected = options.from === 'auto' ? detect(text) : undefined
  const from = detected?.format ?? (options.from as Format)
  const to = options.to as Format
  const sort = options.sort === 'yes'
  const notes = detected ? [detected.note] : []
  if (from === 'yaml' && to === 'yaml') return { output: formatYaml(text, options.indent, sort), notes }

  const parsed = READERS[from](text)
  notes.push(...parsed.notes)
  if (from !== 'json' && /(^|\s)#/.test(text)) notes.push('Les commentaires ne sont pas conservés.')
  return { output: WRITERS[to](sort ? sortKeys(parsed.value) : parsed.value, options.indent), notes }
}

function detect(text: string): { format: Format; note: string } {
  const jsonError = failure(() => readJson(text))
  if (!jsonError) return { format: 'json', note: 'Format détecté : JSON.' }
  if (!failure(() => readToml(text))) return { format: 'toml', note: 'Format détecté : TOML.' }

  // YAML accepts almost any text, so it comes last. Broken JSON in particular is often valid YAML with another
  // meaning: a text that opens like JSON always gets its JSON error reported.
  const document = parseAllDocuments(text)[0]
  if (/^\s*[{[]/.test(text)) {
    if (document?.errors.length) throw jsonError
    return { format: 'yaml', note: `${jsonError.message}. L'entrée est donc lue en YAML.` }
  }
  return {
    format: 'yaml',
    note: isScalar(document?.contents)
      ? 'Format non reconnu : l\'entrée est lue comme une simple valeur YAML.'
      : 'Format détecté : YAML.',
  }
}

function failure(read: () => unknown): Error | undefined {
  try {
    read()
    return undefined
  } catch (error) {
    return error as Error
  }
}

function readJson(text: string): Parsed {
  // The third argument gives the digits as written, before their conversion to a floating-point number.
  const exactIntegers = (_key: string, value: unknown, context?: { source?: string }) =>
    typeof value === 'number' && /^-?\d+$/.test(context?.source ?? '') ? BigInt(context!.source!) : value
  return { value: attempt('JSON', () => JSON.parse(text, exactIntegers)), notes: [] }
}

function readToml(text: string): Parsed {
  return { value: attempt('TOML', () => parseToml(text, { integersAsBigInt: true })), notes: [] }
}

function readYaml(text: string): Parsed {
  const documents = parseYamlDocuments(text, { intAsBigInt: true, merge: true })
  const notes: string[] = []

  const ambiguous = new Set(documents.flatMap(ambiguousScalars))
  if (ambiguous.size > 0) {
    notes.push(
      `Valeurs lues selon YAML 1.2 : ${[...ambiguous].join(', ')}. ` +
        'Un outil resté en YAML 1.1 (Ansible, PyYAML) peut y voir un nombre octal, un booléen ou une durée.',
    )
  }
  const tags = new Set(documents.flatMap(({ warnings }) => warnings.map(({ message }) => message.match(/![^\s]*/)?.[0] ?? message)))
  if (tags.size > 0) notes.push(`Étiquettes YAML ignorées : ${[...tags].join(', ')}.`)

  const values = attempt('YAML', () => documents.map((document) => document.toJS() as unknown))
  if (values.length <= 1) return { value: values[0] ?? null, notes }
  // Generated manifests often hold empty documents between two separators.
  const filled = values.filter((value) => value !== null)
  if (filled.length === 1) return { value: filled[0], notes }
  notes.push(`${filled.length} documents YAML réunis dans un tableau.`)
  return { value: filled, notes }
}

function parseYamlDocuments(text: string, options: Parameters<typeof parseAllDocuments>[1]): Document[] {
  const documents: Document[] = [...parseAllDocuments(text, options)]
  const error = documents.flatMap(({ errors }) => errors)[0]
  if (error) throw invalid('YAML', error)
  return documents
}

/** Unquoted values that YAML 1.1 reads as an octal number (0644), a boolean (yes) or a base 60 number (22:22). */
function ambiguousScalars(document: Document): string[] {
  const found: string[] = []
  visit(document, {
    Scalar(key, { type, source }) {
      if (key === 'key' || type !== 'PLAIN' || source === undefined) return
      if (/^([-+]?0[0-7]+|[-+]?[1-9]\d*(:[0-5]?\d)+|y|n|yes|no|on|off)$/i.test(source)) found.push(source)
    },
  })
  return found
}

/** Works on the document itself: comments, anchors and values such as 0644 or 1.10 stay as written. */
function formatYaml(text: string, indent: string, sort: boolean): string {
  const documents = parseYamlDocuments(text, { schema: 'failsafe', customTags: ['null'] })
  if (sort) {
    for (const document of documents) {
      visit(document, { Map: (_key, map) => void map.items.sort((a, b) => compare(String(a.key), String(b.key))) })
    }
  }
  try {
    return documents.map((document) => document.toString({ indent: spaces(indent), lineWidth: 0 })).join('')
  } catch (error) {
    // Sorting can move an alias before the anchor it refers to.
    if (sort) throw new ToolError('Tri impossible : une ancre YAML se retrouverait après son alias.')
    throw error
  }
}

function writeJson(value: unknown, indent: string): string {
  const space = indent === 'none' ? undefined : indent === 'tab' ? '\t' : spaces(indent)
  const replacer = (_key: string, item: unknown) => {
    if (typeof item === 'bigint') return rawJson(item)
    if (typeof item === 'number' && !Number.isFinite(item)) throw new ToolError(`JSON ne sait pas représenter ${item}.`)
    return item
  }
  return JSON.stringify(value, replacer, space)
}

/** JSON.rawJSON, absent from the ES2023 library types, writes a BigInt as a plain JSON number. */
function rawJson(integer: bigint): unknown {
  return (JSON as unknown as { rawJSON(text: string): unknown }).rawJSON(String(integer))
}

function writeYaml(value: unknown, indent: string): string {
  // compat quotes the strings that YAML 1.1 parsers would read as something else ("yes", "0644").
  return stringifyYaml(value, { indent: spaces(indent), lineWidth: 0, compat: 'yaml-1.1' })
}

function writeToml(value: unknown): string {
  if (!isTable(value)) throw new ToolError('TOML exige un objet à la racine, pas une liste ni une valeur seule.')
  const missing = findNull(value)
  if (missing !== undefined) throw new ToolError(`TOML n'a pas de valeur nulle : « ${missing} » doit être supprimé ou rempli.`)
  return stringifyToml(value, { numbersAsFloat: true })
}

/** Path of the first null, which the TOML library would drop without a word. */
function findNull(value: unknown, path = ''): string | undefined {
  if (value === null) return path
  if (!Array.isArray(value) && !isTable(value)) return undefined
  for (const [key, item] of Object.entries(value)) {
    const found = findNull(item, path ? `${path}.${key}` : key)
    if (found !== undefined) return found
  }
  return undefined
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (!isTable(value)) return value
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortKeys(value[key])]))
}

function isTable(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date)
}

/** YAML forbids tabs and has no minified form: both fall back to two spaces. */
function spaces(indent: string): number {
  return Number(indent) || 2
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function attempt<T>(label: string, parse: () => T): T {
  try {
    return parse()
  } catch (error) {
    throw invalid(label, error)
  }
}

/** The libraries append an excerpt of the text to their message: only its first line is kept. */
function invalid(label: string, error: unknown): ToolError {
  const message = (error instanceof Error ? error.message : String(error)).split('\n')[0].replace(/:$/, '')
  const position = error instanceof TomlError ? ` (line ${error.line}, column ${error.column})` : ''
  return new ToolError(`${label} invalide : ${message}${position}`)
}
