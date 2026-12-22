// Breath-hold state, kept in the saved object (stores/db.js). lastResult is the screen's copy of the latest result.
import { ref, computed } from 'vue'
import rules from '../data/table-rules.json'
import { buildTable, applyEdits, measuredOn } from '../domain/tables.js'
import { currentMax, sessionSummary } from '../domain/records.js'
import { db } from './db.js'
import { localDate } from '../utils/date.js'

export { rules }

/** {seconds, date, measured} — measured:false when the user typed in a known record. */
export const maxRecord = computed(() => currentMax(db))
export const edits = db.breath.edits
export const lastResult = ref(null)

export function tableFor(kind) {
  const max = maxRecord.value?.seconds
  const base = buildTable(kind, max, rules)
  return base && applyEdits(base, edits[kind], max, rules)
}

/** A max hold was measured today, saved or not (the user may have chosen not to keep it). */
export function measuredToday() {
  const today = localDate()
  return measuredOn(db.breath.maxRecords, today) || db.breath.sessions.some(s => s.kind === 'max' && s.date === today && s.holds.some(h => h.heldSeconds > 0))
}

export function saveMax(seconds, { measured = true } = {}) {
  db.breath.maxRecords.push({ date: localDate(), seconds, measured })
  // A new max changes every generated hold, so earlier edits no longer apply.
  edits.co2 = {}
  edits.o2 = {}
}

/** Keeps a finished or stopped session in the records. Sessions shorter than 10 s are not kept. */
export function keepSession(result) {
  if (!result.startedAt || result.endedAt - result.startedAt < 10000) return
  db.breath.sessions.push(sessionSummary(result, localDate(new Date(result.startedAt))))
}
