// Maps an engine snapshot to the props BreathDisplay shows.
import { format } from './format.js'
import { paceAt } from '../domain/breathPace.js'
import rules from '../data/table-rules.json' with { type: 'json' }

export const PHASE_LABEL = { prep: '준비 호흡', rest: '쉬기', hold: '참는 중', recovery: '회복 호흡' }
const NEXT_LABEL = { prep: '준비 호흡', rest: '쉬기', hold: '참기', recovery: '회복 호흡' }

export const PACE_LABEL = { inhale: '들이쉬기', exhale: '내쉬기' }

/** The beat to show now; null outside prep and while paused. */
export const paceOf = snap => (snap.phase === 'prep' && snap.status === 'running' ? paceAt(snap.remainingMs, rules.pace) : null)

/** One line under the time during prep. The last breath before a hold gets its own words. */
export function prepHint(snap) {
  const last = snap.next?.phase === 'hold' && snap.remainingMs <= (rules.pace.inhaleSeconds + rules.pace.exhaleSeconds) * 1000
  return last ? '편하게 내쉬고, 한 번 들이쉰 뒤 참아요' : '힘을 빼고 평소만큼만 숨 쉬세요'
}

export function displayState(snap, title) {
  const next = snap.next
  return {
    title,
    phase: PHASE_LABEL[snap.phase] || '마침',
    remainingSeconds: snap.remainingMs === null ? Math.floor(snap.elapsedMs / 1000) : Math.ceil(snap.remainingMs / 1000),
    round: snap.round,
    totalRounds: snap.totalRounds,
    next: next ? `${NEXT_LABEL[next.phase]}${next.ms === null ? '' : ' · ' + format(Math.round(next.ms / 1000))}` : '마치기',
    contractions: snap.contractions,
    paused: snap.status === 'paused',
    holding: snap.phase === 'hold' && snap.status === 'running',
    pace: paceOf(snap),
    hint: snap.phase === 'prep' ? prepHint(snap) : '천천히, 편하게 숨 쉬세요',
    dim: false,
  }
}
