// Bedtime reminder rules. Pure: scheduling lives in src/services/reminder.js.

export const REMINDER_ID = 7100 // the only notification id this app uses

export function formatTime(hour, minute) {
  const am = hour < 12
  const h = hour % 12 === 0 ? 12 : hour % 12
  return `${am ? '오전' : '오후'} ${h}:${String(minute).padStart(2, '0')}`
}

/** "21:30" → {hour:21, minute:30}; null when not a valid time. */
export function parseTime(value) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(value || '').trim())
  if (!m) return null
  const hour = Number(m[1]), minute = Number(m[2])
  return hour < 24 && minute < 60 ? { hour, minute } : null
}

export const timeValue = (hour, minute) => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`

/** The daily notification. Gentle wording only: no streak pressure, and rest when the nose is blocked. */
export function reminderNotification({ hour, minute }) {
  return {
    id: REMINDER_ID,
    title: '자기 전 프렌젤',
    body: '편하게 앉아 프렌젤 몇 번 해 볼까요? 코가 막혔거나 귀가 아프면 오늘은 쉬어요.',
    schedule: { on: { hour, minute }, allowWhileIdle: true },
    // Exact alarms need a separate Android permission this app does not ask for; a few minutes late is fine.
    isExactNotification: false,
    extra: { kind: 'bedtime' },
  }
}
