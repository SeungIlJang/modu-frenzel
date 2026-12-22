// Mirror rules: clip type choice, file names, timer, camera problems, and hint wording that never judges.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import mirror from '../src/data/mirror-hints.json' with { type: 'json' }
import { CLIP_TYPES, MAX_CLIP_SECONDS, cameraProblem, clipExtension, clipFileName, pickClipType, secondsLeft } from '../src/domain/mirror.js'

test('clip type: mp4 first, webm fallback, empty when nothing is supported', () => {
  assert.equal(pickClipType(() => true), CLIP_TYPES[0])
  assert.equal(pickClipType(t => t.startsWith('video/webm')), 'video/webm;codecs=vp9')
  assert.equal(pickClipType(() => false), '')
  assert.equal(pickClipType(() => { throw new Error('old browser') }), '')
  assert.equal(clipExtension('video/mp4;codecs=avc1'), 'mp4')
  assert.equal(clipExtension('video/webm'), 'webm')
  assert.equal(clipExtension(''), 'webm')
})

test('file name uses the local date and time', () => {
  assert.equal(clipFileName('video/mp4', new Date(2026, 11, 8, 7, 5)), 'frenzel-mirror-20261208-0705.mp4')
})

test('recording timer stops at the limit and never goes negative', () => {
  assert.equal(MAX_CLIP_SECONDS, 30)
  assert.equal(secondsLeft(0, 0), 30)
  assert.equal(secondsLeft(0, 10_500), 20)
  assert.equal(secondsLeft(0, 30_000), 0)
  assert.equal(secondsLeft(0, 99_000), 0)
})

test('camera failures map to a message, each of which exists', () => {
  assert.equal(cameraProblem({ name: 'NotAllowedError' }), 'denied')
  assert.equal(cameraProblem({ name: 'NotFoundError' }), 'unavailable')
  assert.equal(cameraProblem({ name: 'unavailable' }), 'unavailable')
  assert.equal(cameraProblem({ name: 'NotReadableError' }), 'busy')
  assert.equal(cameraProblem(undefined), 'busy')
  for (const k of ['denied', 'unavailable', 'busy']) assert.ok(mirror.permission[k].length > 20, k)
  assert.match(mirror.permission.denied + mirror.permission.unavailable, /다른 연습은 모두 그대로/, 'denial does not block the rest of the app')
})

test('mirror text explains, never judges whether the ear opened', () => {
  assert.match(mirror.notice, /귀가 열렸는지 알 수 없어요/)
  assert.match(mirror.permission.body, /마이크 권한은 묻지 않아요/)
  assert.match(mirror.result.kept, /떠나면 지워져요/)
  const all = JSON.stringify(mirror)
  for (const bad of [/성공/, /실패/, /정답/, /합격/, /열렸어요/, /판정/]) assert.ok(!bad.test(all), String(bad))
  for (const h of mirror.hints) assert.ok(h.label && h.look && h.why, h.id)
})
