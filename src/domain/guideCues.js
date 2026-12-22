// Decides how one cue is delivered under the current settings. Pure so the rules are testable.
// Voice wins when it is on and the file exists; otherwise the tone plays if sound is on. Vibration is independent.
export function cueOutput(id, catalog, settings, voiceAvailable = () => true) {
  const c = catalog.cues[id]
  if (!c) return null
  const voice = settings.voice && c.text && voiceAvailable(id) ? `audio/voice/${id}.wav` : null
  const tone = !voice && (settings.sound || (settings.voice && !voiceAvailable(id))) ? `audio/tones/${c.tone}.wav` : null
  const vibrate = settings.vibrate && c.vibrate.length ? c.vibrate : null
  return { id, voice, tone, file: voice || tone, vibrate }
}

/**
 * Screen mode for a session. 'off-ok': the device keeps guiding with the screen off. 'dim': keep the screen on and dark.
 * iOS can only keep going in the background while the ambient sound plays (see docs/GUIDE_AUDIO.md).
 */
export function screenMode({ native, platform, settings }) {
  if (settings.screen === 'dim' || !native) return 'dim'
  if (platform === 'ios' && !settings.ambient) return 'dim'
  return 'off-ok'
}

/** True when the current position is inside a hold: the next pending "breathe" comes before the next "hold-start". */
export function inHold(pending) {
  const next = pending.find(c => c.cue === 'breathe' || c.cue === 'hold-start')
  return next?.cue === 'breathe'
}
