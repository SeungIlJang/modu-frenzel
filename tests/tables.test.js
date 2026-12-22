// Table rules: generated tables follow docs/TABLE_RULES.md and never go past the user's max hold.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import rules from '../src/data/table-rules.json' with { type: 'json' }
import { buildTable, holdCeiling, applyEdits, editLimits, roundsAboveCeiling, canBuildTable, parseKnownRecord, measuredOn } from '../src/domain/tables.js'

const MAXES = [30, 31, 45, 59, 60, 61, 90, 126, 150, 210, 300, 900]

test('CO2 table: 8 rounds, hold = 50% of max rounded down to 5s, rest 2:00 down by 15s to a 1:00 floor', () => {
  const t = buildTable('co2', 126, rules)
  assert.equal(t.rounds.length, 8)
  assert.deepEqual(t.rounds.map(r => r.holdSeconds), Array(8).fill(60))
  assert.deepEqual(t.rounds.map(r => r.restSeconds), [120, 105, 90, 75, 60, 60, 60, 60])
})

test('O2 table: 8 rounds, rest 2:00, hold rises from 40% to 80% of max rounded down to 5s', () => {
  const t = buildTable('o2', 150, rules)
  assert.deepEqual(t.rounds.map(r => r.restSeconds), Array(8).fill(120))
  assert.equal(t.rounds[0].holdSeconds, 60) // 40% of 150
  assert.equal(t.rounds.at(-1).holdSeconds, 120) // 80% of 150
  for (let i = 1; i < 8; i++) assert.ok(t.rounds[i].holdSeconds >= t.rounds[i - 1].holdSeconds, 'holds never go down')
})

test('every generated hold is a multiple of 5s, at least 15s, and never above 80% of the max', () => {
  for (const kind of ['co2', 'o2']) {
    for (const max of MAXES) {
      const t = buildTable(kind, max, rules)
      for (const r of t.rounds) {
        assert.equal(r.holdSeconds % 5, 0, `${kind} ${max}: ${r.holdSeconds}`)
        assert.ok(r.holdSeconds >= rules.limits.minHoldSeconds)
        assert.ok(r.holdSeconds <= max * rules.limits.holdMaxRatio, `${kind} ${max}: ${r.holdSeconds} > 80%`)
        assert.ok(r.holdSeconds < max)
        assert.ok(r.restSeconds >= rules.limits.minRestSeconds)
      }
    }
  }
})

test('no table without a usable max', () => {
  assert.equal(buildTable('co2', null, rules), null)
  assert.equal(buildTable('o2', 29, rules), null)
  assert.equal(canBuildTable(30, rules), true)
  assert.equal(buildTable('max', 120, rules), null)
})

test('edits are clamped: hold never above the max or below 15s, rest never below 1:00', () => {
  const max = 100
  const t = buildTable('co2', max, rules)
  const edited = applyEdits(t, { 0: { holdSeconds: 500, restSeconds: 10 }, 1: { holdSeconds: 3 }, 2: { holdSeconds: 'abc' } }, max, rules)
  assert.equal(edited.rounds[0].holdSeconds, 100)
  assert.equal(edited.rounds[0].restSeconds, 60)
  assert.equal(edited.rounds[1].holdSeconds, 15)
  assert.equal(edited.rounds[2].holdSeconds, 15)
  assert.equal(edited.edited, true)
  assert.equal(applyEdits(t, {}, max, rules).edited, false)
  for (const r of edited.rounds) assert.ok(r.holdSeconds <= max)
})

test('edited holds above 80% are flagged for a warning, holds up to the max are allowed', () => {
  const max = 100
  assert.equal(holdCeiling(max, rules), 80)
  assert.deepEqual(editLimits(max, rules).hold, { min: 15, max: 100, warnAbove: 80 })
  const edited = applyEdits(buildTable('co2', max, rules), { 3: { holdSeconds: 90 } }, max, rules)
  assert.deepEqual(roundsAboveCeiling(edited, max, rules), [3])
})

test('known records are parsed and kept in range', () => {
  assert.equal(parseKnownRecord('95', rules), 95)
  assert.equal(parseKnownRecord('', rules), null)
  assert.equal(parseKnownRecord('-3', rules), null)
  assert.equal(parseKnownRecord('99999', rules), rules.max.maxRecordSeconds)
})

test('measuredOn only counts measured records on that local date', () => {
  const holds = [{ date: '2026-12-17', seconds: 90 }, { date: '2026-12-18', seconds: 95, measured: false }]
  assert.equal(measuredOn(holds, '2026-12-17'), true)
  assert.equal(measuredOn(holds, '2026-12-18'), false)
})

test('every breath practice is explained, and its numbers come from the rules', async () => {
  const { readFileSync } = await import('node:fs')
  const info = JSON.parse(readFileSync('src/data/breath-types.json', 'utf8'))
  assert.deepEqual(info.types.map(t => t.id), ['max', 'co2', 'o2', 'prep'])
  for (const t of info.types) for (const k of ['title', 'sub', 'what', 'why', 'flow', 'note']) assert.ok(t[k]?.length > 3, `${t.id} ${k}`)
  assert.ok(!/\d+\s*(초|분|%|회)/.test(JSON.stringify(info.types)), 'numbers are placeholders filled from table-rules.json')
  assert.ok(/한계까지 버티는 시험이 아니/.test(info.types[0].what))
})
