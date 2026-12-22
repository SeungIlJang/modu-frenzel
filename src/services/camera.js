// Front camera and short clips. Approach follows ai-human-scanner (getUserMedia, tracks stopped when hidden).
// Video only: no audio track, so no microphone permission. Clips stay in memory as a Blob; a file is written
// to the cache only when the user shares, and deleted after sharing, when leaving, and at app start.
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { clipFileName, pickClipType } from '../domain/mirror.js'

const CACHE_DIR = 'mirror'

export function cameraAvailable() {
  return !!navigator.mediaDevices?.getUserMedia
}

export async function openCamera() {
  if (!cameraAvailable()) { const e = new Error('no camera'); e.name = 'unavailable'; throw e }
  return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'user' }, width: { ideal: 720 }, height: { ideal: 1280 } } })
}

export function stopCamera(stream) {
  stream?.getTracks().forEach(t => t.stop())
}

export const recordingSupported = () => typeof window.MediaRecorder === 'function'

/** Starts recording. Returns {stop(): Promise<Blob>, type}. */
export function startRecording(stream) {
  const type = pickClipType(t => MediaRecorder.isTypeSupported(t))
  const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 2_500_000 } : undefined)
  const chunks = []
  rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data) }
  const done = new Promise(resolve => { rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType || type || 'video/webm' })) })
  rec.start(1000)
  return {
    type: rec.mimeType || type,
    stop() { if (rec.state !== 'inactive') rec.stop(); return done },
  }
}

const blobToBase64 = blob => new Promise((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result).split(',')[1])
  r.onerror = () => reject(r.error)
  r.readAsDataURL(blob)
})

/**
 * Opens the OS share sheet with the clip. Saving to the gallery or files is done from that sheet, so the app
 * asks for no storage or photo-library permission. Returns 'shared' | 'cancelled' | 'unsupported'.
 */
export async function shareClip(blob, date = new Date()) {
  const name = clipFileName(blob.type, date)
  if (Capacitor.isNativePlatform()) {
    const path = `${CACHE_DIR}/${name}`
    try {
      const { uri } = await Filesystem.writeFile({ path, data: await blobToBase64(blob), directory: Directory.Cache, recursive: true })
      await Share.share({ title: '프렌젤 거울 영상', files: [uri] })
      return 'shared'
    } catch (e) {
      return /cancel/i.test(String(e?.message || e)) ? 'cancelled' : Promise.reject(e)
    } finally {
      await clearClipCache()
    }
  }
  const file = new File([blob], name, { type: blob.type })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: '프렌젤 거울 영상' }); return 'shared' } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; throw e }
  }
  return 'unsupported'
}

/** Web fallback: download the clip. */
export function downloadClip(blob, date = new Date()) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = clipFileName(blob.type, date)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

/** Removes any clip file left in the cache (after sharing, on leaving, at app start). Never throws. */
export async function clearClipCache() {
  if (!Capacitor.isNativePlatform()) return
  try { await Filesystem.rmdir({ path: CACHE_DIR, directory: Directory.Cache, recursive: true }) } catch { /* nothing to remove */ }
}
