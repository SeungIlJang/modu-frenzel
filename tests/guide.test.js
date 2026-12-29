// Guide rules: which file and vibration a cue uses, the screen mode per platform, and the native "in hold" rule.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import catalog from '../src/data/guide-cues.json' with { type: 'json' }
import real from '../src/data/table-rules.json' with { type: 'json' }
import { cueOutput, screenMode, inHold } from '../src/domain/guideCues.js'

// The timings below were written for a 60 s first prep; the split (relax, then final breaths) is kept, only shorter.
const rules = { ...real, phases: { ...real.phases, firstPrepSeconds: 60, firstRelaxSeconds: 30, firstFinalSeconds: 30 }, max: { ...real.max, prepSeconds: 60 } }
import { buildSegments, cuePoints, createBreathEngine } from '../src/domain/breathEngine.js'

const all = { voice: true, sound: true, vibrate: true, ambient: true, screen: 'auto' }

test('every cue the engine can emit is in the catalog, with a tone file that exists', () => {
  const plans = [{ kind: 'co2', rounds: [{ restSeconds: 60, holdSeconds: 70 }, { restSeconds: 60, holdSeconds: 20 }] }, { kind: 'max' }, { kind: 'prep' }]
  const ids = new Set(plans.flatMap(p => cuePoints(buildSegments(p, rules), rules).map(c => c.cue)))
  for (const id of [...ids, 'paused', 'tick']) {
    assert.ok(catalog.cues[id], `cue ${id} missing from guide-cues.json`)
    assert.ok(existsSync(`public/audio/tones/${catalog.cues[id].tone}.wav`), `tone for ${id}`)
  }
  assert.ok(existsSync(`public/audio/${catalog.ambient}.wav`))
})

test('voice first, tone when voice is off or missing, vibration independent', () => {
  assert.equal(cueOutput('breathe', catalog, all).file, 'audio/voice/breathe.wav')
  assert.equal(cueOutput('breathe', catalog, { ...all, voice: false }).file, 'audio/tones/double.wav')
  assert.equal(cueOutput('breathe', catalog, all, () => false).file, 'audio/tones/double.wav', 'missing voice falls back to tone')
  assert.equal(cueOutput('breathe', catalog, { ...all, voice: false, sound: false }).file, null)
  assert.deepEqual(cueOutput('breathe', catalog, { ...all, voice: false, sound: false }).vibrate, [400, 150, 400])
  assert.equal(cueOutput('breathe', catalog, { ...all, vibrate: false }).vibrate, null)
  assert.equal(cueOutput('tick', catalog, all).file, 'audio/tones/tick.wav', 'cues without text never use voice')
})

test('the breathe cue always has a distinct tone and a vibration', () => {
  const b = catalog.cues.breathe
  assert.ok(b.vibrate.length > 0)
  assert.ok(Object.entries(catalog.cues).every(([id, c]) => id === 'breathe' || c.tone !== b.tone))
})

test('screen mode: web and iOS without ambient sound keep the screen on and dim', () => {
  assert.equal(screenMode({ native: false, platform: 'web', settings: all }), 'dim')
  assert.equal(screenMode({ native: true, platform: 'android', settings: all }), 'off-ok')
  assert.equal(screenMode({ native: true, platform: 'android', settings: { ...all, ambient: false } }), 'off-ok')
  assert.equal(screenMode({ native: true, platform: 'ios', settings: all }), 'off-ok')
  assert.equal(screenMode({ native: true, platform: 'ios', settings: { ...all, ambient: false } }), 'dim')
  assert.equal(screenMode({ native: true, platform: 'android', settings: { ...all, screen: 'dim' } }), 'dim')
})

test('native in-hold rule agrees with the engine at every second of a session', () => {
  let t = 0
  const plan = { kind: 'co2', rounds: [{ restSeconds: 60, holdSeconds: 40 }, { restSeconds: 70, holdSeconds: 45 }] }
  const e = createBreathEngine({ kind: 'co2', segments: buildSegments(plan, rules), rules, now: () => t })
  e.start()
  const schedule = e.schedule()
  for (t = 500; t < 230000; t += 1000) {
    const pending = schedule.filter(c => c.at > t)
    assert.equal(inHold(pending), e.snapshot().phase === 'hold', `at ${t} ms`)
  }
})

test('a late native interruption is applied at the time it happened', () => {
  let t = 0
  const e = createBreathEngine({ kind: 'co2', segments: buildSegments({ kind: 'co2', rounds: [{ restSeconds: 60, holdSeconds: 30 }] }, rules), rules, now: () => t })
  e.start()
  t = 200000 // JS woke up long after the session would have finished
  const r = e.interrupt('call', 70000) // the call came 10 s into the hold
  assert.deepEqual(r, { paused: true, breathe: true })
  assert.equal(e.snapshot().phase, 'recovery')
  assert.equal(e.result().holds[0].heldSeconds, 10)
  assert.deepEqual(e.interrupt('call', 1), { paused: false, breathe: false }, 'nothing to do once paused')
})

test('the voice index lists only files that exist, and only cues with text', async () => {
  const { readFileSync } = await import('node:fs')
  const list = JSON.parse(readFileSync('public/audio/voice/index.json', 'utf8'))
  for (const id of list) {
    assert.ok(catalog.cues[id]?.text, `${id} has no text`)
    assert.ok(existsSync(`public/audio/voice/${id}.wav`), `${id}.wav missing`)
  }
})

test('voice files are short enough not to run into the next cue, and not silent', async () => {
  const { readFileSync } = await import('node:fs')
  const list = JSON.parse(readFileSync('public/audio/voice/index.json', 'utf8'))
  const info = id => {
    const b = readFileSync(`public/audio/voice/${id}.wav`)
    const rate = b.readUInt32LE(24), bytes = b.readUInt32LE(40)
    let peak = 0
    for (let i = 44; i < 44 + bytes; i += 2) peak = Math.max(peak, Math.abs(b.readInt16LE(i)))
    return { seconds: bytes / 2 / rate, peak }
  }
  const limits = { inhale: 1.05, exhale: 3.5, // inhale may run 1 s before "count-3"; the file ends with 50 ms of silence
    'count-3': 0.95, 'count-2': 0.95, 'count-1': 0.95, 'before-hold-10': 6.5, 'hold-start': 9.5, 'left-10': 9.5, 'left-30': 19.5, 'left-60': 29.5, breathe: 9.5 }
  for (const id of list) {
    const { seconds, peak } = info(id)
    assert.ok(peak > 8000, `${id} looks silent`)
    if (limits[id]) assert.ok(seconds < limits[id], `${id} lasts ${seconds.toFixed(2)} s`)
  }
})
