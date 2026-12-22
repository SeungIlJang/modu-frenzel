// Bedtime reminder with local notifications (approach from house-item: permission asked only when the user turns
// it on; the app's own notification is cancelled and scheduled again). Native app only; nothing goes to a server.
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { REMINDER_ID, reminderNotification } from '../domain/reminder.js'

export const remindersSupported = () => Capacitor.isNativePlatform()

async function cancel() {
  const { notifications } = await LocalNotifications.getPending()
  if (notifications.some(n => n.id === REMINDER_ID)) await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] })
}

/** 'granted' | 'denied' | 'prompt'. Does not ask. */
export async function reminderPermission() {
  if (!remindersSupported()) return 'denied'
  const { display } = await LocalNotifications.checkPermissions()
  return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt'
}

/**
 * Applies the setting. ask=true only when the user just turned it on (the only time the permission is asked).
 * Returns 'on' | 'off' | 'denied' | 'unsupported'.
 */
export async function applyReminder({ enabled, hour, minute }, { ask = false } = {}) {
  if (!remindersSupported()) return enabled ? 'unsupported' : 'off'
  try {
    await cancel()
    if (!enabled) return 'off'
    let status = await LocalNotifications.checkPermissions()
    if (ask && status.display !== 'granted' && status.display !== 'denied') status = await LocalNotifications.requestPermissions()
    if (status.display !== 'granted') return 'denied'
    await LocalNotifications.schedule({ notifications: [reminderNotification({ hour, minute })] })
    return 'on'
  } catch (e) {
    console.warn('reminder', e)
    return 'denied'
  }
}

/** Tapping the reminder opens the Frenzel repetition setup. */
export function onReminderTap(open) {
  if (!remindersSupported()) return
  LocalNotifications.addListener('localNotificationActionPerformed', a => { if (a.notification?.extra?.kind === 'bedtime') open('/repeat') })
}
