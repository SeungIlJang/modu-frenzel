// Over-the-air update of the web bundle inside the store app. Approach and plugin use from ai-human-scanner
// (src/services/liveUpdate.js): @capgo/capacitor-updater with autoUpdate off, files on GitHub Pages, no server.
// Only screen code and data change this way; permissions, plugins and the app icon need a store update.
import { Capacitor } from '@capacitor/core'
import { CapacitorUpdater as updater } from '@capgo/capacitor-updater'
import { update } from '../stores/update.js'
import { safeToApply, updateDecision } from '../domain/liveUpdate.js'

const wait = ms => new Promise(r => setTimeout(r, ms))
const readLatest = () => fetch(`${__SITE_URL__}ota/latest.json`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null)

/** `own`: the running bundle's ota-version.json. `idle()`: true when a reload would interrupt nothing. */
export async function startLiveUpdate(own, idle) {
  if (!Capacitor.isNativePlatform()) return
  try {
    // Must come first on every launch, or the plugin rolls a new bundle back as broken.
    await updater.notifyAppReady()
    update.status = 'checking'
    updater.current().then(info => { update.native = info?.native ?? null }).catch(() => {})
    const latest = await readLatest()
    const decision = updateDecision(own, latest)
    if (!decision.update) {
      update.status = decision.reason === 'same' ? 'current' : 'blocked'
      update.error = decision.reason === 'same' ? '' : decision.reason
      return
    }
    update.status = 'downloading'
    const progress = await updater.addListener('download', e => { update.percent = e?.percent ?? null })
    // The plugin checks the zip against this SHA-256 before unpacking it.
    const bundle = await updater.download({ url: latest.url, version: latest.version, checksum: latest.checksum })
    progress?.remove?.()
    if (idle()) {
      update.status = 'applying'
      await wait(1200)
      // set() swaps the bundle and reloads the app; nothing after it runs.
      if (idle()) return await updater.set({ id: bundle.id })
    }
    await updater.next({ id: bundle.id })
    update.status = 'ready'
  } catch (e) {
    update.status = 'failed'
    update.error = String(e?.message ?? e).slice(0, 140)
  }
}

export { safeToApply }
