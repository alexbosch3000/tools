// Tables of the Markdown export: cells safe to paste, and columns that carry the level of their data.
import type { DataLevel } from '../content/levels'

export type Cell = string | number | null | undefined

/**
 * Text safe inside a table cell: backslashes are escaped first so that an escape is never itself
 * escaped away (`\|` must not become `\\|`, which would end the cell), then pipes; line breaks become spaces.
 */
export const escapeCell = (text: string) => text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r\n|\r|\n/g, ' ')

export const fixed = (value: number | null, digits: number) => (value === null ? null : value.toFixed(digits))

const cell = (value: Cell) => (value === null || value === undefined || value === '' ? '-' : escapeCell(String(value)))

export function table(headers: string[], rows: Cell[][]): string {
  const line = (cells: Cell[]) => `| ${cells.map(cell).join(' | ')} |`
  return [line(headers), line(headers.map(() => '---')), ...rows.map(line)].join('\n')
}

/** Title, level and value of a column; no level for the column that names the row. */
export type Column<T> = readonly [title: string, level: DataLevel | null, value: (row: T) => Cell]

/** Table of the columns up to a level, each one with its level in its header: "Maison [2]". */
export function levelTable<T>(columns: readonly Column<T>[], rows: readonly T[], max: DataLevel): string {
  const kept = columns.filter(([, level]) => level === null || level <= max)
  return table(kept.map(([title, level]) => (level === null ? title : `${title} [${level}]`)), rows.map((row) => kept.map(([, , value]) => value(row))))
}
