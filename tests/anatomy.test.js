// Every anatomy scene must point at drawing layers that exist, and every value it sets must change the drawing.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import scenes from '../src/data/anatomy-scenes.json' with { type: 'json' }
import labels from '../src/data/anatomy-labels.json' with { type: 'json' }
import { resolveScene, layerVisible, placeAt, svgLayers, STATE_VALUES, TONGUE_LOCKS, DEFAULT_STATE } from '../src/utils/anatomy.js'

const files = { section: 'anatomy.svg', compare: 'anatomy-compare.svg', depth: 'anatomy-depth.svg', poses: 'anatomy-poses.svg', signals: 'anatomy-signals.svg' }
const svg = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, readFileSync(new URL(`../src/assets/${f}`, import.meta.url), 'utf8')]))
const layers = Object.fromEntries(Object.entries(svg).map(([k, s]) => [k, svgLayers(s)]))
// Values drawn as the absence of something (nothing pinched, no arrow, no inset).
const ABSENT = { nose: 'open', flow: 'none', trapped: 'none', pressure: 'off', inset: 'none', ear: 'rest' }
const reflects = (figure, key, state) => layers[figure].some(expr => expr.split('&').some(c => c.startsWith(key + '=')) && layerVisible(expr, state))

test('every scene uses a known figure', () => {
  for (const [id, scene] of Object.entries(scenes)) assert.ok(svg[scene.figure || 'section'], `${id}: unknown figure ${scene.figure}`)
})

test('every scene sets only known state keys and values', () => {
  const meta = new Set(['title', 'caption', 'labels', 'figure', 'pose'])
  for (const [id, scene] of Object.entries(scenes)) {
    for (const [key, value] of Object.entries(scene)) {
      if (meta.has(key) || key === 'trapped' || key === 'pressure') continue
      assert.ok(key in DEFAULT_STATE, `${id}: unknown key ${key}`)
      const allowed = key === 'tongue' ? [...STATE_VALUES.tongue, 'chosen'] : STATE_VALUES[key]
      assert.ok(allowed?.includes(value), `${id}: ${key}=${value} is not a drawable value`)
    }
    assert.ok(scene.title && scene.caption, `${id}: needs a title and a one-line caption`)
  }
})

test('every value a section scene sets is reflected by a visible layer', () => {
  for (const [id, scene] of Object.entries(scenes)) {
    if ((scene.figure || 'section') !== 'section') continue
    for (const tongue of TONGUE_LOCKS) {
      const state = resolveScene(scene, { tongue })
      for (const key of Object.keys(STATE_VALUES)) {
        if (ABSENT[key] === state[key]) continue
        assert.ok(reflects('section', key, state), `${id} (tongue ${tongue}): ${key}=${state[key]} has no visible layer`)
      }
    }
  }
})

test('every single-part value has its own drawing', () => {
  for (const [key, values] of Object.entries(STATE_VALUES)) {
    for (const value of values) {
      if (ABSENT[key] === value) continue
      const state = { ...DEFAULT_STATE, [key]: value, ...(key === 'trapped' && value !== 'none' ? { tongue: value } : {}) }
      assert.ok(reflects('section', key, state), `${key}=${value} has no layer in anatomy.svg`)
    }
  }
})

test('pose scenes show exactly one pose layer', () => {
  for (const [id, scene] of Object.entries(scenes).filter(([, s]) => s.figure === 'poses')) {
    const state = resolveScene(scene)
    assert.equal(layers.poses.filter(e => layerVisible(e, state)).length, 1, id)
  }
})

test('tongue "chosen" follows the saved tongue position, including the trapped air', () => {
  for (const tongue of TONGUE_LOCKS) {
    const state = resolveScene(scenes['sequence-3'], { tongue })
    assert.equal(state.tongue, tongue)
    assert.equal(state.trapped, tongue)
  }
  assert.equal(resolveScene(scenes['sequence-3'], { tongue: 'nonsense' }).tongue, 't')
})

