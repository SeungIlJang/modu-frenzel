// Breath-hold table generation and edit limits. Pure functions: the rules object comes from src/data/table-rules.json.
// Safety invariant: no hold in a generated or edited table is longer than the user's max hold.

export const TABLE_KINDS = ['co2', 'o2']

const floorTo = (seconds, step) => Math.floor(seconds / step) * step

/** Longest hold a generated table may contain for this max. */
export function holdCeiling(maxSeconds, rules) {
  return floorTo(maxSeconds * rules.limits.holdMaxRatio, rules.roundingStepSeconds)
}

/** Tables need a max that leaves room between the minimum hold and the ceiling. */
export function canBuildTable(maxSeconds, rules) {
  return Number.isFinite(maxSeconds) && maxSeconds >= rules.limits.minMaxSecondsForTables
}

function clampHold(seconds, maxSeconds, rules) {
  const ceiling = holdCeiling(maxSeconds, rules)
  return Math.min(ceiling, Math.max(rules.limits.minHoldSeconds, floorTo(seconds, rules.roundingStepSeconds)))
}

/**
 * Builds a table from the max hold. Returns {kind,title,maxSeconds,rounds:[{restSeconds,holdSeconds}]}
 * or null when there is no usable max yet.
 */
export function buildTable(kind, maxSeconds, rules) {
  if (!TABLE_KINDS.includes(kind) || !canBuildTable(maxSeconds, rules)) return null
  const r = rules[kind]
  const rounds = []
  for (let i = 0; i < r.rounds; i++) {
    if (kind === 'co2') {
      const rest = Math.max(r.restFloorSeconds, r.restStartSeconds - r.restStepSeconds * i)
      rounds.push({ restSeconds: Math.max(rules.limits.minRestSeconds, rest), holdSeconds: clampHold(maxSeconds * r.holdRatio, maxSeconds, rules) })
    } else {
      const ratio = r.rounds === 1 ? r.holdEndRatio : r.holdStartRatio + (r.holdEndRatio - r.holdStartRatio) * i / (r.rounds - 1)
      rounds.push({ restSeconds: Math.max(rules.limits.minRestSeconds, r.restSeconds), holdSeconds: clampHold(maxSeconds * ratio, maxSeconds, rules) })
    }
  }
  return { kind, title: r.title, maxSeconds, rounds }
}

/** Input limits for one edited round. Holds may go up to the max (with a warning above the ceiling), never past it. */
export function editLimits(maxSeconds, rules) {
  return {
    hold: { min: rules.limits.minHoldSeconds, max: Math.floor(maxSeconds), warnAbove: holdCeiling(maxSeconds, rules) },
    rest: { min: rules.limits.minRestSeconds, max: rules.limits.maxRestSeconds },
  }
}

const clampInt = (value, min, max) => {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min
}

/** Clamps an edited table so it can never exceed the max or drop below the minimum rest. */
export function applyEdits(table, edits, maxSeconds, rules) {
  if (!table) return null
  const lim = editLimits(maxSeconds, rules)
  const rounds = table.rounds.map((round, i) => {
    const e = edits?.[i] || {}
    return {
      restSeconds: clampInt(e.restSeconds ?? round.restSeconds, lim.rest.min, lim.rest.max),
      holdSeconds: clampInt(e.holdSeconds ?? round.holdSeconds, lim.hold.min, lim.hold.max),
    }
  })
  return { ...table, rounds, edited: rounds.some((r, i) => r.restSeconds !== table.rounds[i].restSeconds || r.holdSeconds !== table.rounds[i].holdSeconds) }
}

/** Rounds whose hold is above the generated ceiling (shown with a "don't push" note). */
export function roundsAboveCeiling(table, maxSeconds, rules) {
  const ceiling = holdCeiling(maxSeconds, rules)
  return table ? table.rounds.flatMap((r, i) => (r.holdSeconds > ceiling ? [i] : [])) : []
}

/** Clamps a typed-in known record to the accepted range, or null when it is not a number. */
export function parseKnownRecord(value, rules) {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.min(rules.max.maxRecordSeconds, Math.max(rules.max.minRecordSeconds, n))
}

/** True when a max hold was already measured on the given local date (YYYY-MM-DD). */
export function measuredOn(holds, date) {
  return (holds || []).some(h => h.date === date && h.measured !== false)
}
