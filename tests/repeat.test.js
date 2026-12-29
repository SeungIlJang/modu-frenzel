// Frenzel repetition: beat counting with a fake clock, pause, goal, daily rest point, and the daily log.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import rules from '../src/data/repeat-rules.json' with { type: 'json' }
import { createRepeatCounter, countOn, totalCount, shouldRest, logEntry, planOf, planTotal, planSeconds, limitPlan, splitDone } from '../src/domain/repeat.js'

test('tempos run from very slow 5 s to fastest 0.5 s; daily rest at 100; goal 20,000', () => {
  assert.deepEqual(Object.values(rules.tempos).map(t => t.seconds), [5, 4, 3, 2, 1, 0.5])
  assert.deepEqual(Object.keys(rules.tempos), ['verySlow', 'slow', 'normal', 'fast', 'veryFast', 'fastest'])
  assert.equal(rules.dailyRestAt, 100)
  assert.equal(rules.lifetimeGoal, 20000)
})

test('goals run from 10 to 100 in tens and never pass the daily rest point', () => {
  assert.deepEqual(rules.goals, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
  assert.ok(Math.max(...rules.goals) <= rules.dailyRestAt)
})

test('auto mode counts one per beat from timestamps, pauses, and stops at the goal', () => {
  let t = 0
  const c = createRepeatCounter({ tempoSeconds: 3, goal: 5, now: () => t })
  c.start()
  t = 2999
  assert.equal(c.count(), 0)
  t = 3000
  assert.equal(c.count(), 1)
  t = 7000
  c.pause()
  t = 100000
  assert.equal(c.count(), 2, 'no beats while paused')
  c.resume()
  t = 100000 + 2000
  assert.equal(c.count(), 3)
  t = 999999
  assert.equal(c.count(), 5, 'never past the goal, even after a long screen-off gap')
  assert.equal(c.goalReached(), true)
  assert.equal(c.tap(), false, 'taps do nothing in auto mode')
})

test('tap mode counts only taps while running', () => {
  let t = 0
  const c = createRepeatCounter({ tempoSeconds: 3, goal: 3, mode: 'tap', now: () => t })
  assert.equal(c.tap(), false)
  c.start()
  c.tap(); c.tap()
  c.pause()
  assert.equal(c.tap(), false)
  c.resume()
  c.tap()
  assert.equal(c.count(), 3)
  assert.equal(c.goalReached(), true)
})

test('schedule: one tick per remaining beat, ending with the finish cue', () => {
  let t = 1000
  const c = createRepeatCounter({ tempoSeconds: 2, goal: 3, now: () => t })
  c.start()
  t = 3500
  assert.deepEqual(c.schedule().map(s => [s.at, s.cue]), [[5000, 'tick'], [7000, 'finish']])
  c.pause()
  assert.deepEqual(c.schedule(), [])
})

test('today and total counts use local dates, so a new day starts from zero', () => {
  const log = [logEntry({ count: 30, posture: 'sit', tempo: 'normal', mode: 'auto' }, '2026-12-17'), logEntry({ count: 20, posture: 'lie', tempo: 'slow', mode: 'tap' }, '2026-12-18'), logEntry({ count: 15, posture: 'sit', tempo: 'fast', mode: 'auto' }, '2026-12-18')]
  assert.equal(countOn(log, '2026-12-18'), 35)
  assert.equal(countOn(log, '2026-12-19'), 0)
  assert.equal(totalCount(log, 120), 185)
  assert.equal(shouldRest(99, rules), false)
  assert.equal(shouldRest(100, rules), true)
})

test('a mixed plan gives each stretch its own beat', () => {
  let t = 0
  const plan = planOf({ mix: true, parts: [{ tempo: 'fast', count: 2 }, { tempo: 'slow', count: 2 }], tempo: 'normal', goal: 20 }, rules)
  assert.deepEqual(plan.map(p => [p.tempo, p.seconds, p.count]), [['fast', 2, 2], ['slow', 4, 2]])
  assert.equal(planTotal(plan), 4)
  assert.equal(planSeconds(plan), 12)
  const c = createRepeatCounter({ parts: plan, now: () => t })
  c.start()
  assert.deepEqual(c.schedule().map(s => [s.at, s.cue]), [[2000, 'tick'], [4000, 'tick'], [8000, 'tick'], [12000, 'finish']])
  t = 3999
  assert.deepEqual([c.count(), c.part()], [1, 0])
  t = 4000
  assert.deepEqual([c.count(), c.part()], [2, 1], 'the slow stretch starts after the second fast beat')
  t = 6000
  assert.equal(c.phase(), 0.5, 'half way through a 4 s beat')
  t = 7999
  assert.equal(c.count(), 2)
  t = 12000
  assert.equal(c.goalReached(), true)
  assert.equal(c.part(), 1)
})

test('mix off, an empty mix or an unknown tempo falls back to one known tempo', () => {
  assert.deepEqual(planOf({ mix: false, parts: [{ tempo: 'fast', count: 50 }], tempo: 'slow', goal: 30 }, rules), [{ tempo: 'slow', seconds: 4, count: 30 }])
  assert.deepEqual(planOf({ mix: true, parts: [], tempo: 'gone', goal: 10 }, rules), [{ tempo: 'normal', seconds: 3, count: 10 }])
  assert.equal(planOf({ mix: true, parts: Array(9).fill({ tempo: 'fast', count: 10 }) }, rules).length, rules.mix.maxParts)
})

test('the daily rest point cuts a plan, and finished repetitions are logged per tempo', () => {
  const plan = planOf({ mix: true, parts: [{ tempo: 'fast', count: 50 }, { tempo: 'slow', count: 50 }] }, rules)
  assert.deepEqual(limitPlan(plan, 70).map(p => [p.tempo, p.count]), [['fast', 50], ['slow', 20]])
  assert.deepEqual(limitPlan(plan, 30).map(p => [p.tempo, p.count]), [['fast', 30]])
  assert.deepEqual(splitDone(plan, 65), [{ tempo: 'fast', count: 50 }, { tempo: 'slow', count: 15 }])
  assert.deepEqual(splitDone(plan, 0), [])
  assert.deepEqual(splitDone(limitPlan(plan, 10), 12), [{ tempo: 'fast', count: 12 }], 'extra taps stay with the last stretch')
})
