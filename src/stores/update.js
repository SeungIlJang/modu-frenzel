// Which bundle is running and where the store app's live update stands (shown in settings; on home while it works).
// status: 'idle' (website, or not started) | 'checking' | 'current' | 'downloading' | 'applying' | 'ready' | 'blocked' | 'failed'
import { reactive } from 'vue'

export const update = reactive({ status: 'idle', percent: null, name: null, version: null, built: null, native: null, bundle: null, latest: null, bundleId: null, step: '', readyError: '', error: '' })

/** Reads the running bundle's own version file (written by vite.config.js into every production build). */
export async function loadVersion() {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}ota-version.json`, { cache: 'no-store' })
    if (!r.ok) return null
    const own = await r.json()
    update.name = own.name ?? null
    update.version = own.version ?? null
    update.built = own.built ?? null
    return own
  } catch {
    return null
  }
}
