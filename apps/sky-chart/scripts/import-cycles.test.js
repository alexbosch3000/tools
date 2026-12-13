// Tests of the import cycle check: graph building from import statements and cycle detection.
import { describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import { findCycles, importGraph, sourceFiles } from './import-cycles.js'

const graphOf = (edges) => new Map(Object.entries(edges))

describe('findCycles', () => {
  it('finds nothing in a tree or a diamond', () => {
    expect(findCycles(graphOf({ a: ['b', 'c'], b: ['d'], c: ['d'], d: [] }))).toEqual([])
  })

  it('finds a direct and an indirect cycle', () => {
    expect(findCycles(graphOf({ a: ['b'], b: ['a'] }))).toEqual([['a', 'b', 'a']])
    expect(findCycles(graphOf({ a: ['b'], b: ['c'], c: ['a'], d: ['a'] }))).toEqual([['a', 'b', 'c', 'a']])
  })

  it('finds a file importing itself', () => {
    expect(findCycles(graphOf({ a: ['a'] }))).toEqual([['a', 'a']])
  })
})

describe('importGraph', () => {
  const files = ['src/a.ts', 'src/b.tsx', 'src/sub/c.ts']
  const sources = {
    'src/a.ts': "import { b } from './b'\nimport type { C } from './sub/c'\nimport React from 'react'\nimport data from './data.json'",
    'src/b.tsx': "export { c } from './sub/c'",
    'src/sub/c.ts': "import { a } from '../a'\nconst text = \"import x from './b'\"",
  }
  const graph = importGraph(files, (f) => sources[f])

  it('resolves relative imports, type-only and re-exports included, and ignores packages and data', () => {
    expect(graph.get(resolve('src/a.ts'))).toEqual([resolve('src/b.tsx'), resolve('src/sub/c.ts')])
    expect(graph.get(resolve('src/b.tsx'))).toEqual([resolve('src/sub/c.ts')])
  })

  it('reads only statements at the start of a line', () => {
    expect(graph.get(resolve('src/sub/c.ts'))).toEqual([resolve('src/a.ts')])
  })

  it('reports the resulting cycle', () => {
    expect(findCycles(graph).length).toBeGreaterThan(0)
  })
})

describe('the application sources', () => {
  it('have no import cycle', () => {
    const files = sourceFiles('src')
    expect(files.length).toBeGreaterThan(40)
    expect(files.some((f) => f.endsWith('.test.ts'))).toBe(false)
    expect(findCycles(importGraph(files))).toEqual([])
  })
})
