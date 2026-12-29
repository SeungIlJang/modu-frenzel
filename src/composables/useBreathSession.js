// Runs one breath session on screen: drives the engine from a ticker, hands the cue schedule to the guide,
// and applies the interruption rule. Timing lives in the engine; this file only polls and forwards.
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { App } from '@capacitor/app'
import { createBreathEngine, buildSegments } from '../domain/breathEngine.js'
import { createGuide } from '../services/guide.js'

const TICK_MS = 200
const DIM_AFTER_MS = 10000 // dim mode: darken the screen after this long without a touch

const SAVE_EVERY_MS = 5000

/**
 * plan: the table (or {kind}) to run. options.onEnd(result, {leaving}); options.persist(state|null) keeps the
 * unfinished session in the saved data; options.restore continues a saved one (it comes back paused).
 */
export function useBreathSession(plan, rules, { onEnd, persist, restore } = {}) {
  const engine = createBreathEngine({ kind: plan.kind, segments: buildSegments(plan, rules), rules, restore: restore?.engine })
  const guide = createGuide()
  const snap = ref(engine.snapshot())
  const dim = ref(false)
  let timer = null
  let ended = false
  let leaving = false
  let lastTouch = Date.now()
  const seen = new Set() // native interruption timestamps already applied
  const subs = []

  let lastSave = 0
  function keep(force = false) {
    if (!persist || ended) return
    if (!force && Date.now() - lastSave < SAVE_EVERY_MS) return
    lastSave = Date.now()
    persist({ engine: engine.exportState(), savedAt: lastSave })
  }

  function refresh() {
    snap.value = engine.snapshot()
    keep()
    if (guide.mode === 'dim' && !dim.value && snap.value.status === 'running' && Date.now() - lastTouch > DIM_AFTER_MS) dim.value = true
    if (snap.value.status === 'finished') end()
  }

  function end() {
    if (ended) return
    ended = true
    clearInterval(timer)
    guide.end()
    persist?.(null)
    onEnd?.(engine.result(), { leaving })
  }

  // Applies an interruption. Native events carry the time they happened and whether the native side already
  // said "breathe" (it does so at once, even while JS is asleep).
  function interrupt(reason, at = null, breathePlayed = false) {
    const r = engine.interrupt(reason, at)
    guide.clear()
    if (r.breathe && !breathePlayed) guide.cueNow('breathe')
    else if (r.paused && !r.breathe && reason !== 'user') guide.cueNow('paused')
    dim.value = false
    refresh()
    keep(true)
  }
  function onNativeInterrupt(e) {
    if (seen.has(e.at)) return
    seen.add(e.at)
    interrupt(e.reason, e.at, e.breathePlayed)
  }
  async function catchUp() {
    for (const e of await guide.pendingInterruptions()) onNativeInterrupt(e)
    refresh()
  }

  const api = {
    snap,
    dim,
    engine,
    mode: guide.mode,
    start() {
      if (restore) {
        // The app was closed mid-session: treat the close as an interruption at the last saved moment.
        if (engine.snapshot().status === 'running') engine.interrupt('closed', restore.savedAt)
        guide.begin([], { onInterrupt: onNativeInterrupt })
        timer = setInterval(refresh, TICK_MS)
        refresh()
        keep(true)
        return
      }
      if (!engine.start()) return
      guide.begin(engine.schedule(), { onInterrupt: onNativeInterrupt })
      timer = setInterval(refresh, TICK_MS)
      refresh()
      keep(true)
    },
    /** Any touch wakes a dimmed screen. Returns true when the touch was used only to wake it. */
    touch() {
      lastTouch = Date.now()
      if (!dim.value) return false
      dim.value = false
      return true
    },
    contraction() {
      if (engine.markContraction()) {
        guide.cueNow('tick')
        refresh()
        keep(true)
      }
    },
    /** "이완완료" / "준비완료": ends the current stretch of the first prep and says what starts now. */
    skip() {
      const cue = engine.skipPrep()
      if (!cue) return
      lastTouch = Date.now()
      guide.cueNow(cue)
      // The opening cue was just played; only what lies ahead goes back on the schedule.
      guide.update(engine.schedule().filter(c => c.at > Date.now() + 50))
      refresh()
      keep(true)
    },
    endHold() {
      if (engine.endHold()) {
        guide.cueNow('breathe')
        guide.update(engine.schedule())
        refresh()
        keep(true)
      }
    },
    pause(reason = 'user') {
      interrupt(reason)
    },
    resume() {
      if (engine.resume()) {
        lastTouch = Date.now()
        guide.update(engine.schedule())
        refresh()
        keep(true)
      }
    },
    stop() {
      if (engine.stop().breathe) guide.cueNow('breathe')
      guide.clear()
      refresh()
      end()
    },
  }

  // With the screen allowed off, the native guide keeps going in the background, so hiding is not an interruption.
  // In dim mode (web, or iOS without the ambient sound) a hidden page cannot keep guiding, so it interrupts.
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      if (guide.mode === 'dim' && engine.snapshot().status === 'running') interrupt('hidden')
      keep(true)
    } else catchUp()
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onVisibility)
    if (guide.native) App.addListener('resume', catchUp).then(h => subs.push(h)).catch(() => {})
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', onVisibility)
    subs.forEach(h => h.remove())
    leaving = true
    if (!ended) api.stop() // leaving the screen ends the session; it never keeps running unseen
    clearInterval(timer)
  })

  return api
}
