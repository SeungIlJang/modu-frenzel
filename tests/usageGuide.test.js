// The usage guide names buttons and screens; these checks keep it from drifting away from the app.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import guide from '../src/data/guide.json' with { type: 'json' }

const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const dir = d => readdirSync(new URL(`../src/${d}`, import.meta.url)).map(f => `${d}/${f}`)
const app = [...dir('views').filter(f => !f.endsWith('GuideView.vue')), ...dir('components'), 'App.vue', ...dir('data').filter(f => !f.endsWith('/guide.json')), 'domain/liveUpdate.js'].map(read).join('\n')
const texts = [guide.lead, ...guide.order.steps, guide.safety, ...guide.faq.items.flatMap(f => [f.q, f.a]),
  ...guide.sections.flatMap(s => [s.intro, ...s.steps.flatMap(x => [x.t, x.d]), ...(s.tips || [])])]

test('every "open" button of the guide leads to a real screen', () => {
  const router = read('router/index.js')
  for (const s of guide.sections) if (s.to) assert.ok(router.includes(`['${s.to}',`), `${s.id}: no route ${s.to}`)
})

test('every number placeholder is one the guide screen fills', () => {
  const known = [...read('views/GuideView.vue').match(/const values=\{([^}]+)\}/)[1].matchAll(/(\w+):/g)].map(m => m[1])
  for (const t of texts) for (const [, key] of t.matchAll(/\{(\w+)\}/g)) assert.ok(known.includes(key), `unknown placeholder {${key}}`)
})

test('every quoted button or label exists in the app', () => {
  for (const t of texts) {
    for (const [, name] of t.matchAll(/'([^']+)'/g)) {
      if (/\bN/.test(name)) continue // "N단계 이어 하기": the number is filled in on the screen
      assert.ok(app.includes(name), `'${name}' is not on any screen`)
    }
  }
})
