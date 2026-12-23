// The published bundle must carry its own version file: without it the updated app cannot check for the next update.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

test('the bundle zip keeps ota-version.json and leaves the ota folder out', () => {
  const dir = mkdtempSync(join(tmpdir(), 'frenzel-ota-test-'))
  try {
    mkdirSync(join(dir, 'ota'))
    mkdirSync(join(dir, 'assets'))
    writeFileSync(join(dir, 'index.html'), '<!doctype html>')
    writeFileSync(join(dir, 'assets', 'app.js'), '1')
    writeFileSync(join(dir, 'ota', 'bundle-old.zip'), 'old')
    writeFileSync(join(dir, 'ota-version.json'), JSON.stringify({ name: '9.9.9', version: 'aaaa1111bbbb2222', nativeApi: 1 }))
    execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/ota-publish.mjs', import.meta.url)), dir], { env: { ...process.env, SITE_URL: 'https://example.test/app' }, stdio: 'pipe' })
    const latest = JSON.parse(readFileSync(join(dir, 'ota', 'latest.json'), 'utf8'))
    assert.equal(latest.url, 'https://example.test/app/ota/bundle-aaaa1111bbbb2222.zip')
    const zip = join(dir, 'ota', 'bundle-aaaa1111bbbb2222.zip')
    const list = process.platform === 'win32' ? execFileSync('C:/Windows/System32/tar.exe', ['-tf', zip]) : execFileSync('unzip', ['-Z1', zip])
    const names = String(list).split(/\r?\n/).map(n => n.replace(/^\.\//, '')).filter(Boolean)
    assert.ok(names.includes('ota-version.json'))
    assert.ok(names.includes('index.html'))
    assert.ok(names.includes('assets/app.js'))
    assert.ok(!names.some(n => n.startsWith('ota/')))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
