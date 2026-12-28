// Contract of a tool: a pure function and the description the single screen needs to render it.

export interface Choice {
  value: string
  label: string
}

/** Rendered as a drop-down list; the first choice is the default unless `initial` names another one. */
export interface ToolOption {
  id: string
  label: string
  choices: Choice[]
  initial?: string
}

export interface Row {
  label: string
  value: string
}

export interface Result {
  /** One text, or several labelled values that are copied separately. */
  output: string | Row[]
  /** What the user must know about the result: a loss, an assumption, an ambiguity. */
  notes?: string[]
}

export type OptionValues = Record<string, string>

export interface Tool {
  /** Used in the address (#/<id>): changing it breaks bookmarks. */
  id: string
  category: string
  name: string
  summary: string
  /** Extra words the search matches. */
  keywords: string
  example: string
  options: ToolOption[]
  run(input: string, options: OptionValues): Result
}

/** The input is at fault, not the code: the message is shown to the user as it is. */
export class ToolError extends Error {}

export function defaultOptions(tool: Tool): OptionValues {
  return Object.fromEntries(tool.options.map((option) => [option.id, option.initial ?? option.choices[0].value]))
}

/** Single entry point for the screen and the tests: applies the defaults and ignores an empty input. */
export function runTool(tool: Tool, input: string, options: OptionValues = {}): Result {
  if (input === '') return { output: '' }
  return tool.run(input, { ...defaultOptions(tool), ...options })
}
