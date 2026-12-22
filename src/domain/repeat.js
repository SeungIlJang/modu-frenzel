// Frenzel repetition: a beat counter driven by timestamps (like the breath engine) and the daily log rules.
import { localDate } from '../utils/date.js'

/**
 * Auto mode counts one repetition per beat; tap mode counts the user's taps. Pause stops the beat clock.
 * Status: 'ready' → 'running' ⇄ 'paused' → 'done'.
 */
export function createRepeatCounter({ tempoSeconds, goal, mode = 'auto', now = () => Date.now() }) {
  const beat = tempoSeconds * 1000
  let status = 'ready', accumulated = 0, resumedAt = null, taps = 0
  const active = (t = now()) => accumulated + (status === 'running' ? t - resumedAt : 0)
  const autoCount = () => Math.min(goal, Math.floor(active() / beat))
  const api = {
    start() { if (status !== 'ready') return false; status = 'running'; resumedAt = now(); return true },
    pause() { if (status !== 'running') return false; accumulated = active(); status = 'paused'; return true },
    resume() { if (status !== 'paused') return false; resumedAt = now(); status = 'running'; return true },
    finish() { if (status === 'running') accumulated = active(); status = 'done' },
    tap() {
      if (mode !== 'tap' || status !== 'running') return false
      taps++
      return true
    },
    count() { return mode === 'auto' ? autoCount() : taps },
    /** Phase of the current beat 0..1, for the tempo circle. */
    phase() { return (active() % beat) / beat },
    goalReached() { return api.count() >= goal },
    status: () => status,
    /** Upcoming tick cues (auto mode) as wall-clock times, so the native guide can keep the beat with the screen off. */
    schedule() {
      if (mode !== 'auto' || status !== 'running') return []
      const t = now(), done = Math.floor(active(t) / beat), base = t - active(t)
      const out = []
      for (let n = done + 1; n <= goal; n++) out.push({ at: base + n * beat, cue: n === goal ? 'finish' : 'tick', round: n })
      return out
    },
  }
  return api
}

/** Sum of repetitions on a local date. log: [{date:'YYYY-MM-DD', count, posture, tempo, mode}] */
export const countOn = (log, date) => log.filter(e => e.date === date).reduce((n, e) => n + e.count, 0)
export const totalCount = (log, base = 0) => base + log.reduce((n, e) => n + e.count, 0)

/** True when today's count (including the running session) reaches the daily rest point. */
export const shouldRest = (todayCount, rules) => todayCount >= rules.dailyRestAt

export function logEntry({ count, posture, tempo, mode }, date = localDate()) {
  return { date, count, posture, tempo, mode }
}
