// Breath-hold session engine. All timing comes from timestamps given by an injected now(), so the engine keeps the
// right position after the screen was off or the JS timers were throttled, and tests can drive it with a fake clock.
// The engine never decides anything about the body; it only tracks the planned segments and what the user pressed.

import { paceCues } from './breathPace.js'

export const PHASES = ['prep', 'rest', 'hold', 'recovery']

const sec = s => Math.round(s * 1000)

/**
 * Turns a plan into ordered segments [{phase, round, ms}] where ms === null means "open-ended" (ends when the user ends it).
 * plan: {kind:'co2'|'o2', rounds:[{restSeconds,holdSeconds}]} | {kind:'max'} | {kind:'prep'}
 * Table rounds: round 1 has no hold before it, so it is the first prep only (relax + final breaths; its rest time is not used); later rounds are recovery + rest + prep; the session ends with recovery.
 */
export function buildSegments(plan, rules) {
  const { recoverySeconds, prepSeconds } = rules.phases
  if (plan.kind === 'prep') return [{ phase: 'prep', round: 1, ms: sec(rules.prep.seconds) }]
  // Before the first hold: easy slow breathing (style 'relax'), then a few deep breaths (style 'final') that end on
  // an inhale. The user may end either stretch early (skipPrep).
  const firstPrep = round => [
    { phase: 'prep', round, ms: sec(rules.phases.firstRelaxSeconds), style: 'relax' },
    { phase: 'prep', round, ms: sec(rules.phases.firstFinalSeconds), style: 'final' },
  ]
  if (plan.kind === 'max') {
    return [
      ...firstPrep(1),
      { phase: 'hold', round: 1, ms: null },
      { phase: 'recovery', round: 1, ms: sec(rules.max.recoverySeconds) },
    ]
  }
  const out = []
  plan.rounds.forEach((r, i) => {
    const round = i + 1
    if (i === 0) {
      out.push(...firstPrep(round))
    } else {
      out.push({ phase: 'recovery', round: round - 1, ms: sec(recoverySeconds) })
      const rest = r.restSeconds - recoverySeconds - prepSeconds
      if (rest > 0) out.push({ phase: 'rest', round, ms: sec(rest) })
      out.push({ phase: 'prep', round, ms: sec(prepSeconds) })
    }
    out.push({ phase: 'hold', round, ms: sec(r.holdSeconds) })
  })
  out.push({ phase: 'recovery', round: plan.rounds.length, ms: sec(recoverySeconds) })
  return out
}

/** Sum of planned durations in seconds; open-ended segments count as zero. */
export function plannedSeconds(segments) {
  return Math.round(segments.reduce((n, s) => n + (s.ms || 0), 0) / 1000)
}

/**
 * Cue points relative to the start of the segment list: [{atMs, cue, round}].
 * Stops at the first open-ended segment because later times are not known yet.
 * Cue ids: prep, inhale/exhale (the slow beat during prep), final-breath and inhale-deep/exhale-deep (the deep breaths just before the first hold), rest, hold-start, breathe (hold ended), recovery, count-3..1, before-hold-10, left-60/30/10, finish.
 */
export function cuePoints(segments, rules, fromIndex = 0, startMs = 0) {
  const cues = []
  let t = startMs
  for (let i = fromIndex; i < segments.length; i++) {
    const s = segments[i]
    const prev = segments[i - 1]
    if (s.phase === 'hold') cues.push({ atMs: t, cue: 'hold-start', round: s.round })
    else if (s.phase === 'recovery') cues.push({ atMs: t, cue: prev?.phase === 'hold' ? 'breathe' : 'recovery', round: s.round })
    else cues.push({ atMs: t, cue: s.style === 'final' ? 'final-breath' : s.phase, round: s.round })
    if (s.ms === null) return cues
    const end = t + s.ms
    const next = segments[i + 1]
    if (next?.phase === 'hold') {
      for (const left of rules.alerts.beforeHoldSeconds) if (sec(left) < s.ms) cues.push({ atMs: end - sec(left), cue: `before-hold-${left}`, round: next.round })
      for (let n = rules.phases.countdownSeconds; n >= 1; n--) if (sec(n) <= s.ms) cues.push({ atMs: end - sec(n), cue: `count-${n}`, round: next.round })
    }
    if (s.phase === 'prep') {
      // The beat gives way to a cue already due at that moment, so two voices never speak at once.
      const beat = s.style === 'final' ? paceCues(s.ms, rules.phases.finalPace, 5000, { inhale: 'inhale-deep', exhale: 'exhale-deep' }) : paceCues(s.ms, rules.pace)
      for (const p of beat) if (!cues.some(c => c.atMs === t + p.atMs)) cues.push({ atMs: t + p.atMs, cue: p.cue, round: s.round })
    }
    if (s.phase === 'hold') {
      for (const left of rules.alerts.holdLeftSeconds) if (sec(left) < s.ms) cues.push({ atMs: end - sec(left), cue: `left-${left}`, round: s.round })
    }
    t = end
  }
  cues.push({ atMs: t, cue: 'finish', round: segments.at(-1)?.round ?? 0 })
  return cues.sort((a, b) => a.atMs - b.atMs)
}

