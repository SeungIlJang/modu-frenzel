// Saved data format. Everything the app keeps lives in one object: {schemaVersion, data}.
// Older saved objects are upgraded step by step through MIGRATIONS; data from a newer app version is kept untouched
// (never overwritten) and the app starts read-only on a fresh copy, so a downgrade cannot destroy records.

export const SCHEMA_VERSION = 1

export function emptyData() {
  return {
    onboarded: false,
    safetyAcceptedAt: null, // local date of the first-run safety confirmation
    settings: {
      theme: 'dark',
      reduceMotion: false,
      guide: { voice: true, sound: true, vibrate: true, ambient: true, screen: 'auto' },
      reminder: { enabled: false, hour: 21, minute: 0 },
    },
    frenzel: {
      progress: { level: 'first', unlocked: 0, tongue: null, tests: { exhale: false, belly: false, head: false }, passedAt: null },
      repeatLog: [], // [{date, count, posture, tempo, mode}]
      repeatSetup: { goal: 20, tempo: 'normal', posture: 'sit', mode: 'auto', mix: false, parts: [{ tempo: 'fast', count: 10 }, { tempo: 'slow', count: 10 }] }, // parts: tempo per stretch, used when mix is on
    },
    breath: {
      maxRecords: [], // [{date, seconds, measured}] newest last; the current max is the last one
      edits: { co2: {}, o2: {} },
      sessions: [], // [{date, kind, totalRounds, completedRounds, stoppedEarly, holds, contractions, startedAt, endedAt}]
      active: null, // unfinished session: {kind, plan, title, engine, savedAt}
    },
  }
}

/**
 * Upgrades from version n to n+1. Index 0 upgrades version 0 (the unversioned shape some builds may have
 * written) to version 1. Add a function here, and raise SCHEMA_VERSION, for every format change.
 */
export const MIGRATIONS = [
  data => ({ ...emptyData(), ...(data || {}) }),
]

// Fills keys that a saved object is missing (e.g. a setting added later) without touching saved values.
function fillDefaults(target, defaults) {
  if (Array.isArray(defaults) || defaults === null || typeof defaults !== 'object') return target === undefined ? defaults : target
  const out = { ...(target && typeof target === 'object' && !Array.isArray(target) ? target : {}) }
  for (const [k, v] of Object.entries(defaults)) out[k] = fillDefaults(out[k], v)
  return out
}

/**
 * Reads whatever was saved. Returns {data, version, upgraded, tooNew}.
 * - nothing saved / unreadable → fresh data
 * - older version → migrated
 * - newer version → tooNew: the caller must not save over it
 */
export function readSaved(raw) {
  let parsed = null
  try { parsed = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { parsed = null }
  if (!parsed || typeof parsed !== 'object') return { data: emptyData(), version: SCHEMA_VERSION, upgraded: false, tooNew: false, fresh: true }
  const version = Number.isInteger(parsed.schemaVersion) ? parsed.schemaVersion : 0
  if (version > SCHEMA_VERSION) return { data: emptyData(), version, upgraded: false, tooNew: true, fresh: false }
  let data = version === 0 ? parsed.data ?? parsed : parsed.data
  for (let v = version; v < SCHEMA_VERSION; v++) data = MIGRATIONS[v](data)
  return { data: fillDefaults(data, emptyData()), version, upgraded: version < SCHEMA_VERSION, tooNew: false, fresh: false }
}

export const serialize = data => JSON.stringify({ schemaVersion: SCHEMA_VERSION, data })
