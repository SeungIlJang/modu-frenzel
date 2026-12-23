// Over-the-air update of the web bundle inside the store app. Approach and plugin use from ai-human-scanner
// (src/services/liveUpdate.js): @capgo/capacitor-updater with autoUpdate off, files on GitHub Pages, no server.
// Only screen code and data change this way; permissions, plugins and the app icon need a store update.
import { Capacitor } from '@capacitor/core'
import { CapacitorUpdater as updater } from '@capgo/capacitor-updater'
import { update } from '../stores/update.js'
import { safeToApply, updateDecision } from '../domain/liveUpdate.js'

const wait = ms => new Promise(r => setTimeout(r, ms))
const text = e => String(e?.message ?? e ?? '').slice(0, 160)
let own = null
let idle = () => false
let busy = false

// Each step names itself, so a failure on a phone says where it stopped without a debugger.
async function step(name, run) {
  update.step = name
  try {
    return await run()
  } catch (e) {
    throw new Error(`${name}: ${text(e)}`)
  }
}

async function readLatest() {
  const r = await fetch(`${__SITE_URL__}ota/latest.json?t=${Date.now()}`, { cache: 'no-store' })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

async function run() {
  if (busy || !Capacitor.isNativePlatform()) return
  busy = true
  update.error = ''
  update.percent = null
  let progress
  try {
    update.status = 'checking'
    const latest = await step('버전 확인', readLatest)
    update.latest = latest?.name ?? latest?.version?.slice(0, 8) ?? null
    const decision = updateDecision(own, latest)
    if (!decision.update) {
      update.status = decision.reason === 'same' ? 'current' : 'blocked'
      update.error = decision.reason === 'same' ? '' : decision.reason
      return
    }
    update.status = 'downloading'
    progress = await updater.addListener('download', e => { update.percent = e?.percent ?? null }).catch(() => null)
    // The plugin checks the zip against this SHA-256 before unpacking it.
    const bundle = await step('받기', () => updater.download({ url: latest.url, version: latest.version, checksum: latest.checksum }))
    update.bundleId = bundle.id
    if (idle()) {
      update.status = 'applying'
      await wait(1200)
      // set() swaps the bundle and reloads the app; nothing after it runs.
      if (idle()) return await step('적용', () => updater.set({ id: bundle.id }))
    }
    await step('다음 실행에 예약', () => updater.next({ id: bundle.id }))
    update.status = 'ready'
  } catch (e) {
    update.status = 'failed'
    update.error = text(e)
  } finally {
    progress?.remove?.()
    busy = false
  }
}

/** `ownVersion`: the running bundle's ota-version.json. `isIdle()`: true when a reload would interrupt nothing. */
export async function startLiveUpdate(ownVersion, isIdle) {
  if (!Capacitor.isNativePlatform()) return
  own = ownVersion
  idle = isIdle
  // Must come first on every launch, or the plugin rolls a new bundle back as broken.
  await updater.notifyAppReady().catch(e => { update.readyError = text(e) })
  const info = await updater.current().catch(() => null)
  update.native = info?.native ?? null
  update.bundle = info?.bundle?.version ?? null
  // A downloaded bundle that lost its version file is still known to the plugin by the version it was fetched as,
  // so it can move on to the next one instead of staying stuck.
  if (!own?.version && update.bundle && update.bundle !== 'builtin') own = { version: update.bundle, nativeApi: __NATIVE_API__ }
  await run()
}

/** The "다시 확인" button. */
export const checkNow = () => run()

/** The "지금 적용" button: swaps to the downloaded bundle and reloads the app. */
export async function applyNow() {
  if (!update.bundleId) return
  update.status = 'applying'
  try {
    await updater.set({ id: update.bundleId })
  } catch (e) {
    update.status = 'failed'
    update.error = `적용: ${text(e)}`
  }
}

export { safeToApply }
