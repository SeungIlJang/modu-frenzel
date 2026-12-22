// Derived numbers for home and records: streak, totals, per-day counts, calendar. Pure; dates are local YYYY-MM-DD.

export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(y, m - 1, d + n) // local calendar arithmetic, safe across DST changes
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}

/** Days with any practice: Frenzel repetitions, breath sessions, measured max holds. */
export function activityDates(data) {
  const s = new Set()
  for (const e of data.frenzel.repeatLog) if (e.count > 0) s.add(e.date)
  for (const e of data.breath.sessions) s.add(e.date)
  for (const e of data.breath.maxRecords) if (e.measured !== false) s.add(e.date)
  return s
}

/**
 * Consecutive practice days ending today. If today has no practice yet, the streak up to yesterday still counts
 * (the day is not over), so it does not drop to zero every morning.
 */
export function streak(dates, today) {
  let day = dates.has(today) ? today : addDays(today, -1)
  let n = 0
  while (dates.has(day)) { n++; day = addDays(day, -1) }
  return n
}

export const frenzelTotal = data => data.frenzel.repeatLog.reduce((n, e) => n + e.count, 0)

/** Repetitions per day for the last `days` days ending today, oldest first (zeros included). */
export function frenzelByDay(log, today, days = 14) {
  const sums = new Map()
  for (const e of log) sums.set(e.date, (sums.get(e.date) || 0) + e.count)
  return Array.from({ length: days }, (_, i) => { const date = addDays(today, i - days + 1); return { date, count: sums.get(date) || 0 } })
}

export const currentMax = data => data.breath.maxRecords.at(-1) || null
export const lastBreathSession = (data, kind) => [...data.breath.sessions].reverse().find(s => !kind || s.kind === kind) || null

/** Month grid (weeks starting Sunday) with practiced days marked. month is 1-12. */
export function calendarMonth(dates, year, month) {
  const first = new Date(year, month - 1, 1)
  const daysIn = new Date(year, month, 0).getDate()
  const cells = Array(first.getDay()).fill(null)
  for (let d = 1; d <= daysIn; d++) {
    const date = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({ day: d, date, practiced: dates.has(date) })
  }
  while (cells.length % 7) cells.push(null)
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/** Compact breath result for the records (drops per-interruption detail). */
export function sessionSummary(result, date) {
  return {
    date, kind: result.kind, totalRounds: result.totalRounds, completedRounds: result.completedRounds, stoppedEarly: result.stoppedEarly,
    holds: result.holds.map(h => ({ round: h.round, plannedSeconds: h.plannedSeconds, heldSeconds: h.heldSeconds })),
    contractions: result.contractions, startedAt: result.startedAt, endedAt: result.endedAt,
  }
}
