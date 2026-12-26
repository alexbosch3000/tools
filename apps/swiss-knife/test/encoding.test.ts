// Text, bytes and their notations: Base64, URL, HTML, stringify, bytes and charsets.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runTool, ToolError, type Row, type Tool } from '../src/tool.ts'
import { base64 } from '../src/tools/base64.ts'
import { bytes } from '../src/tools/bytes.ts'
import { charset } from '../src/tools/charset.ts'
import { html } from '../src/tools/html.ts'
import { stringify } from '../src/tools/stringify.ts'
import { url } from '../src/tools/url.ts'

const output = (tool: Tool, input: string, options = {}) => runTool(tool, input, options).output
const row = (input: string, options: Record<string, string>, label: string) =>
  (output(bytes, input, options) as Row[]).find((item) => item.label === label)?.value
const fails = (tool: Tool, input: string, options: Record<string, string>, message: RegExp) =>
  assert.throws(() => runTool(tool, input, options), (error) => error instanceof ToolError && message.test(error.message))

test('Base64 encodes UTF-8, the URL alphabet and the UTF-16 of PowerShell', () => {
  assert.equal(output(base64, 'été'), 'w6l0w6k=')
  assert.equal(output(base64, '?>~'), 'Pz5+')
  assert.equal(output(base64, '?>~é', { alphabet: 'url' }), 'Pz5-w6k')
  assert.equal(output(base64, 'dir', { charset: 'utf-16le' }), 'ZABpAHIA')
})

test('Base64 decodes both alphabets, line breaks and missing padding', () => {
  const mode = 'decode'
  assert.equal(output(base64, 'w6l0\nw6k', { mode }), 'été')
  assert.equal(output(base64, 'Pz5-w6k', { mode }), '?>~é')
  assert.equal(output(base64, 'ZABpAHIA', { mode, charset: 'utf-16le' }), 'dir')
  assert.equal(output(base64, 'YQ0KYg==', { mode }), 'a\r\nb')
  fails(base64, 'a*b', { mode }, /« \* »/)
  fails(base64, 'abcde', { mode }, /incomplet/)
})

test('Base64 shows binary content in hexadecimal', () => {
  const result = runTool(base64, '/9j/4A==', { mode: 'decode' })
  assert.equal(result.output, 'ff d8 ff e0')
  assert.equal(result.notes?.length, 1)
})

test('URL encodes a parameter or a whole address, and decodes', () => {
  assert.equal(output(url, 'a b&é'), 'a%20b%26%C3%A9')
  assert.equal(output(url, 'https://x.io/a b?c=é&d', { mode: 'url' }), 'https://x.io/a%20b?c=%C3%A9&d')
  assert.equal(output(url, 'a+b%20c', { mode: 'decode' }), 'a+b c')
  assert.equal(output(url, 'a+b%2B', { mode: 'form' }), 'a b+')
  fails(url, '100%', { mode: 'decode' }, /%/)
})

test('HTML escapes and decodes, and names the entities it does not know', () => {
  assert.equal(output(html, '<a b="1">\'&é'), '&lt;a b=&quot;1&quot;&gt;&#39;&amp;é')
  assert.equal(output(html, 'é😀<', { mode: 'ascii' }), '&#233;&#128512;&lt;')
  const result = runTool(html, '&lt;&eacute;&#x20AC;&yuml;&nbsp;&foo;&#99999999;', { mode: 'decode' })
  assert.equal(result.output, '<é€ÿ\u00a0&foo;&#99999999;')
  assert.match(result.notes!.join(), /&foo;, &#99999999;/)
})

test('stringify escapes a text and gives it back, with or without quotes', () => {
  assert.equal(output(stringify, 'a "b"\n\\'), '"a \\"b\\"\\n\\\\"')
  assert.equal(output(stringify, '"a \\"b\\"\\n"', { mode: 'unstringify' }), 'a "b"\n')
  assert.equal(output(stringify, '{\\"a\\":1}', { mode: 'unstringify' }), '{"a":1}')
  fails(stringify, 'a\\', { mode: 'unstringify' }, /invalide/)
})

test('bytes shows every notation of a text', () => {
  assert.equal(row('é€', {}, 'Hexadécimal'), 'c3 a9 e2 82 ac')
  assert.equal(row('A', {}, 'Binaire'), '01000001')
  assert.equal(row('A\ufeff', {}, 'Points de code'), 'U+0041 U+FEFF')
  assert.equal(row('😀', {}, 'Nombre de caractères'), '1')
  assert.equal(row('é', { charset: 'windows-1252' }, 'Décimal'), '233')
})

test('bytes reads every notation', () => {
  for (const input of ['48 69', '4869', '48:69', '0x48, 0x69', '\\x48\\x69']) assert.equal(row(input, { from: 'hex' }, 'Texte'), 'Hi')
  assert.equal(row('01001000 01101001', { from: 'binary' }, 'Texte'), 'Hi')
  assert.equal(row('[72, 105]', { from: 'decimal' }, 'Texte'), 'Hi')
  assert.equal(row('SGk=', { from: 'base64' }, 'Texte'), 'Hi')
  assert.equal(row('ff', { from: 'hex' }, 'Texte'), undefined)
  fails(bytes, '4g', { from: 'hex' }, /invalide/)
  fails(bytes, '486', { from: 'hex' }, /incomplet/)
  fails(bytes, '0102', { from: 'binary' }, /invalide/)
  fails(bytes, '256', { from: 'decimal' }, /256/)
})

test('charset repairs a text read with the wrong charset', () => {
  assert.equal(output(charset, 'DÃ©jÃ\u00a0 5â‚¬'), 'Déjà 5€')
  assert.equal(output(charset, '¤', { wrong: 'windows-1252', actual: 'iso-8859-15' }), '€')
  fails(charset, 'é', {}, /valide/)
  fails(charset, '漢', {}, /« 漢 »/)
})
