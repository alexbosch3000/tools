// Every tool of the application, in display order. Adding a tool means adding it here.
import type { Tool } from './tool.ts'
import { base64 } from './tools/base64.ts'
import { bytes } from './tools/bytes.ts'
import { charset } from './tools/charset.ts'
import { data } from './tools/data.ts'
import { html } from './tools/html.ts'
import { stringify } from './tools/stringify.ts'
import { timestamp } from './tools/timestamp.ts'
import { units } from './tools/units.ts'
import { url } from './tools/url.ts'

export const TOOLS: Tool[] = [data, stringify, base64, url, html, bytes, charset, timestamp, units]

export function findTool(id: string): Tool | undefined {
  return TOOLS.find((tool) => tool.id === id)
}

/** Tools whose description contains every word of the query, ignoring case and accents. */
export function searchTools(query: string): Tool[] {
  const words = normalize(query).split(/\s+/)
  return TOOLS.filter((tool) => {
    const text = normalize(`${tool.name} ${tool.category} ${tool.summary} ${tool.keywords}`)
    return words.every((word) => text.includes(word))
  })
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}
