// Bedtime reminder: time formatting and parsing, and the notification it schedules.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { REMINDER_ID, formatTime, parseTime, reminderNotification, timeValue } from '../src/domain/reminder.js'

test('time is shown in Korean 12-hour form', () => {
  assert.equal(formatTime(21, 0), '오후 9:00')
  assert.equal(formatTime(0, 5), '오전 12:05')
  assert.equal(formatTime(12, 30), '오후 12:30')
  assert.equal(formatTime(9, 15), '오전 9:15')
})

test('time input values round-trip; invalid ones are rejected', () => {
  assert.deepEqual(parseTime('21:30'), { hour: 21, minute: 30 })
  assert.deepEqual(parseTime('7:05'), { hour: 7, minute: 5 })
  assert.equal(timeValue(7, 5), '07:05')
  for (const bad of ['', '24:00', '12:60', 'abc', null]) assert.equal(parseTime(bad), null, String(bad))
})

test('one daily, inexact notification with gentle wording', () => {
  const n = reminderNotification({ hour: 22, minute: 15 })
  assert.equal(n.id, REMINDER_ID)
  assert.deepEqual(n.schedule.on, { hour: 22, minute: 15 })
  assert.equal(n.schedule.allowWhileIdle, true)
  assert.equal(n.isExactNotification, false)
  assert.match(n.body, /쉬어요/)
  assert.ok(!/숨참기|연속|놓치|기록/.test(n.title + n.body), 'no breath-hold prompt and no streak pressure')
})
