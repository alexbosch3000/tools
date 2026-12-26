// Rules every tool follows, and the search.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { searchTools, TOOLS } from '../src/registry.ts'
import { runTool } from '../src/tool.ts'

const ids = (query: string) => searchTools(query).map(({ id }) => id)

test('ids are unique and safe in an address', () => {
  assert.equal(new Set(TOOLS.map(({ id }) => id)).size, TOOLS.length)
  for (const { id } of TOOLS) assert.match(id, /^[a-z0-9-]+$/)
})

for (const tool of TOOLS) {
  test(`${tool.id}: initial choices exist, the example works and an empty input gives nothing`, () => {
    for (const { choices, initial } of tool.options) {
      if (initial) assert.ok(choices.some(({ value }) => value === initial))
    }
    assert.ok(runTool(tool, tool.example).output.length > 0)
    assert.deepEqual(runTool(tool, ''), { output: '' })
  })
}

test('search ignores case and accents and matches every word', () => {
  assert.deepEqual(ids('YAMLIFY'), ['data'])
  assert.deepEqual(ids('entites html'), ['html'])
  assert.deepEqual(ids('fuseau unix'), ['timestamp'])
  assert.deepEqual(ids('nothing like this'), [])
  assert.equal(ids('').length, TOOLS.length)
})
