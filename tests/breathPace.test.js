import { test } from 'node:test'
import assert from 'node:assert/strict'
import rules from '../src/data/table-rules.json' with { type: 'json' }
import { paceAt, paceCues } from '../src/domain/breathPace.js'
import { buildSegments, cuePoints } from '../src/domain/breathEngine.js'
const pace = rules.pace

test('the beat is slow: never more than 8 breaths a minute, and out is at least as long as in', () => {
  assert.ok(60 / (pace.inhaleSeconds + pace.exhaleSeconds) <= 8)
  assert.ok(pace.exhaleSeconds >= pace.inhaleSeconds)
})
test('every prep ends with one full inhale, whatever its length', () => {
  for (const s of [30, 60, 65, 120, 180]) {
    assert.equal(paceAt(1, pace).step, 'inhale')
    assert.deepEqual(paceAt(4000, pace), { step: 'inhale', seconds: 4 })
    assert.deepEqual(paceAt(4001, pace), { step: 'exhale', seconds: 1 })
    assert.deepEqual(paceAt(10000, pace), { step: 'exhale', seconds: 6 })
    assert.deepEqual(paceCues(s * 1000, pace).at(-1), { atMs: (s - 4) * 1000, cue: 'inhale' })
  }
  assert.equal(paceAt(0, pace), null)
  assert.equal(paceAt(null, pace), null)
})
test('spoken beat matches the shown beat, and stays out of holds', () => {
  for (const plan of [{ kind: 'max' }, { kind: 'prep' }, { kind: 'co2', rounds: [{ restSeconds: 65, holdSeconds: 40 }, { restSeconds: 90, holdSeconds: 40 }] }]) {
    const segs = buildSegments(plan, rules)
    const cues = cuePoints(segs, rules)
    assert.equal(new Set(cues.map(c => c.atMs)).size, cues.length, 'two cues never start together')
    for (const c of cues.filter(c => c.cue === 'inhale' || c.cue === 'exhale')) {
      let start = 0
      const seg = segs.find(s => { if (c.atMs < start + s.ms) return true; start += s.ms; return false })
      assert.equal(seg.phase, 'prep')
      assert.equal(paceAt(start + seg.ms - c.atMs, pace).step, c.cue)
    }
  }
})
