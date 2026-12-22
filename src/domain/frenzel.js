// Frenzel step progression. Pure functions over a progress object:
// {level, unlocked (highest open step), tongue ('t'|'k'|'back'|null), tests:{exhale,belly,head}, passedAt}
// Unlocking is driven only by the user's own checks and "됐어요"; the app never judges whether an ear opened.

export const TONGUES = ['t', 'k', 'back']
export const LAST_STEP = 7
export const TEST_STEP = 6

export function initialProgress(level, data) {
  const l = data.levels[level] || data.levels.first
  return { level: data.levels[level] ? level : 'first', unlocked: l.unlocked, tongue: null, tests: { exhale: false, belly: false, head: false }, passedAt: null }
}

/** Changing level never takes away steps that are already open. */
export function applyLevel(progress, level, data) {
  const l = data.levels[level] || data.levels.first
  return { ...progress, level, unlocked: Math.max(progress.unlocked, l.unlocked) }
}

export const startStep = (level, data) => (data.levels[level] || data.levels.first).start

export const isOpen = (progress, n) => n <= progress.unlocked

/** 'done' | 'now' | 'locked' for the step list and the step switcher. The test step counts as done once passed. */
export function stepState(progress, n) {
  if (n < progress.unlocked || (n === TEST_STEP && progress.passedAt)) return 'done'
  return n === progress.unlocked ? 'now' : 'locked'
}

export function testsPassed(progress, data) {
  const ids = data.steps.find(s => s.number === TEST_STEP).tests.map(t => t.id)
  return ids.every(id => progress.tests[id])
}

/** Whether "됐어요" is allowed: the step is open, all checks are ticked, step 3 has a tongue, step 6 has all tests. */
export function canFinish(progress, step, checks, data) {
  if (!isOpen(progress, step.number)) return false
  if (!step.checks.every((_, i) => checks[i])) return false
  if (step.number === 3 && !TONGUES.includes(progress.tongue)) return false
  if (step.number === TEST_STEP && !testsPassed(progress, data)) return false
  return true
}

/** Finishing a step opens the next one. Returns {progress, next: step number | 'congrats' | 'list'}. */
export function finishStep(progress, step, checks, data, today) {
  if (!canFinish(progress, step, checks, data)) return { progress, next: null }
  const unlocked = Math.min(LAST_STEP, Math.max(progress.unlocked, step.number + 1))
  if (step.number === TEST_STEP) return { progress: { ...progress, unlocked, passedAt: progress.passedAt || today }, next: 'congrats' }
  if (step.number === LAST_STEP) return { progress: { ...progress, unlocked }, next: 'list' }
  return { progress: { ...progress, unlocked }, next: step.number + 1 }
}

/** "아직이에요": the next explanation, wrapping around. */
export const nextExplanation = (step, index) => (index + 1) % step.explanations.length

export function setTest(progress, id, value) {
  return { ...progress, tests: { ...progress.tests, [id]: !!value } }
}

export function setTongue(progress, tongue) {
  return TONGUES.includes(tongue) ? { ...progress, tongue } : progress
}
