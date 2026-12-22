// Breath engine driven by a fake clock: transitions, pause, stop, screen off/on, contractions, results.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import rules from '../src/data/table-rules.json' with { type: 'json' }
import { buildSegments, createBreathEngine, cuePoints, plannedSeconds } from '../src/domain/breathEngine.js'

function clock(start = 1_000_000) {
  let t = start
  return { now: () => t, advance: s => { t += Math.round(s * 1000) }, get t() { return t } }
}

// Two short rounds: round 1 prep 60s → hold 20s; round 2 recovery 20 + rest 10 + prep 30 → hold 25s; final recovery 20s.
const PLAN = { kind: 'co2', rounds: [{ restSeconds: 60, holdSeconds: 20 }, { restSeconds: 60, holdSeconds: 25 }] }

function session(plan = PLAN) {
  const c = clock()
  const e = createBreathEngine({ kind: plan.kind, segments: buildSegments(plan, rules), rules, now: c.now })
  return { c, e }
}

test('segments: prep only before round 1, then recovery + rest + prep, ending with recovery', () => {
  const segs = buildSegments(PLAN, rules)
  assert.deepEqual(segs.map(s => `${s.phase}${s.round}:${s.ms / 1000}`), ['prep1:60', 'hold1:20', 'recovery1:20', 'rest2:10', 'prep2:30', 'hold2:25', 'recovery2:20'])
  assert.equal(plannedSeconds(segs), 185)
  const round = segs.slice(2, 5).reduce((n, s) => n + s.ms, 0) / 1000
  assert.equal(round, 60, 'recovery + rest + prep equals the round rest time')
})

test('transitions follow the clock, and remaining time counts down', () => {
  const { c, e } = session()
  assert.equal(e.snapshot().status, 'ready')
  e.start()
  assert.equal(e.snapshot().phase, 'prep')
  c.advance(59.5)
  assert.equal(e.snapshot().remainingMs, 500)
  c.advance(0.5)
  let s = e.snapshot()
  assert.equal(s.phase, 'hold')
  assert.equal(s.round, 1)
  assert.equal(s.remainingMs, 20000)
  assert.deepEqual(s.next, { phase: 'recovery', round: 1, ms: 20000 })
  c.advance(20)
  assert.equal(e.snapshot().phase, 'recovery')
  c.advance(30)
  assert.equal(e.snapshot().phase, 'prep')
  c.advance(30)
  assert.equal(e.snapshot().phase, 'hold')
  assert.equal(e.snapshot().round, 2)
  c.advance(45)
  assert.equal(e.snapshot().status, 'finished')
  const r = e.result()
  assert.equal(r.completedRounds, 2)
  assert.equal(r.stoppedEarly, false)
  assert.equal(r.endedAt - r.startedAt, 185000)
})

test('screen off: one snapshot after a long gap lands in the right place and the finish time is exact', () => {
  const { c, e } = session()
  e.start()
  c.advance(105) // no snapshots while the "screen" was off
  const s = e.snapshot()
  assert.equal(s.phase, 'rest')
  assert.equal(s.round, 2)
  assert.equal(s.elapsedMs, 5000)
  c.advance(3600)
  const r = e.result()
  assert.equal(r.status, 'finished')
  assert.equal(r.endedAt - r.startedAt, 185000, 'finish is placed at the planned end, not at the late snapshot')
  assert.deepEqual(r.holds.map(h => h.heldSeconds), [20, 25])
})

test('pausing outside a hold pauses in place and time does not move while paused', () => {
  const { c, e } = session()
  e.start()
  c.advance(10)
  assert.deepEqual(e.pause(), { paused: true, breathe: false })
  c.advance(500)
  let s = e.snapshot()
  assert.equal(s.status, 'paused')
  assert.equal(s.phase, 'prep')
  assert.equal(s.remainingMs, 50000)
  e.resume()
  c.advance(50)
  assert.equal(e.snapshot().phase, 'hold')
})

test('an interruption during a hold ends the hold at once and pauses at the start of recovery', () => {
  const { c, e } = session()
  e.start()
  c.advance(70) // 10s into hold 1
  assert.deepEqual(e.interrupt('call'), { paused: true, breathe: true })
  c.advance(300)
  let s = e.snapshot()
  assert.equal(s.status, 'paused')
  assert.equal(s.phase, 'recovery')
  assert.equal(s.elapsedMs, 0)
  assert.equal(s.remainingMs, 20000)
  e.resume()
  c.advance(20)
  assert.equal(e.snapshot().phase, 'rest')
  const r = e.result()
  assert.deepEqual(r.holds[0], { round: 1, plannedSeconds: 20, heldSeconds: 10, ended: 'interrupted' })
  assert.deepEqual(r.interruptions.map(i => [i.reason, i.phase, i.round]), [['call', 'hold', 1]])
})

test('the pause button during a hold behaves like an interruption (never a paused hold)', () => {
  const { c, e } = session()
  e.start()
  c.advance(65)
  assert.equal(e.pause().breathe, true)
  assert.equal(e.snapshot().phase, 'recovery')
})

