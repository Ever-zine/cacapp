import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { buildRecacapp, type Entry, type Extras } from '../lib/recacapp'

const extras: Extras = { notes: 0, mapped: 0, unlocks: [] }
const entry = (date: string, id = date, location = 'Maison'): Entry => ({
  id, date, location, time: '08:00', poop_type: 'type4', size: 'normal',
})

test('no logs for the selected year returns an empty result', () => {
  assert.equal(buildRecacapp([entry('2025-01-01')], 2026, extras, '2026-03-05'), null)
})

test('streak handles leap days and does not double-count the same day', () => {
  const stat = buildRecacapp([
    entry('2024-03-02'), entry('2024-03-01'), entry('2024-02-29'),
    entry('2024-02-28'), entry('2024-02-28', 'second'),
    entry('2023-12-31'), entry('2025-01-01'),
  ], 2024, extras, '2026-12-03')!
  assert.equal(stat.total, 5)
  assert.equal(stat.days, 4)
  assert.equal(stat.record, 4)
  assert.equal(stat.recordStart, '2024-02-28')
  assert.equal(stat.best.count, 2)
  assert.equal(stat.type4, 100)
})

test('an unfinished year compares only the corresponding year-to-date', () => {
  const stat = buildRecacapp([
    entry('2025-02-01'), entry('2025-03-05'), entry('2025-03-06'),
    entry('2026-02-01'), entry('2026-03-02'), entry('2026-03-05'),
  ], 2026, extras, '2026-03-05')!
  assert.equal(stat.months.length, 3)
  assert.equal(stat.previous, 2)
  assert.equal(stat.delta, 1)
})

test('small histories get an honest persona and blank places do not rank', () => {
  const stat = buildRecacapp([entry('2026-01-01', 'one', '   ')], 2026, extras, '2026-12-03')!
  assert.equal(stat.character, 'La Relève du trône')
  assert.equal(stat.places.length, 0)
  assert.equal(stat.delta, null)
})
