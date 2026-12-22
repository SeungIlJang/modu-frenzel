// Mirror recording rules. Pure: the browser/device parts live in src/services/camera.js.

export const MAX_CLIP_SECONDS = 30

// Preferred first: mp4 plays and shares everywhere (iOS needs it); webm is the Android/Chrome fallback.
export const CLIP_TYPES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']

/** First type the recorder supports, or '' to let the recorder choose. */
export function pickClipType(isSupported) {
  return CLIP_TYPES.find(t => { try { return isSupported(t) } catch { return false } }) || ''
}

export const clipExtension = type => (/mp4/.test(type) ? 'mp4' : 'webm')

/** File name for sharing, e.g. frenzel-mirror-20261218-2130.mp4 (local time). */
export function clipFileName(type, date = new Date()) {
  const p = n => String(n).padStart(2, '0')
  return `frenzel-mirror-${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}.${clipExtension(type)}`
}

/** Seconds left on the recording timer; never below 0. */
export const secondsLeft = (startedAt, now, max = MAX_CLIP_SECONDS) => Math.max(0, max - Math.floor((now - startedAt) / 1000))

/** Turns a getUserMedia failure into one of the permission messages. */
export function cameraProblem(error) {
  const name = error?.name || ''
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'TypeError' || name === 'unavailable') return 'unavailable'
  return 'busy'
}
