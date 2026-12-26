// JSON, YAML and TOML conversions, with the cases where a careless conversion changes a value.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { runTool, ToolError } from '../src/tool.ts'
import { data } from '../src/tools/data.ts'

const convert = (input: string, to: string, options = {}) => runTool(data, input, { to, ...options })
const output = (input: string, to: string, options = {}) => convert(input, to, options).output
const notes = (input: string, to: string, options = {}) => (convert(input, to, options).notes ?? []).join('\n')
const fails = (input: string, to: string, message: RegExp, options = {}) =>
  assert.throws(() => convert(input, to, options), (error) => error instanceof ToolError && message.test(error.message))

describe('conversion', () => {
  test('goes from each format to the others', () => {
    assert.equal(output('a: 1\nb: [x, y]\n', 'json', { indent: 'none' }), '{"a":1,"b":["x","y"]}')
    assert.equal(output('{"a": 1, "b": ["x"]}', 'yaml'), 'a: 1\nb:\n  - x\n')
    assert.equal(output('{"a": 1, "t": {"b": 1.5}}', 'toml'), 'a = 1\n\n[t]\nb = 1.5\n')
    assert.equal(output('a = 1\n[t]\nb = 2024-01-02\n', 'json', { indent: 'none' }), '{"a":1,"t":{"b":"2024-01-02"}}')
  })

  test('detects the format and says which one', () => {
    assert.match(notes('{"a": 1}', 'yaml'), /JSON/)
    assert.match(notes('[server]\nport = 1', 'json'), /TOML/)
    assert.match(notes('a: 1', 'json'), /YAML/)
    assert.match(notes('just words', 'json'), /non reconnu/)
  })

  test('ignores a byte order mark and a blank input', () => {
    assert.equal(output('\uFEFF{"a":1}', 'json', { indent: 'none' }), '{"a":1}')
    assert.equal(output(' \n', 'json'), '')
  })
})

describe('values', () => {
  test('keep every digit of 64-bit integers', () => {
    assert.equal(output('{"id":9007199254740993}', 'json', { indent: 'none' }), '{"id":9007199254740993}')
    assert.equal(output('{"id":9007199254740993}', 'yaml'), 'id: 9007199254740993\n')
    assert.equal(output('id: 9007199254740993', 'toml'), 'id = 9007199254740993\n')
    assert.equal(output('id = 9007199254740993', 'json', { indent: 'none' }), '{"id":9007199254740993}')
  })

  test('keep the difference between TOML integers and floats', () => {
    assert.equal(output('a = 1.0\nb = 1\n', 'toml'), 'a = 1.0\nb = 1\n')
  })

  test('read differently by YAML 1.1 are reported when read and quoted when written', () => {
    assert.match(notes('mode: 0644\ndebug: yes\nport: 22:22\n', 'json'), /0644, yes, 22:22/)
    assert.doesNotMatch(notes('on: push\nmode: "0644"\ntime: 0\n', 'json'), /YAML 1\.2/)
    assert.equal(output('{"a":"yes","b":"0644"}', 'yaml'), 'a: "yes"\nb: "0644"\n')
  })

  test('that the target cannot hold are refused instead of dropped', () => {
    fails('{"a":{"b":[1,null]}}', 'toml', /« a\.b\.1 »/)
    fails('[1, 2]', 'toml', /objet à la racine/)
    fails('a = inf', 'json', /Infinity/)
  })
})

describe('YAML', () => {
  test('merge keys and anchors are resolved', () => {
    assert.equal(
      output('base: &b {a: 1}\napp:\n  <<: *b\n  c: 2\n', 'json', { indent: 'none' }),
      '{"base":{"a":1},"app":{"a":1,"c":2}}',
    )
  })

  test('several documents become a list, without the empty ones', () => {
    assert.equal(output('a: 1\n---\nb: 2\n---\n', 'json', { indent: 'none' }), '[{"a":1},{"b":2}]')
    assert.equal(output('---\na: 1\n---\n', 'json', { indent: 'none' }), '{"a":1}')
  })

  test('formatting keeps comments, anchors, tags, documents and values as written', () => {
    const text = '# top\na:   0644 # mode\nb: 1.10\nc: yes\nd:\ne: !Ref x\nf: &x 12345678901234567890\n---\ng: ~\n'
    assert.equal(output(text, 'yaml', { from: 'yaml' }), text.replace('a:   ', 'a: '))
  })

  test('lost comments and tags are reported', () => {
    assert.match(notes('a: !Ref x # why\n', 'json'), /!Ref[\s\S]*commentaires/)
  })
})

describe('layout', () => {
  test('indentation applies to JSON and YAML', () => {
    assert.equal(output('{"a":{"b":1}}', 'json', { indent: '4' }), '{\n    "a": {\n        "b": 1\n    }\n}')
    assert.equal(output('{"a":1}', 'json', { indent: 'tab' }), '{\n\t"a": 1\n}')
    assert.equal(output('{"a":{"b":1}}', 'yaml', { indent: '4' }), 'a:\n    b: 1\n')
    assert.equal(output('a:\n    b: 1\n', 'yaml', { indent: 'none' }), 'a:\n  b: 1\n')
  })

  test('keys are sorted at every level', () => {
    const sort = 'yes'
    assert.equal(output('{"b":[{"d":1,"c":2}],"a":1}', 'json', { indent: 'none', sort }), '{"a":1,"b":[{"c":2,"d":1}]}')
    assert.equal(output('b: 1 # one\na:\n  d: 0644\n  c: x\n', 'yaml', { sort }), 'a:\n  c: x\n  d: 0644\nb: 1 # one\n')
    fails('b: &x 1\na: *x\n', 'yaml', /ancre/, { sort })
  })
})

test('invalid input is reported in the format it looks like', () => {
  fails('{"a": 1 "b": 2}', 'yaml', /^JSON invalide/)
  fails('a: 1\na: 2\n', 'json', /^YAML invalide.*line 2/)
  fails('a = ', 'json', /^TOML invalide.*line 1/, { from: 'toml' })
})

test('broken JSON that happens to be valid YAML is not accepted without a word', () => {
  assert.match(notes('{"a": 1 "b"}', 'json'), /JSON invalide.*lue en YAML/)
  assert.equal(output('{a: 1}', 'json', { indent: 'none' }), '{"a":1}')
})