test('stop works in every state, ends a hold at once, and is not a failure', () => {
  const { c, e } = session()
  assert.equal(e.stop().breathe, false) // before start
  assert.equal(e.snapshot().status, 'stopped')

  const b = session()
  b.e.start()
  b.c.advance(62)
  assert.equal(b.e.stop().breathe, true)
  b.c.advance(100)
  const r = b.e.result()
  assert.equal(r.status, 'stopped')
  assert.equal(r.stoppedEarly, true)
  assert.equal(r.completedRounds, 0)
  assert.deepEqual(r.holds, [{ round: 1, plannedSeconds: 20, heldSeconds: 2, ended: 'stopped' }])
  assert.equal(r.endedAt - r.startedAt, 62000)

  const p = session()
  p.e.start()
  p.c.advance(5)
  p.e.pause()
  assert.equal(p.e.stop().breathe, false)
  assert.equal(p.e.snapshot().status, 'stopped')
  assert.equal(p.e.resume(), false)
})

test('contractions count only during a running hold, with seconds since the hold began', () => {
  const { c, e } = session()
  e.start()
  c.advance(30)
  assert.equal(e.markContraction(), false, 'not during prep')
  c.advance(42.7) // 12.7s into hold 1
  assert.equal(e.markContraction(), true)
  c.advance(80) // 12.7s into hold 2, which starts at 60+20+20+10+30 = 140s
  assert.equal(e.snapshot().phase, 'hold')
  assert.equal(e.markContraction(), true)
  e.pause()
  assert.equal(e.markContraction(), false, 'not while paused')
  assert.deepEqual(e.result().contractions, [{ round: 1, elapsedSeconds: 12 }, { round: 2, elapsedSeconds: 12 }])
})

test('max measurement: the hold is open-ended and ends when the user ends it', () => {
  const c = clock()
  const e = createBreathEngine({ kind: 'max', segments: buildSegments({ kind: 'max' }, rules), rules, now: c.now })
  e.start()
  c.advance(rules.max.prepSeconds)
  assert.equal(e.snapshot().phase, 'hold')
  assert.equal(e.snapshot().remainingMs, null)
  c.advance(10_000) // a long screen-off gap does not finish an open hold
  assert.equal(e.snapshot().phase, 'hold')
  c.advance(-10_000 + 95.4)
  assert.equal(e.endHold(), true)
  assert.equal(e.snapshot().phase, 'recovery')
  c.advance(rules.max.recoverySeconds)
  const r = e.result()
  assert.equal(r.status, 'finished')
  assert.deepEqual(r.holds, [{ round: 1, plannedSeconds: null, heldSeconds: 95, ended: 'user' }])
})

test('cue points: countdown and alerts before and during holds, finish at the end', () => {
  const segs = buildSegments({ kind: 'co2', rounds: [{ restSeconds: 60, holdSeconds: 70 }] }, rules)
  const cues = cuePoints(segs, rules).map(c => `${c.atMs / 1000}:${c.cue}`)
  assert.deepEqual(cues, ['0:prep', '6:inhale', '10:exhale', '16:inhale', '20:exhale', '26:inhale', '30:exhale', '36:inhale', '40:exhale', '46:inhale', '50:before-hold-10', '56:inhale', '57:count-3', '58:count-2', '59:count-1', '60:hold-start', '70:left-60', '100:left-30', '120:left-10', '130:breathe', '150:finish'])
  assert.ok(!cuePoints(buildSegments({ kind: 'co2', rounds: [{ restSeconds: 60, holdSeconds: 20 }] }, rules), rules).some(c => c.cue === 'left-60' || c.cue === 'left-30'))
})

test('schedule: wall-clock cue times from the current position; empty while paused', () => {
  const { c, e } = session()
  assert.deepEqual(e.schedule(), [])
  e.start()
  c.advance(58)
  const sched = e.schedule()
  assert.deepEqual(sched.slice(0, 4).map(s => [s.at - c.t, s.cue]), [[0, 'count-2'], [1000, 'count-1'], [2000, 'hold-start'], [12000, 'left-10']])
  e.pause()
  assert.deepEqual(e.schedule(), [])
})

test('prep-only session is one slow-breathing segment', () => {
  const segs = buildSegments({ kind: 'prep' }, rules)
  assert.deepEqual(segs, [{ phase: 'prep', round: 1, ms: rules.prep.seconds * 1000 }])
  assert.ok(!segs.some(s => s.phase === 'hold'))
})

test('exported state restores the same session, and a closed app counts as an interruption', () => {
  const { c, e } = session()
  e.start()
  c.advance(70) // 10s into hold 1
  e.markContraction()
  const saved = JSON.parse(JSON.stringify(e.exportState()))
  const savedAt = c.t
  c.advance(3600) // the app stayed closed for an hour
  const r = createBreathEngine({ kind: 'co2', segments: buildSegments(PLAN, rules), rules, now: c.now, restore: saved })
  r.interrupt('closed', savedAt)
  const s = r.snapshot()
  assert.equal(s.status, 'paused')
  assert.equal(s.phase, 'recovery', 'the hold is cut at the moment of closing, never extended')
  const res = r.result()
  assert.equal(res.holds[0].heldSeconds, 10)
  assert.equal(res.contractions.length, 1)
  assert.ok(res.interruptions.some(i => i.reason === 'closed'))
})

test('round 1 of a table is a short prep, never the full rest time', () => {
  const segs = buildSegments({ kind: 'co2', rounds: [{ restSeconds: 120, holdSeconds: 60 }, { restSeconds: 105, holdSeconds: 60 }] }, rules)
  assert.deepEqual(segs.slice(0, 2).map(s => `${s.phase}${s.round}:${s.ms / 1000}`), [`prep1:${rules.phases.firstPrepSeconds}`, 'hold1:60'])
  assert.equal(segs.slice(2, 5).reduce((n, s) => n + s.ms, 0) / 1000, 105, 'later rounds keep their full rest')
})
