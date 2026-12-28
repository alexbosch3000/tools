// Dates, time zones and units. The clock is frozen and every zone is explicit.
import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import { runTool, ToolError, type Row, type Tool } from '../src/tool.ts'
import { timestamp } from '../src/tools/timestamp.ts'
import { units } from '../src/tools/units.ts'

const NOW = Date.UTC(2026, 0, 15, 12)
const PARIS = { zone: 'Europe/Paris' }

const row = (tool: Tool, input: string, label: string, options = {}) =>
  (runTool(tool, input, options).output as Row[]).find((item) => item.label === label)?.value
const iso = (input: string, options = PARIS) => row(timestamp, input, 'ISO 8601 (UTC)', options)
const fails = (tool: Tool, input: string, message: RegExp, options = {}) =>
  assert.throws(() => runTool(tool, input, options), (error) => error instanceof ToolError && message.test(error.message))

beforeEach(() => {
  mock.timers.reset()
  mock.timers.enable({ apis: ['Date'], now: NOW })
})

test('Unix time: the unit follows the magnitude, or the option', () => {
  for (const input of ['1700000000', '1700000000000', '1700000000000000', '1700000000000000000']) {
    assert.equal(iso(input), '2023-11-14T22:13:20Z')
  }
  assert.equal(iso('1700000000.123'), '2023-11-14T22:13:20.123Z')
  assert.equal(iso('-1'), '1969-12-31T23:59:59Z')
  assert.equal(row(timestamp, '1000', 'ISO 8601 (UTC)', { ...PARIS, unit: 'ms' }), '1970-01-01T00:00:01Z')
  fails(timestamp, '1700000000000', /hors limites/, { ...PARIS, unit: 's' })
})

test('dates are read with their offset, or in the chosen zone', () => {
  assert.equal(iso('2026-07-14T10:00:00Z'), '2026-07-14T10:00:00Z')
  assert.equal(iso('2026-07-14T10:00:00.5+0530'), '2026-07-14T04:30:00.500Z')
  assert.equal(iso('2026-07-14 10:00'), '2026-07-14T08:00:00Z')
  assert.equal(iso('2026-01-14'), '2026-01-13T23:00:00Z')
  assert.equal(iso('Tue, 14 Nov 2023 22:13:20 GMT'), '2023-11-14T22:13:20Z')
})

test('results are given in the zone, and relative to now', () => {
  assert.equal(row(timestamp, '1784016000', 'ISO 8601 (Europe/Paris)', PARIS), '2026-07-14T10:00:00+02:00')
  assert.equal(row(timestamp, '1784016000', 'ISO 8601 (America/New_York)', { zone: 'America/New_York' }), '2026-07-14T04:00:00-04:00')
  assert.match(row(timestamp, '1784016000', 'En toutes lettres', PARIS)!, /mardi 14 juillet 2026.*10:00:00/)
  assert.equal(row(timestamp, 'maintenant', 'Unix (secondes)', PARIS), String(NOW / 1000))
  assert.equal(row(timestamp, '2026-01-15T10:00Z', 'Par rapport à maintenant', PARIS), 'il y a 2 heures')
})

test('changes of offset: a repeated hour is reported, a skipped one refused', () => {
  const repeated = runTool(timestamp, '2026-10-25 02:30', PARIS)
  assert.equal((repeated.output as Row[])[2].value, '2026-10-25T00:30:00Z')
  assert.match(repeated.notes!.join(), /deux fois/)
  fails(timestamp, '2026-03-29 02:30', /n'existe pas/, PARIS)
})

test('impossible and unknown dates are refused', () => {
  fails(timestamp, '2026-02-30', /n'existe pas/)
  fails(timestamp, '14/07/2026', /non reconnue/)
})

test('sizes: decimal, binary, bits and Kubernetes quantities', () => {
  assert.equal(row(units, '10 Gio', 'octets'), '10737418240')
  assert.equal(row(units, '10 GiB', 'Go'), '10.73741824')
  assert.equal(row(units, '512Mi', 'Mio'), '512')
  assert.equal(row(units, '1,5 To', 'Go'), '1500')
  assert.equal(row(units, '1 000 MB', 'Go'), '1')
  assert.equal(row(units, '8 Mb', 'Mo'), '1')
  assert.equal(row(units, '1536', 'Kio'), '1.5')
})

test('rates', () => {
  assert.equal(row(units, '100 Mbit/s', 'Mo/s'), '12.5')
  assert.equal(row(units, '1 Gbps', 'Mbit/s'), '1000')
  assert.equal(row(units, '10 MBps', 'Mbit/s'), '80')
})

test('durations, simple and compound', () => {
  assert.equal(row(units, '90 min', 'Lisible'), '1 h 30 min')
  assert.equal(row(units, '1h30', 'min'), '90')
  assert.equal(row(units, '1d12h', 'h'), '36')
  assert.equal(row(units, '2 j 3 h 4,5 s', 'Lisible'), '2 j 3 h 4.5 s')
  assert.equal(row(units, '250ms', 's'), '0.25')
})

test('unknown units are refused', () => {
  for (const input of ['10 mb', '10 Gio 5', 'abc', '1h30x']) fails(units, input, /non reconnue/)
})