test('the four Frenzel sequence scenes build up in order', () => {
  const s = [1, 2, 3, 4].map(n => resolveScene(scenes[`sequence-${n}`], { tongue: 'k' }))
  assert.deepEqual([s[0].nose, s[0].glottis, s[0].tongue], ['plugged', 'closed', 'rest'])
  assert.deepEqual([s[1].tongue, s[1].trapped], ['k', 'k'])
  assert.deepEqual([s[2].root, s[2].larynx, s[2].pressure], ['up', 'up', 'on'])
  assert.deepEqual([s[3].flow, s[3].ear], ['ear', 'pushed'])
})

test('every label exists, has text and resolves to a position for its scene', () => {
  for (const [id, scene] of Object.entries(scenes)) {
    for (const tongue of TONGUE_LOCKS) {
      const state = resolveScene(scene, { tongue })
      for (const labelId of scene.labels || []) {
        const label = labels[labelId]
        assert.ok(label?.text, `${id}: label ${labelId} missing`)
        const at = placeAt(label.pin, state)
        assert.ok(Array.isArray(at) && at.length === 2, `${id}: label ${labelId} has no position for this state`)
        if (label.to) assert.ok(Array.isArray(placeAt(label.to, state)), `${id}: label ${labelId} has no leader end`)
      }
    }
  }
})

test('labels use plain words first and never say the epiglottis closes the airway', () => {
  for (const label of Object.values(labels)) {
    const m = label.text.match(/^([^(]+)\(([^)]+)\)$/)
    if (m) assert.ok(/[가-힣]/.test(m[1]), `${label.text}: plain word should come first`)
  }
  const all = JSON.stringify(scenes) + JSON.stringify(labels)
  assert.doesNotMatch(all, /후두개[를가]?\s*(닫|막)/)
})

test('every drawing colour can follow the theme (no fixed colours outside fallbacks)', () => {
  for (const [figure, s] of Object.entries(svg)) {
    const fixed = s.replace(/var\(--[a-z-]+,#[0-9a-f]{3,6}\)/gi, '').match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) || []
    assert.deepEqual(fixed, [], `${figure} has colours that ignore the light theme`)
  }
})

// Each part is drawn by exactly one shape at a time: a missing or doubled shape means a broken state.
const shapes = [...svg.section.matchAll(/<[a-z]+\s[^>]*>/g)].map(m => ({ id: m[0].match(/\sid="([^"]+)"/)?.[1], expr: m[0].match(/data-show="([^"]+)"/)?.[1]?.replace(/&amp;/g, '&') })).filter(s => s.id && s.expr)
const PARTS = { tongue: /^tongue-(rest|t|k|back)(-up)?$/, soft: /^soft-/, larynx: /^larynx-(rest|up)$/, eardrum: /^eardrum-/, adams: /^adams-/ }
test('every scene shows exactly one shape for tongue, soft palate, larynx and eardrum', () => {
  for (const [part, pattern] of Object.entries(PARTS)) assert.ok(shapes.some(s => pattern.test(s.id)), `no ${part} shapes found`)
  for (const [id, scene] of Object.entries(scenes)) {
    if ((scene.figure || 'section') !== 'section') continue
    for (const tongue of TONGUE_LOCKS) {
      const state = resolveScene(scene, { tongue })
      for (const [part, pattern] of Object.entries(PARTS)) {
        const shown = shapes.filter(s => pattern.test(s.id) && layerVisible(s.expr, state)).map(s => s.id)
        assert.equal(shown.length, 1, `${id} (tongue ${tongue}): ${part} shows [${shown}]`)
      }
    }
  }
  // Every combination a learner can reach in the preview also has one tongue shape.
  for (const t of STATE_VALUES.tongue) for (const root of STATE_VALUES.root) {
    assert.equal(shapes.filter(s => PARTS.tongue.test(s.id) && layerVisible(s.expr, { ...DEFAULT_STATE, tongue: t, root })).length, 1, `${t}/${root}`)
  }
})
