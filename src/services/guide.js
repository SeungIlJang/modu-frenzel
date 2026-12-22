// Session guide facade: plays the engine's cue schedule by voice, tone and vibration.
// - Native (Android/iOS): hands the whole schedule to the SessionGuide plugin, which keeps playing with the screen off.
// - Web and the "dim" mode: plays cues from JS while the screen is kept on (keep-awake) and darkened.
// See docs/GUIDE_AUDIO.md for the platform behaviour and its limits.
import { Capacitor } from '@capacitor/core'
import { KeepAwake } from '@capacitor-community/keep-awake'
import catalog from '../data/guide-cues.json'
import { cueOutput, screenMode } from '../domain/guideCues.js'
import { guideSettings } from '../stores/settings.js'
import { SessionGuide, hasNativeGuide } from '../plugins/sessionGuide.js'

const STALE_MS = 1500 // web: cues this late (timers throttled) are skipped, except the newest one
const base = import.meta.env.BASE_URL || '/'

// ---- web audio -------------------------------------------------------------------------------------------------
let ctx = null
const buffers = new Map() // path → AudioBuffer | null (missing)
let ambientNode = null

function audio() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext
    ctx = AC ? new AC() : null
  }
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}
async function load(path) {
  if (buffers.has(path)) return buffers.get(path)
  let buf = null
  try {
    const res = await fetch(base + path)
    if (res.ok && audio()) buf = await ctx.decodeAudioData(await res.arrayBuffer())
  } catch { buf = null }
  buffers.set(path, buf)
  return buf
}
function play(buf, { loop = false, gain = 1 } = {}) {
  if (!buf || !audio()) return null
  const src = ctx.createBufferSource()
  const g = ctx.createGain()
  g.gain.value = gain
  src.buffer = buf
  src.loop = loop
  src.connect(g).connect(ctx.destination)
  src.start()
  return src
}
// public/audio/voice/index.json lists the voice files that exist (written by scripts/build-voice.py), so the web
// player never requests a file that is not there. Until it loads, cues fall back to tones.
let voices = new Set()
let voicesLoading = null
function loadVoiceIndex() {
  voicesLoading ??= fetch(base + 'audio/voice/index.json').then(r => (r.ok ? r.json() : [])).catch(() => []).then(list => { voices = new Set(list) })
  return voicesLoading
}
const voiceKnown = id => voices.has(id)

async function preload() {
  await loadVoiceIndex()
  const paths = [...catalog.tones.map(t => `audio/tones/${t}.wav`), ...[...voices].map(id => `audio/voice/${id}.wav`)]
  await Promise.all(paths.map(load))
}

function vibrateWeb(pattern) {
  const n = globalThis.navigator
  if (pattern && n?.userActivation?.hasBeenActive !== false) n?.vibrate?.(pattern)
}

// ---- facade ----------------------------------------------------------------------------------------------------
/** What the next session will do with the screen, for the start screen notice. */
export function sessionScreenMode() {
  return screenMode({ native: hasNativeGuide(), platform: Capacitor.getPlatform(), settings: guideSettings })
}

export function createGuide() {
  const native = hasNativeGuide()
  const mode = sessionScreenMode()
  let pending = []
  let timer = null
  let listener = null
  let active = false

  const nativeCues = schedule =>
    schedule.map(c => {
      const out = cueOutput(c.cue, catalog, guideSettings)
      const fallback = guideSettings.sound || guideSettings.voice ? `audio/tones/${catalog.cues[c.cue]?.tone}.wav` : null
      return { at: c.at, cue: c.cue, file: out?.file ?? null, fallback, vibrate: out?.vibrate ?? null }
    })

  const playWeb = playWebCue
  function flushWeb() {
    const now = Date.now()
    const due = pending.filter(c => c.at <= now)
    if (!due.length) return
    pending = pending.filter(c => c.at > now)
    const fresh = due.filter(c => now - c.at < STALE_MS)
    for (const c of fresh.length ? fresh : due.slice(-1)) playWeb(c.cue)
  }

  return {
    native,
    mode,
    /** Starts the guide. Call from a user gesture so web audio may start. */
    async begin(schedule, { onInterrupt } = {}) {
      active = true
      if (mode === 'dim') KeepAwake.keepAwake().catch(() => {})
      if (native) {
        listener = await SessionGuide.addListener('interruption', e => onInterrupt?.(e))
        await SessionGuide.start({
          cues: nativeCues(schedule),
          ambient: guideSettings.ambient ? `${catalog.ambient}.wav` : null,
          keepGoingInBackground: mode === 'off-ok',
          title: '숨참기 안내 중',
        }).catch(() => {})
        return
      }
      audio()
      preload()
      if (guideSettings.ambient) load(`audio/${catalog.ambient}.wav`).then(b => { if (active && !ambientNode) ambientNode = play(b, { loop: true, gain: 0.6 }) })
      pending = schedule.slice()
      timer = setInterval(flushWeb, 200)
      flushWeb()
    },
    /** Replaces the upcoming cues (after resume or an ended hold). */
    update(schedule) {
      if (!active) return
      if (native) SessionGuide.update({ cues: nativeCues(schedule) }).catch(() => {})
      else { pending = schedule.slice(); flushWeb() }
    },
    /** Drops upcoming cues (paused). */
    clear() {
      if (native) SessionGuide.update({ cues: [] }).catch(() => {})
      pending = []
    },
    cueNow(id) {
      if (native) SessionGuide.cueNow(nativeCues([{ at: Date.now(), cue: id }])[0]).catch(() => {})
      else playWeb(id)
    },
    /** Interruptions the native side saw while JS was asleep, so none are missed. */
    async pendingInterruptions() {
      if (!native) return []
      const s = await SessionGuide.getState().catch(() => null)
      return s?.interruptions || []
    },
    async end() {
      active = false
      clearInterval(timer)
      pending = []
      try { ambientNode?.stop() } catch {}
      ambientNode = null
      if (mode === 'dim') KeepAwake.allowSleep().catch(() => {})
      if (native) {
        await SessionGuide.stop().catch(() => {})
        listener?.remove()
      }
    },
  }
}

// Plays one cue in the web view. A missing voice file falls back to the cue's tone.
function playWebCue(id) {
  loadVoiceIndex()
  const out = cueOutput(id, catalog, guideSettings, voiceKnown)
  if (!out) return
  audio()
  if (out.file) load(out.file).then(b => (b ? play(b) : out.voice && load(`audio/tones/${catalog.cues[id].tone}.wav`).then(t => play(t))))
  vibrateWeb(out.vibrate)
}

/** One-off cue outside a session (settings preview, repetition tempo). */
export function previewCue(id) {
  const out = cueOutput(id, catalog, guideSettings)
  if (!out) return
  if (hasNativeGuide()) SessionGuide.cueNow({ at: Date.now(), cue: id, file: out.file, fallback: `audio/tones/${catalog.cues[id].tone}.wav`, vibrate: out.vibrate }).catch(() => {})
  else playWebCue(id)
}
