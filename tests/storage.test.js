// Saved data: schema version, migration, defaults for missing keys, newer-version protection.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MIGRATIONS, SCHEMA_VERSION, emptyData, readSaved, serialize } from '../src/domain/storage.js'

test('every version below the current one has a migration', () => {
  assert.equal(MIGRATIONS.length, SCHEMA_VERSION)
})

test('nothing saved or unreadable data starts fresh', () => {
  for (const raw of [null, undefined, '', 'not json', '42']) {
    const r = readSaved(raw)
    assert.equal(r.fresh, true, String(raw))
    assert.deepEqual(r.data, emptyData())
  }
})

test('saved data round-trips through serialize', () => {
  const d = emptyData()
  d.onboarded = true
  d.frenzel.repeatLog.push({ date: '2026-12-01', count: 20, posture: 'sit', tempo: 'normal', mode: 'auto' })
  const r = readSaved(serialize(d))
  assert.equal(r.version, SCHEMA_VERSION)
  assert.equal(r.upgraded, false)
  assert.deepEqual(r.data, d)
})

test('unversioned (v0) data is migrated and keeps its values', () => {
  const r = readSaved(JSON.stringify({ onboarded: true, breath: { maxRecords: [{ date: '2026-11-30', seconds: 120, measured: true }] } }))
  assert.equal(r.version, 0)
  assert.equal(r.upgraded, true)
  assert.equal(r.data.onboarded, true)
  assert.equal(r.data.breath.maxRecords[0].seconds, 120)
  assert.deepEqual(r.data.breath.sessions, [], 'missing nested keys are filled')
  assert.deepEqual(r.data.settings, emptyData().settings)
})

test('missing keys are filled without touching saved values', () => {
  const d = emptyData()
  d.settings.guide.voice = false
  delete d.settings.reminder
  delete d.settings.guide.screen
  const r = readSaved(serialize(d))
  assert.equal(r.data.settings.guide.voice, false)
  assert.equal(r.data.settings.guide.screen, 'auto')
  assert.deepEqual(r.data.settings.reminder, { enabled: false, hour: 21, minute: 0 })
})

test('data from a newer app version is flagged and not used', () => {
  const r = readSaved(JSON.stringify({ schemaVersion: SCHEMA_VERSION + 1, data: { onboarded: true } }))
  assert.equal(r.tooNew, true)
  assert.equal(r.version, SCHEMA_VERSION + 1)
  assert.equal(r.data.onboarded, false)
})
