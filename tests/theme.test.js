// Training screens are dark in both themes: their colours must be the dark ones, or text disappears in light mode.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')
const colours = selector => {
  const at = css.indexOf(selector + '{')
  assert.ok(at >= 0, `${selector} missing`)
  return Object.fromEntries([...css.slice(at, css.indexOf('}', at)).matchAll(/(--[\w-]+):(#[0-9a-f]+)/g)].map(m => [m[1], m[2]]))
}

test('in the light theme a training screen restores every colour the light theme changes', () => {
  const dark = colours(':root'), light = colours(':root[data-theme=light]'), session = colours(':root[data-theme=light] .session')
  for (const name of Object.keys(light)) assert.equal(session[name], dark[name], name)
})
