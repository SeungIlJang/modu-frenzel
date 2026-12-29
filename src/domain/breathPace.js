// The slow-breathing beat shown and spoken during prep. It is counted back from the end of the segment, so every prep
// ends with one easy inhale and a hold never starts on empty lungs. The pace is slower than normal breathing on
// purpose: the app never asks for fast or big breaths (see docs/TABLE_RULES.md).

/** Where the beat is with this much prep left: {step:'inhale'|'exhale', seconds} (seconds left in the step), or null when over. */
export function paceAt(remainingMs, pace) {
  if (!(remainingMs > 0)) return null
  const inhale = pace.inhaleSeconds * 1000
  const cycle = inhale + pace.exhaleSeconds * 1000
  const r = remainingMs % cycle || cycle
  return r <= inhale ? { step: 'inhale', seconds: Math.ceil(r / 1000) } : { step: 'exhale', seconds: Math.ceil((r - inhale) / 1000) }
}

/** Beat changes inside a segment of this length: [{atMs, cue}] from its start. Nothing in the first seconds, while the opening cue is still speaking. */
export function paceCues(ms, pace, quietMs = 5000, names = { inhale: 'inhale', exhale: 'exhale' }) {
  const inhale = pace.inhaleSeconds * 1000
  const cycle = inhale + pace.exhaleSeconds * 1000
  const out = []
  for (let left = 0; left <= ms; left += cycle) {
    if (left > 0) out.push({ atMs: ms - left, cue: names.exhale })
    out.push({ atMs: ms - left - inhale, cue: names.inhale })
  }
  return out.filter(c => c.atMs >= quietMs).sort((a, b) => a.atMs - b.atMs)
}
