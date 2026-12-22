import { createApp } from 'vue'
import { loadDb, db } from './stores/db.js'
import './styles/tokens.css'
import './styles/app.css'

// Saved data is loaded before the stores and screens are imported, so they start from what the device kept.
loadDb().then(async () => {
  const [{ default: App }, { default: router }] = await Promise.all([import('./App.vue'), import('./router/index.js')])
  createApp(App).use(router).mount('#app')
  // Housekeeping that must never block the app: drop a mirror clip left in the cache, keep the reminder scheduled.
  const [{ clearClipCache }, { applyReminder, onReminderTap }] = await Promise.all([import('./services/camera.js'), import('./services/reminder.js')])
  clearClipCache()
  onReminderTap(path => router.push(path))
  if (db.settings.reminder.enabled) applyReminder(db.settings.reminder).catch(() => {})
  // Live update (store app only): applied at once only on the home screen with no unfinished breath-hold.
  const [{ loadVersion }, { startLiveUpdate, safeToApply }] = await Promise.all([import('./stores/update.js'), import('./services/liveUpdate.js')])
  const own = import.meta.env.DEV ? null : await loadVersion() // development builds have no version file
  startLiveUpdate(own, () => safeToApply({ path: router.currentRoute.value.path, activeSession: !!db.breath.active }))
})
