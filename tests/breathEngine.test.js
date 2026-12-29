// Breath engine driven by a fake clock: transitions, pause, stop, screen off/on, contractions, results.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import real from '../src/data/table-rules.json' with { type: 'json' }

// The timings below were written for a 60 s first prep; the split (relax, then final breaths) is kept, only shorter.
const rules = { ...real, phases: { ...real.phases, firstPrepSeconds: 60, firstRelaxSeconds: 30, firstFinalSeconds: 30 }, max: { ...real.max, prepSeconds: 60 } }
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
  assert.deepEqual(segs.map(s => `${s.phase}${s.round}:${s.ms / 1000}`), ['prep1:30', 'prep1:30', 'hold1:20', 'recovery1:20', 'rest2:10', 'prep2:30', 'hold2:25', 'recovery2:20'])
  assert.deepEqual(segs.map(s => s.style ?? '-'), ['relax', 'final', '-', '-', '-', '-', '-', '-'], 'only the first prep has the relax and final stretches')
  assert.equal(plannedSeconds(segs), 185)
  const round = segs.slice(3, 6).reduce((n, s) => n + s.ms, 0) / 1000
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
  assert.deepEqual(s.next, { phase: 'recovery', style: null, round: 1, ms: 20000 })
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
  assert.equal(s.remainingMs, 20000, '10 s into the 30 s relax stretch')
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
  assert.deepEqual(cues, ['0:prep', '6:inhale', '10:exhale', '16:inhale', '20:exhale', '26:inhale', '30:final-breath', '35:inhale-deep', '40:exhale-deep', '45:inhale-deep', '50:before-hold-10', '55:inhale-deep', '57:count-3', '58:count-2', '59:count-1', '60:hold-start', '70:left-60', '100:left-30', '120:left-10', '130:breathe', '150:finish'])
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

test('round 1 of a table is the first prep, never the full rest time', () => {
  const segs = buildSegments({ kind: 'co2', rounds: [{ restSeconds: 120, holdSeconds: 60 }, { restSeconds: 105, holdSeconds: 60 }] }, rules)
  assert.deepEqual(segs.slice(0, 3).map(s => `${s.phase}${s.round}:${s.ms / 1000}`), ['prep1:30', 'prep1:30', 'hold1:60'])
  assert.equal(segs.slice(3, 6).reduce((n, s) => n + s.ms, 0) / 1000, 105, 'later rounds keep their full rest')
})

test('the first prep is 1:30 of easy breathing and 30 s of deep breaths, for tables and the max measurement', () => {
  const { firstRelaxSeconds, firstFinalSeconds, firstPrepSeconds, finalPace } = real.phases
  assert.deepEqual([firstRelaxSeconds, firstFinalSeconds, firstPrepSeconds, real.max.prepSeconds], [90, 30, 120, 120])
  assert.ok(finalPace.inhaleSeconds >= 4 && finalPace.exhaleSeconds >= 4, 'deep but never fast')
  assert.equal(firstFinalSeconds / (finalPace.inhaleSeconds + finalPace.exhaleSeconds), 3, 'three deep breaths')
  for (const plan of [{ kind: 'max' }, { kind: 'co2', rounds: [{ restSeconds: 120, holdSeconds: 60 }] }]) {
    const segs = buildSegments(plan, real)
    assert.deepEqual(segs.slice(0, 3).map(s => [s.phase, s.style ?? null, s.ms]), [['prep', 'relax', 90000], ['prep', 'final', 30000], ['hold', null, plan.kind === 'max' ? null : 60000]])
  }
  assert.deepEqual(buildSegments({ kind: 'prep' }, real), [{ phase: 'prep', round: 1, ms: 180000 }], 'prep only stays 3:00 of easy breathing')
})

test('"이완완료" moves on to the final breaths and "준비완료" starts the hold at once', () => {
  const c = clock()
  const e = createBreathEngine({ kind: 'max', segments: buildSegments({ kind: 'max' }, real), rules: real, now: c.now })
  assert.equal(e.skipPrep(), null, 'nothing to skip before the start')
  e.start()
  c.advance(20)
  assert.equal(e.snapshot().style, 'relax')
  assert.equal(e.skipPrep(), 'final-breath')
  let s = e.snapshot()
  assert.deepEqual([s.phase, s.style, s.remainingMs], ['prep', 'final', 30000])
  // The schedule follows: deep breaths count back from the new start of the hold.
  assert.deepEqual(e.schedule().sort((a, b) => a.at - b.at).slice(0, 3).map(x => [x.at - c.t, x.cue]), [[0, 'final-breath'], [5000, 'inhale-deep'], [10000, 'exhale-deep']])
  c.advance(12)
  assert.equal(e.skipPrep(), 'hold-start')
  s = e.snapshot()
  assert.deepEqual([s.phase, s.elapsedMs], ['hold', 0])
  assert.equal(e.skipPrep(), null, 'a hold is ended with endHold, never skipped')
  c.advance(40)
  e.endHold()
  assert.equal(e.result().holds[0].heldSeconds, 40, 'the record counts from the moment the hold began')
})

test('skipping is only for the first prep, and a paused session does not skip', () => {
  const { c, e } = session()
  e.start()
  e.pause()
  assert.equal(e.skipPrep(), null)
  e.resume()
  c.advance(60 + 20 + 20 + 10 + 5) // into the 30 s prep before round 2
  assert.deepEqual([e.snapshot().phase, e.snapshot().round, e.snapshot().style], ['prep', 2, null])
  assert.equal(e.skipPrep(), null)
})

test('a session saved with other segments is not restored onto the new ones', () => {
  const c = clock()
  const old = { status: 'paused', accumulated: 5000, resumedAt: null, startedAt: 1, endedAt: null, durations: [60000, null, 20000], contractions: [], interruptions: [], holdEnds: {} }
  const e = createBreathEngine({ kind: 'max', segments: buildSegments({ kind: 'max' }, real), rules: real, now: c.now, restore: old })
  assert.equal(e.snapshot().status, 'ready')
})
