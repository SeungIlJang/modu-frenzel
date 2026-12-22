// Return values have the keys docs/DATA_SHAPE.md promises (top-level keys; "?" marks optional ones).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import rules from '../src/data/table-rules.json' with { type: 'json' }
import { buildTable } from '../src/domain/tables.js'
import { buildSegments, createBreathEngine } from '../src/domain/breathEngine.js'
import { displayState } from '../src/utils/breath.js'
import { logEntry } from '../src/domain/repeat.js'
import { emptyData } from '../src/domain/storage.js'
import { sessionSummary } from '../src/domain/records.js'
import mirrorHints from '../src/data/mirror-hints.json' with { type: 'json' }

const doc = readFileSync(new URL('../docs/DATA_SHAPE.md', import.meta.url), 'utf8')

// Top-level keys of the first `{...}` or `[{...}]` in the table row named `name`.
function documented(name) {
  const row = doc.split('\n').find(l => l.startsWith(`| ${name} |`))
  assert.ok(row, `row "${name}" in DATA_SHAPE.md`)
  let s = row.split('`')[1].replace(/\([^()]*\)/g, '').replace(/^\[|\]$/g, '')
  const keys = { required: [], optional: [] }
  let depth = 0, cur = ''
  const flush = () => { const m = cur.match(/^\s*(\w+)(\??)/); if (m) (m[2] || cur.trim().endsWith('?') ? keys.optional : keys.required).push(m[1]); cur = '' }
  for (const ch of s) {
    if ('{['.includes(ch)) { depth++; if (depth === 1) continue }
    if ('}]'.includes(ch)) { depth--; if (depth === 0) { flush(); continue } }
    if (ch === ',' && depth === 1) { flush(); continue }
    if (depth >= 1) cur += ch
  }
  return keys
}

function check(name, obj) {
  const { required, optional } = documented(name)
  const actual = Object.keys(obj)
  for (const k of required) assert.ok(actual.includes(k), `${name}: missing ${k}`)
  for (const k of actual) assert.ok(required.includes(k) || optional.includes(k), `${name}: undocumented ${k}`)
}

function engine() {
  let t = 0
  const plan = buildTable('co2', 120, rules)
  const e = createBreathEngine({ kind: 'co2', segments: buildSegments(plan, rules), rules, now: () => t })
  e.start(); t += 200_000; e.markContraction(); t += 5_000
  return e
}

test('shapes match DATA_SHAPE.md', () => {
  const e = engine()
  const data = emptyData()
  check('저장 데이터', data)
  check('저장 설정', data.settings)
  check('저장 숨참기', data.breath)
  check('프렌젤 진행', data.frenzel.progress)
  check('안내 설정', data.settings.guide)
  check('숨참기 구간', buildSegments(buildTable('co2', 120, rules), rules)[0])
  check('엔진 현재 위치', e.snapshot())
  check('안내 시각표', e.schedule()[0])
  check('숨참기 표시 상태', displayState(e.snapshot(), 'CO₂'))
  check('반복 연습 기록', logEntry({ count: 10, posture: 'sit', tempo: 'normal', mode: 'auto' }, '2026-12-18'))
  check('숨참기 결과', e.result())
  check('알림 설정', data.settings.reminder)
  check('거울 안내', mirrorHints)
  check('숨참기 기록 요약', sessionSummary(e.result(), '2026-12-18'))
})
