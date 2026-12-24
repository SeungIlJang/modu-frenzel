// Live update: when the store app may take a new bundle, when it may reload, and the words for every outcome.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { safeToApply, updateBanner, updateDecision, updateNote, versionLabel } from '../src/domain/liveUpdate.js'

const own = { version: 'aaaa1111bbbb2222', nativeApi: 1 }
const latest = { version: 'cccc3333dddd4444', nativeApi: 1, url: 'https://example.test/ota/b.zip', checksum: 'ff' }

test('update only to a different, verified bundle for the same native shell', () => {
  assert.deepEqual(updateDecision(own, latest), { update: true, reason: 'newer' })
  assert.equal(updateDecision(own, { ...latest, version: own.version }).reason, 'same')
  assert.equal(updateDecision(own, { ...latest, checksum: '' }).reason, 'no-checksum')
  assert.equal(updateDecision(own, { ...latest, nativeApi: 2 }).reason, 'native-mismatch')
  assert.equal(updateDecision(own, null).reason, 'no-latest')
  assert.equal(updateDecision(null, latest).reason, 'no-own')
})

test('the app reloads for an update only on home with no unfinished breath-hold', () => {
  assert.equal(safeToApply({ path: '/', activeSession: false }), true)
  assert.equal(safeToApply({ path: '/', activeSession: true }), false)
  for (const path of ['/breath/live', '/repeat/live', '/mirror', '/mirror/result', '/breath/max-live']) assert.equal(safeToApply({ path, activeSession: false }), false, path)
})

test('every outcome has words', () => {
  for (const status of ['checking', 'current', 'downloading', 'applying', 'ready', 'failed']) assert.ok(updateNote({ status }), status)
  for (const error of ['no-own', 'no-latest', 'no-checksum', 'native-mismatch']) assert.ok(updateNote({ status: 'blocked', error }), error)
  assert.equal(updateNote({ status: 'downloading', percent: 41.6 }), '새 버전 받는 중… 42%')
  assert.equal(updateNote({ status: 'idle' }), '')
})

test('home banner: busy while working, a button when ready or failed, nothing when up to date', () => {
  assert.equal(updateBanner({ status: 'idle' }), null)
  assert.equal(updateBanner({ status: 'current' }), null)
  assert.equal(updateBanner({ status: 'downloading', percent: 40, latest: '0.2.3' }).title, '업데이트 중입니다')
  assert.match(updateBanner({ status: 'downloading', percent: 40, latest: '0.2.3' }).detail, /40%.*0\.2\.3/)
  assert.equal(updateBanner({ status: 'applying' }).title, '업데이트 중입니다')
  assert.equal(updateBanner({ status: 'ready', latest: '0.2.3' }).action, 'apply')
  const failed = updateBanner({ status: 'failed', error: '받기: timeout' })
  assert.equal(failed.action, 'retry')
  assert.match(failed.detail, /받기: timeout/)
  assert.equal(updateBanner({ status: 'blocked', error: 'native-mismatch' }).action, null)
})

test('version label', () => {
  assert.equal(versionLabel({}), '')
  assert.match(versionLabel({ name: '0.2.0', version: '20f35b5ed4dec913' }), /^버전 0\.2\.0 \(20f35b5e\)$/)
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  assert.match(readFileSync('android/app/build.gradle', 'utf8'), new RegExp(`versionName "${pkg.version.replaceAll('.', '\\.')}"`), 'the Android app version matches package.json')
  assert.match(versionLabel({ version: '20f35b5ed4dec913', built: '2026-12-18T08:25:07Z', native: '1.0' }), /^버전 20f35b5e · 12월 18일 \d\d:\d\d 빌드 · 앱 1\.0$/)
})

test('native compatibility number and site address are set; updater never updates on its own', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  assert.ok(Number.isInteger(pkg.liveUpdate.nativeApi))
  assert.match(pkg.homepage, /^https:\/\/.+\/$/)
  assert.match(readFileSync('capacitor.config.ts', 'utf8'), /CapacitorUpdater: \{ autoUpdate: false, statsUrl: '', channelUrl: '' \}/, 'no automatic updates, and nothing reported to the plugin maker')
})

test('development previews are registered only in development builds', () => {
  assert.match(readFileSync('src/router/index.js', 'utf8'), /const devRoutes=import\.meta\.env\.DEV\?/)
})

test('privacy policy says records and video stay on the device', () => {
  const html = readFileSync('public/privacy.html', 'utf8')
  for (const must of [/기기 밖으로 나가지 않습니다/, /마이크 권한을 묻지 않습니다/, /기록 모두 지우기/, /켤 때만 요청합니다/, /의학적 조언이 아닙니다/]) assert.match(html, must)
})
