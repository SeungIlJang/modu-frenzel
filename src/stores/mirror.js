// The last recorded clip, in memory only. Cleared when leaving the mirror screens or when the app restarts.
import { shallowRef } from 'vue'

export const clip = shallowRef(null) // {blob, url, seconds, at}

export function setClip(blob, seconds) {
  clearClip()
  clip.value = { blob, url: URL.createObjectURL(blob), seconds, at: new Date() }
}

export function clearClip() {
  if (clip.value) URL.revokeObjectURL(clip.value.url)
  clip.value = null
}
