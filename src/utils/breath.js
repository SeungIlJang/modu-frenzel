// Maps an engine snapshot to the props BreathDisplay shows.
import { format } from './format.js'
import { paceAt } from '../domain/breathPace.js'
import rules from '../data/table-rules.json' with { type: 'json' }

export const PHASE_LABEL = { prep: '준비 호흡', rest: '쉬기', hold: '참는 중', recovery: '회복 호흡' }
const NEXT_LABEL = { prep: '준비 호흡', rest: '쉬기', hold: '참기', recovery: '회복 호흡' }

export const PACE_LABEL = { inhale: '들이쉬기', exhale: '내쉬기' }
const DEEP_LABEL = { inhale: '깊게 들이쉬기', exhale: '깊게 내쉬기' }
export const FINAL_LABEL = '최종 호흡'
export const RELAX_LABEL = '이완 호흡'
const styleLabel = s => (s === 'final' ? FINAL_LABEL : s === 'relax' ? RELAX_LABEL : null)
/** The button that ends the current stretch of the first prep early, or null. */
export const skipLabel = snap => (snap.status !== 'running' ? null : snap.style === 'relax' ? '이완완료' : snap.style === 'final' ? '준비완료' : null)
/** Words for a beat: {step, deep?} → '들이쉬기' / '깊게 들이쉬기'. */
export const paceLabel = pace => (pace.deep ? DEEP_LABEL : PACE_LABEL)[pace.step]
/** Seconds one step of this beat lasts, for the circle's movement. */
export const paceSeconds = pace => { const p = pace.deep ? rules.phases.finalPace : rules.pace; return pace.step === 'inhale' ? p.inhaleSeconds : p.exhaleSeconds }

/** The beat to show now; null outside prep and while paused. */
export function paceOf(snap) {
  if (snap.phase !== 'prep' || snap.status !== 'running') return null
  const deep = snap.style === 'final'
  const pace = paceAt(snap.remainingMs, deep ? rules.phases.finalPace : rules.pace)
  return pace && deep ? { ...pace, deep: true } : pace
}

/** One line under the time during prep. The last breath before a hold gets its own words. */
export function prepHint(snap) {
  if (snap.style === 'final') return '깊게 내쉬고 깊게 들이쉬어요. 준비되면 준비완료를 눌러요'
  if (snap.style === 'relax') return '힘을 빼고 평소만큼만 숨 쉬세요. 충분하면 이완완료를 눌러요'
  const last = snap.next?.phase === 'hold' && snap.remainingMs <= (rules.pace.inhaleSeconds + rules.pace.exhaleSeconds) * 1000
  return last ? '편하게 내쉬고, 한 번 들이쉰 뒤 참아요' : '힘을 빼고 평소만큼만 숨 쉬세요'
}

export function displayState(snap, title) {
  const next = snap.next
  return {
    title,
    phase: styleLabel(snap.style) || PHASE_LABEL[snap.phase] || '마침',
    remainingSeconds: snap.remainingMs === null ? Math.floor(snap.elapsedMs / 1000) : Math.ceil(snap.remainingMs / 1000),
    round: snap.round,
    totalRounds: snap.totalRounds,
    next: next ? `${styleLabel(next.style) || NEXT_LABEL[next.phase]}${next.ms === null ? '' : ' · ' + format(Math.round(next.ms / 1000))}` : '마치기',
    contractions: snap.contractions,
    paused: snap.status === 'paused',
    holding: snap.phase === 'hold' && snap.status === 'running',
    pace: paceOf(snap),
    skip: skipLabel(snap),
    hint: snap.phase === 'prep' ? prepHint(snap) : '천천히, 편하게 숨 쉬세요',
    dim: false,
  }
}
