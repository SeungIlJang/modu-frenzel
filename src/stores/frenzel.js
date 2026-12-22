// Frenzel learning progress and repetition log, kept in the saved object (stores/db.js).
import { computed, ref } from 'vue'
import data from '../data/frenzel-steps.json'
import repeatRules from '../data/repeat-rules.json'
import { db } from './db.js'

export { data, repeatRules }
export const progress = computed({ get: () => db.frenzel.progress, set: v => { db.frenzel.progress = v } })
export const repeatLog = computed({ get: () => db.frenzel.repeatLog, set: v => { db.frenzel.repeatLog = v } })
export const repeatSetup = db.frenzel.repeatSetup
export const lastRepeat = ref(null)
