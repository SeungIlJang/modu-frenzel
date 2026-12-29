// Frenzel repetition: a beat counter driven by timestamps (like the breath engine) and the daily log rules.
import { localDate } from '../utils/date.js'

/**
 * The stretches of one session: a single tempo for the whole goal, or (mix on) several stretches each with its own
 * tempo and count. Unknown tempos fall back to the normal one. → [{tempo, seconds, count}]
 */
export function planOf(setup, rules) {
  const one = (tempo, count) => {
    const id = rules.tempos[tempo] ? tempo : 'normal'
    return { tempo: id, seconds: rules.tempos[id].seconds, count }
  }
  const parts = setup.mix && Array.isArray(setup.parts) ? setup.parts.filter(p => p && p.count > 0).slice(0, rules.mix.maxParts) : []
  return parts.length ? parts.map(p => one(p.tempo, p.count)) : [one(setup.tempo, setup.goal)]
}
export const planTotal = plan => plan.reduce((n, p) => n + p.count, 0)
export const planSeconds = plan => plan.reduce((n, p) => n + p.count * p.seconds, 0)
/** Cuts a plan to `limit` repetitions (the daily rest point), dropping what lies beyond it. */
export function limitPlan(plan, limit) {
  const out = []
  let left = Math.max(0, limit)
  for (const p of plan) {
    if (left <= 0) break
    out.push({ ...p, count: Math.min(p.count, left) })
    left -= p.count
  }
  return out
}
/** Splits `done` repetitions over the plan in order, for the log: [{tempo, count}] with zero counts left out. */
export function splitDone(plan, done) {
  const out = []
  let left = done
  for (const p of plan) {
    const n = Math.min(p.count, left)
    if (n > 0) out.push({ tempo: p.tempo, count: n })
    left -= n
  }
  if (left > 0 && out.length) out[out.length - 1].count += left
  return out
}

/**
 * Auto mode counts one repetition per beat; tap mode counts the user's taps. Pause stops the beat clock.
 * `parts` ([{seconds, count}]) gives each stretch its own beat; without it one tempo runs to the goal.
 * Status: 'ready' → 'running' ⇄ 'paused' → 'done'.
 */
export function createRepeatCounter({ tempoSeconds, goal, parts, mode = 'auto', now = () => Date.now() }) {
  const plan = parts?.length ? parts : [{ seconds: tempoSeconds, count: goal }]
  // ends[n-1]: active time at which repetition n is counted. partOf[n-1]: the stretch it belongs to.
  const ends = [], partOf = []
  plan.forEach((p, i) => { for (let k = 0; k < p.count; k++) { ends.push((ends.at(-1) ?? 0) + p.seconds * 1000); partOf.push(i) } })
  goal = ends.length
  let status = 'ready', accumulated = 0, resumedAt = null, taps = 0
  const active = (t = now()) => accumulated + (status === 'running' ? t - resumedAt : 0)
  const doneAt = a => { let n = 0; while (n < goal && ends[n] <= a) n++; return n }
  const autoCount = () => doneAt(active())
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
    /** Index of the stretch the next repetition belongs to (the last one once the goal is reached). */
    part() { return goal ? partOf[Math.min(api.count(), goal - 1)] : 0 },
    /** Phase of the current beat 0..1, for the tempo circle. */
    phase() {
      const a = active(), n = doneAt(a)
      if (n >= goal) return 0
      const from = n ? ends[n - 1] : 0
      return (a - from) / (ends[n] - from)
    },
    goalReached() { return api.count() >= goal },
    status: () => status,
    /** Upcoming tick cues (auto mode) as wall-clock times, so the native guide can keep the beat with the screen off. */
    schedule() {
      if (mode !== 'auto' || status !== 'running') return []
      const t = now(), a = active(t), base = t - a
      const out = []
      for (let n = doneAt(a) + 1; n <= goal; n++) out.push({ at: base + ends[n - 1], cue: n === goal ? 'finish' : 'tick', round: n })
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