/**
 * Creates a session. Status: 'ready' → 'running' ⇄ 'paused' → 'finished' | 'stopped'.
 * Interrupting or pausing during a hold never leaves the user holding: the hold ends at once (a "breathe" cue is
 * returned) and the session pauses at the start of the recovery that follows.
 */
export function createBreathEngine({ kind, segments, rules, now = () => Date.now(), restore = null }) {
  const durations = segments.map(s => s.ms) // open segments get a length once they end
  const totalRounds = Math.max(0, ...segments.map(s => s.round))
  let status = 'ready'
  let accumulated = 0 // active ms before the current running stretch
  let resumedAt = null
  let startedAt = null
  let endedAt = null
  const contractions = []
  const interruptions = []
  const holdEnds = {} // segment index → 'planned' | 'user' | 'interrupted' | 'stopped'
  // A saved state (exportState) continues an unfinished session after the app was closed.
  if (restore && restore.durations?.length === segments.length) { // a session saved by a build with other segments starts over
    restore.durations.forEach((d, i) => { durations[i] = d })
    ;({ status, accumulated, resumedAt, startedAt, endedAt } = restore)
    contractions.push(...restore.contractions)
    interruptions.push(...restore.interruptions)
    Object.assign(holdEnds, restore.holdEnds)
  }

  const startOf = i => durations.slice(0, i).reduce((n, d) => n + (d ?? 0), 0)
  const totalMs = () => (durations.includes(null) ? Infinity : startOf(durations.length))
  const activeMs = (t = now()) => accumulated + (status === 'running' ? t - resumedAt : 0)

  function locate(ms) {
    let start = 0
    for (let i = 0; i < durations.length; i++) {
      const d = durations[i]
      if (d === null || ms < start + d) return { index: i, start, elapsed: ms - start }
      start += d
    }
    return { index: durations.length, start, elapsed: 0 }
  }

  // Moves a running session to 'finished' at the exact time the last segment ended.
  function settle(t = now()) {
    if (status !== 'running') return
    const total = totalMs()
    if (activeMs(t) >= total) {
      endedAt = resumedAt + (total - accumulated)
      accumulated = total
      status = 'finished'
    }
  }

  // Ends the current hold segment at the current position (used by end, interrupt, pause and stop).
  function cutHold(at, reason) {
    const pos = locate(at)
    const seg = segments[pos.index]
    if (!seg || seg.phase !== 'hold') return false
    durations[pos.index] = pos.elapsed
    holdEnds[pos.index] = reason
    return true
  }

  function freeze(t) {
    accumulated = activeMs(t)
    resumedAt = null
  }

  const api = {
    kind,
    segments,
    /** Plain data that restore accepts. Saved while a session runs so a closed app can continue it. */
    exportState() {
      return { status, accumulated, resumedAt, startedAt, endedAt, durations: durations.slice(), contractions: contractions.slice(), interruptions: interruptions.slice(), holdEnds: { ...holdEnds } }
    },
    start() {
      if (status !== 'ready') return false
      startedAt = resumedAt = now()
      status = 'running'
      return true
    },
    /**
     * User ends the first prep early ("이완완료" → final breaths, "준비완료" → the hold). Returns the cue that opens
     * what comes next, or null when there is nothing to skip.
     */
    skipPrep() {
      settle()
      if (status !== 'running') return null
      const pos = locate(activeMs())
      const seg = segments[pos.index]
      if (!seg || (seg.style !== 'relax' && seg.style !== 'final')) return null
      durations[pos.index] = pos.elapsed
      const next = segments[pos.index + 1]
      return next?.style === 'final' ? 'final-breath' : next?.phase === 'hold' ? 'hold-start' : next?.phase ?? 'finish'
    },
    /** User ends an open-ended hold (max measurement) or a planned hold early. The session keeps running. */
    endHold() {
      settle()
      if (status !== 'running') return false
      return cutHold(activeMs(), 'user')
    },
    /**
     * Phone call, app hidden, audio focus lost, earphones unplugged, or the user's pause button.
     * `at` is the wall-clock time it happened when it is reported late (native events delivered after JS woke up).
     */
    interrupt(reason = 'interrupt', at = null) {
      const t = at === null || status !== 'running' ? now() : Math.min(now(), Math.max(resumedAt, at))
      settle(t)
      if (status !== 'running') return { paused: false, breathe: false }
      const pos = activeMs(t)
      const seg = segments[locate(pos).index]
      const breathe = cutHold(pos, 'interrupted')
      freeze(t)
      status = 'paused'
      interruptions.push({ reason, phase: seg?.phase ?? null, round: seg?.round ?? null, atMs: pos })
      return { paused: true, breathe }
    },
    pause() {
      return api.interrupt('user')
    },
    resume() {
      if (status !== 'paused') return false
      resumedAt = now()
      status = 'running'
      settle()
      return true
    },
    /** Stops for good. Stopping is always allowed and is reported as a choice, not a failure. */
    stop() {
      settle()
      if (status === 'finished' || status === 'stopped') return { breathe: false }
      const t = now()
      if (status === 'ready') startedAt = startedAt ?? t
      const at = status === 'ready' ? 0 : activeMs(t)
      const breathe = cutHold(at, 'stopped')
      freeze(t)
      endedAt = t
      status = 'stopped'
      return { breathe }
    },
    /** Records a contraction tap. Only counts during a running hold. */
    markContraction() {
      settle()
      if (status !== 'running') return false
      const pos = locate(activeMs())
      const seg = segments[pos.index]
      if (seg?.phase !== 'hold') return false
      contractions.push({ round: seg.round, elapsedSeconds: Math.floor(pos.elapsed / 1000) })
      return true
    },
    /** Current position. Safe to call at any rate; nothing depends on how often it is called. */
    snapshot() {
      settle()
      const at = activeMs()
      const pos = locate(at)
      const seg = segments[pos.index] || null
      const dur = seg ? durations[pos.index] : 0
      const nextIndex = pos.index + 1
      return {
        status,
        kind,
        index: pos.index,
        phase: seg?.phase ?? null,
        style: seg?.style ?? null,
        round: seg?.round ?? totalRounds,
        totalRounds,
        elapsedMs: seg ? pos.elapsed : 0,
        remainingMs: seg && dur !== null ? Math.max(0, dur - pos.elapsed) : null,
        next: seg && nextIndex < segments.length ? { phase: segments[nextIndex].phase, style: segments[nextIndex].style ?? null, round: segments[nextIndex].round, ms: durations[nextIndex] } : null,
        activeMs: at,
        contractions: contractions.slice(),
      }
    },
    /** Upcoming cues as wall-clock times, for a player that keeps going with the screen off. Empty unless running. */
    schedule() {
      settle()
      if (status !== 'running') return []
      const t = now()
      const at = activeMs(t)
      const base = t - at
      return cuePoints(segments.map((s, i) => ({ ...s, ms: durations[i] })), rules)
        .filter(c => c.atMs >= at)
        .map(c => ({ at: base + c.atMs, cue: c.cue, round: c.round }))
    },
    /** Summary for the results screen and the records store. */
    result() {
      settle()
      const holds = []
      const at = activeMs()
      segments.forEach((s, i) => {
        if (s.phase !== 'hold') return
        const start = startOf(i)
        if (at <= start && !holdEnds[i]) return
        const d = durations[i]
        const held = d === null ? at - start : Math.min(d, at - start)
        const planned = s.ms
        const end = holdEnds[i] || (d !== null && at >= start + d ? 'planned' : null)
        holds.push({ round: s.round, plannedSeconds: planned === null ? null : planned / 1000, heldSeconds: Math.floor(held / 1000), ended: end })
      })
      const completedRounds = holds.filter(h => h.ended === 'planned' || h.ended === 'user').length
      return {
        kind,
        totalRounds,
        completedRounds,
        stoppedEarly: status === 'stopped',
        status,
        holds,
        contractions: contractions.slice(),
        interruptions: interruptions.slice(),
        startedAt,
        endedAt,
      }
    },
  }
  return api
}
