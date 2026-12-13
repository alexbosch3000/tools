// Fails when two source files import each other, directly or through others: `node scripts/import-cycles.js src`.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const EXTENSIONS = ['.ts', '.tsx', '.js']
const IMPORT = /^\s*(?:import|export)\s[^'"]*?from\s+['"](\.{1,2}\/[^'"]+)['"]/gm

/** Source files under a directory, tests excluded: a test may import anything. */
export function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return EXTENSIONS.some((e) => name.endsWith(e)) && !/\.test\.\w+$/.test(name) && !name.endsWith('.d.ts') ? [path] : []
  })
}

/** Relative imports of each file (type-only imports included), resolved to files of the list. */
export function importGraph(files, read = (f) => readFileSync(f, 'utf8')) {
  const known = new Set(files.map((f) => resolve(f)))
  const graph = new Map()
  for (const file of files) {
    const targets = []
    for (const [, specifier] of read(file).matchAll(IMPORT)) {
      const base = resolve(dirname(file), specifier)
      const target = [base, ...EXTENSIONS.map((e) => base + e)].find((candidate) => known.has(candidate))
      if (target) targets.push(target)
    }
    graph.set(resolve(file), targets)
  }
  return graph
}

/** Every cycle of the graph, each as the list of its files, first one repeated at the end. */
export function findCycles(graph) {
  const state = new Map()
  const cycles = []
  const visit = (node, stack) => {
    state.set(node, 'open')
    stack.push(node)
    for (const next of graph.get(node) ?? []) {
      if (state.get(next) === 'open') cycles.push([...stack.slice(stack.indexOf(next)), next])
      else if (!state.has(next)) visit(next, stack)
    }
    stack.pop()
    state.set(node, 'done')
  }
  for (const node of graph.keys()) if (!state.has(node)) visit(node, [])
  return cycles
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? 'src'
  const files = sourceFiles(dir)
  const cycles = findCycles(importGraph(files))
  for (const cycle of cycles) console.error(`import cycle: ${cycle.map((f) => relative(process.cwd(), f)).join(' -> ')}`)
  if (cycles.length) process.exit(1)
  console.log(`no import cycle in ${files.length} files`)
}
