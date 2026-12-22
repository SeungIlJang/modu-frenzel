// Records: streak, totals, per-day counts with date rollover, calendar, session summary.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyData } from '../src/domain/storage.js'
import { activityDates, addDays, calendarMonth, currentMax, frenzelByDay, frenzelTotal, lastBreathSession, sessionSummary, streak } from '../src/domain/records.js'

test('addDays crosses month, year and leap day', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.equal(addDays('2028-03-01', -1), '2028-02-29')
  assert.equal(addDays('2026-01-01', -1), '2025-12-31')
})

test('streak counts today, keeps yesterday’s streak until the day ends, and breaks on a gap', () => {
  const d = new Set(['2026-12-15', '2026-12-16', '2026-12-17'])
  assert.equal(streak(d, '2026-12-17'), 3)
  assert.equal(streak(d, '2026-12-18'), 3, 'no practice yet today: streak up to yesterday stands')
  assert.equal(streak(d, '2026-12-19'), 0, 'a full day missed')
  assert.equal(streak(new Set(['2026-12-31', '2027-01-01']), '2027-01-01'), 2, 'across the year')
  assert.equal(streak(new Set(), '2026-12-18'), 0)
})

test('activity days come from repetitions, sessions and measured max only', () => {
  const data = emptyData()
  data.frenzel.repeatLog.push({ date: '2026-12-01', count: 10 }, { date: '2026-12-02', count: 0 })
  data.breath.sessions.push({ date: '2026-12-03' })
  data.breath.maxRecords.push({ date: '2026-12-04', seconds: 90, measured: true }, { date: '2026-12-05', seconds: 100, measured: false })
  assert.deepEqual([...activityDates(data)].sort(), ['2026-12-01', '2026-12-03', '2026-12-04'])
})

test('totals and latest records', () => {
  const data = emptyData()
  data.frenzel.repeatLog.push({ date: '2026-12-01', count: 10 }, { date: '2026-12-01', count: 20 }, { date: '2026-12-02', count: 5 })
  assert.equal(frenzelTotal(data), 35)
  assert.equal(currentMax(data), null)
  data.breath.maxRecords.push({ date: '2026-12-01', seconds: 90 }, { date: '2026-12-05', seconds: 80 })
  assert.equal(currentMax(data).seconds, 80, 'the latest measurement, not the highest')
  data.breath.sessions.push({ kind: 'co2', date: 'a' }, { kind: 'o2', date: 'b' }, { kind: 'co2', date: 'c' })
  assert.equal(lastBreathSession(data).date, 'c')
  assert.equal(lastBreathSession(data, 'o2').date, 'b')
  assert.equal(lastBreathSession(data, 'max'), null)
})

test('per-day counts sum the same day, include zeros and roll over month ends', () => {
  const log = [{ date: '2026-11-30', count: 10 }, { date: '2026-11-30', count: 5 }, { date: '2026-12-02', count: 20 }, { date: '2026-11-01', count: 99 }]
  const days = frenzelByDay(log, '2026-12-02', 4)
  assert.deepEqual(days, [{ date: '2026-11-29', count: 0 }, { date: '2026-11-30', count: 15 }, { date: '2026-12-01', count: 0 }, { date: '2026-12-02', count: 20 }])
  assert.equal(frenzelByDay([], '2026-12-02').length, 14)
})

test('calendar month starts on Sunday with full weeks', () => {
  const weeks = calendarMonth(new Set(['2026-12-18']), 2026, 12) // 2026-12-01 is a Tuesday
  assert.ok(weeks.every(w => w.length === 7))
  assert.deepEqual(weeks[0].slice(0, 3), [null, null, { day: 1, date: '2026-12-01', practiced: false }])
  const cells = weeks.flat().filter(Boolean)
  assert.equal(cells.length, 31)
  assert.deepEqual(cells.filter(c => c.practiced).map(c => c.day), [18])
  assert.equal(calendarMonth(new Set(), 2028, 2).flat().filter(Boolean).length, 29)
})

test('session summary keeps rounds and holds and drops interruption detail', () => {
  const result = { kind: 'co2', totalRounds: 8, completedRounds: 3, stoppedEarly: true, status: 'stopped',
    holds: [{ round: 1, plannedSeconds: 60, heldSeconds: 60, ended: 'planned' }], contractions: [{ round: 1, atSeconds: 40 }],
    interruptions: [{ reason: 'hidden' }], startedAt: 1, endedAt: 2 }
  const s = sessionSummary(result, '2026-12-18')
  assert.deepEqual(Object.keys(s).sort(), ['completedRounds', 'contractions', 'date', 'endedAt', 'holds', 'kind', 'startedAt', 'stoppedEarly', 'totalRounds'])
  assert.deepEqual(s.holds, [{ round: 1, plannedSeconds: 60, heldSeconds: 60 }])
})
