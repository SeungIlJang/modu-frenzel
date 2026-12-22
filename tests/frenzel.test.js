// Frenzel steps: start step by level, unlocking, tongue choice, test-pass condition, and the learning text itself.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import data from '../src/data/frenzel-steps.json' with { type: 'json' }
import scenes from '../src/data/anatomy-scenes.json' with { type: 'json' }
import { initialProgress, applyLevel, startStep, canFinish, finishStep, nextExplanation, setTest, setTongue, isOpen, testsPassed, stepState } from '../src/domain/frenzel.js'

const step = n => data.steps.find(s => s.number === n)
const all = n => step(n).checks.map(() => true)

test('start step and open steps follow the chosen level', () => {
  assert.equal(startStep('first', data), 0)
  assert.equal(startStep('already', data), 6)
  assert.equal(initialProgress('first', data).unlocked, 0)
  assert.equal(initialProgress('unsure', data).unlocked, 5)
  assert.equal(initialProgress('nonsense', data).level, 'first')
  for (const l of Object.values(data.levels)) assert.ok(l.start <= l.unlocked, 'the start step is always open')
  const p = { ...initialProgress('already', data) }
  assert.equal(applyLevel(p, 'first', data).unlocked, 6, 'changing level never closes open steps')
})

test('a step finishes only when open and all checks are ticked; finishing opens the next', () => {
  let p = initialProgress('first', data)
  assert.equal(canFinish(p, step(0), [true], data), false, 'one check missing')
  assert.equal(canFinish(p, step(1), all(1), data), false, 'locked step')
  const r = finishStep(p, step(0), all(0), data, '2026-12-18')
  assert.equal(r.next, 1)
  assert.equal(r.progress.unlocked, 1)
  assert.equal(finishStep(p, step(1), all(1), data).next, null, 'locked step cannot be finished')
  p = { ...r.progress, unlocked: 4 }
  assert.equal(finishStep(p, step(2), all(2), data).progress.unlocked, 4, 'finishing an earlier step never lowers unlocked')
})

test('step 3 needs a tongue position, stored as t/k/back', () => {
  let p = { ...initialProgress('first', data), unlocked: 3 }
  assert.equal(canFinish(p, step(3), all(3), data), false)
  assert.equal(setTongue(p, 'T').tongue, null, 'only t, k, back are accepted')
  p = setTongue(p, 'back')
  assert.equal(p.tongue, 'back')
  assert.equal(finishStep(p, step(3), all(3), data).next, 4)
})

test('step 6 passes only with all three tests, then shows congratulations once', () => {
  let p = { ...initialProgress('already', data) }
  assert.equal(canFinish(p, step(6), [], data), false)
  p = setTest(setTest(p, 'exhale', true), 'belly', true)
  assert.equal(testsPassed(p, data), false)
  assert.equal(finishStep(p, step(6), [], data).next, null)
  p = setTest(p, 'head', true)
  const r = finishStep(p, step(6), [], data, '2026-12-18')
  assert.equal(r.next, 'congrats')
  assert.equal(r.progress.passedAt, '2026-12-18')
  assert.equal(r.progress.unlocked, 7)
  assert.equal(finishStep(r.progress, step(6), [], data, '2026-12-19').progress.passedAt, '2026-12-18', 'first pass date is kept')
  assert.equal(finishStep(r.progress, step(7), all(7), data).next, 'list')
})

test('"아직이에요" cycles through 2-3 explanations', () => {
  for (const s of data.steps) {
    assert.ok(s.explanations.length >= 2 && s.explanations.length <= 3, `step ${s.number}`)
    let i = 0
    const seen = new Set([i])
    for (let k = 0; k < s.explanations.length; k++) seen.add((i = nextExplanation(s, i)))
    assert.equal(seen.size, s.explanations.length)
  }
})

test('steps 0-7 exist in order with known scenes, a goal line and checks or tests', () => {
  assert.deepEqual(data.steps.map(s => s.number), [0, 1, 2, 3, 4, 5, 6, 7])
  for (const s of data.steps) {
    assert.ok(s.goal && s.goal.length < 60, `step ${s.number} goal is one short line`)
    for (const id of s.scenes) assert.ok(scenes[id], `step ${s.number} scene ${id}`)
    assert.ok(s.checks.length || s.tests, `step ${s.number} needs checks or tests`)
    for (const t of s.tests || []) assert.ok(s.scenes.includes(t.scene))
  }
  assert.deepEqual(step(6).tests.map(t => t.id), ['exhale', 'belly', 'head'])
})

test('every step explains itself in plain words: easy, why, 3-5 actions, what it feels like, one caution', () => {
  for (const s of data.steps) {
    for (const k of ['nick', 'easy', 'why', 'wrong']) assert.ok(typeof s[k] === 'string' && s[k].length > 3, `step ${s.number} ${k}`)
    assert.ok(s.how.length >= 3 && s.how.length <= 5, `step ${s.number} how`)
    assert.ok(s.how.every(h => h.length <= 45), `step ${s.number}: each action is one short line`)
    assert.ok(s.feel.length >= 1, `step ${s.number} feel`)
  }
  assert.equal(data.intro.parts.length, 4)
  assert.ok(/앱이 알 수 없/.test(data.intro.note) && /강사/.test(data.intro.note))
  assert.equal(stepState({ unlocked: 2, passedAt: null }, 1), 'done')
  assert.equal(stepState({ unlocked: 2, passedAt: null }, 2), 'now')
  assert.equal(stepState({ unlocked: 2, passedAt: null }, 3), 'locked')
  assert.equal(stepState({ unlocked: 6, passedAt: '2026-12-22' }, 6), 'done')
})

// Text rules apply to every Korean string the app shows, not only the Frenzel data.
function appStrings() {
  const files = [
    ...readdirSync('src/data').filter(f => f.endsWith('.json')).map(f => `src/data/${f}`),
    ...readdirSync('src/views').filter(f => f.endsWith('.vue') && f !== 'AnatomyPreviewView.vue').map(f => `src/views/${f}`),
    ...readdirSync('src/components').map(f => `src/components/${f}`),
  ]
  return files.map(f => [f, readFileSync(f, 'utf8')])
}

test('no placeholder text is left in any screen', () => {
  const banned = [/임시/, /목업/, /자리 ·/, /lorem/i, /TODO/, /TBD/]
  for (const [f, text] of appStrings()) {
    for (const b of banned) assert.ok(!b.test(text), `${f} contains ${b}`)
  }
  assert.ok(!/목업/.test(JSON.stringify(data)))
})

test('banned phrases: the epiglottis never "closes", no record-competition words', () => {
  for (const [f, text] of appStrings()) {
    assert.ok(!/후두개[^.。]{0,12}(닫|막)/.test(text), `${f}: the glottis closes, not the epiglottis`)
    assert.ok(!/신기록|순위|랭킹|최고 기록 경신/.test(text), `${f}: no record competition`)
  }
})

test('the app never claims to know that the ear opened', () => {
  for (const [f, text] of appStrings()) assert.ok(!/(귀가|귀를) (뚫렸|열렸)(어요|습니다|네요)/.test(text), f)
  assert.ok(step(5).explanations.some(e => e.includes('앱은 귀가 열렸는지 알 수 없어요')))
})

test('safety lines are present', () => {
  const s = data.safety.join(' ')
  assert.ok(/세게/.test(s) && /아프면/.test(s) && /감기|코가 막/.test(s))
  assert.ok(/강습을 대신하지 않/.test(data.notice) && /의학적 조언이 아니/.test(data.notice))
})
