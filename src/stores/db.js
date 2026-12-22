// The one saved object (src/domain/storage.js) as reactive state, kept on the device with @capacitor/preferences
// (localStorage on the web). Nothing leaves the device. loadDb() must finish before any other store module is
// imported (see main.js), because those modules hold references to nested objects of `db`.
import { reactive, ref, watch } from 'vue'
import { Preferences } from '@capacitor/preferences'
import { readSaved, serialize, emptyData } from '../domain/storage.js'

export const STORAGE_KEY = 'modu-frenzel'
export const db = reactive(emptyData())
export const storageState = ref({ loaded: false, tooNew: false, error: null })

let timer = null
let dirty = false

export async function saveNow() {
  clearTimeout(timer)
  if (!dirty || storageState.value.tooNew) return
  dirty = false
  try {
    await Preferences.set({ key: STORAGE_KEY, value: serialize(db) })
  } catch (e) {
    dirty = true
    storageState.value = { ...storageState.value, error: String(e) }
  }
}

export async function loadDb() {
  let raw = null
  try { raw = (await Preferences.get({ key: STORAGE_KEY })).value } catch (e) { storageState.value.error = String(e) }
  const r = readSaved(raw)
  Object.assign(db, r.data)
  storageState.value = { loaded: true, tooNew: r.tooNew, error: storageState.value.error }
  if (r.upgraded) { dirty = true; await saveNow() }
  watch(db, () => { dirty = true; clearTimeout(timer); timer = setTimeout(saveNow, 300) }, { deep: true })
  // Write at once when the app goes away, so a closed app keeps the last state.
  const flush = () => { if (document.visibilityState === 'hidden') saveNow() }
  document.addEventListener('visibilitychange', flush)
  window.addEventListener('pagehide', () => saveNow())
}

/** Deletes everything this app saved (settings → "기록 모두 지우기"). */
export async function resetDb() {
  await Preferences.remove({ key: STORAGE_KEY })
  Object.assign(db, emptyData())
  dirty = false
  clearTimeout(timer)
}
