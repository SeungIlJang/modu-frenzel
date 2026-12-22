// Synthesizes the guide tones and the ambient water loop as 16-bit mono WAV files. No samples or recordings are used,
// so the sounds carry no third-party rights. Usage: node scripts/build-sounds.mjs
import { writeFileSync, mkdirSync } from 'node:fs'

const RATE = 22050
function wav(samples, file) {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) => data.writeInt16LE(Math.max(-1, Math.min(1, s)) * 32767 | 0, i * 2))
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24)
  h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40)
  writeFileSync(file, Buffer.concat([h, data]))
}
// A bell-like note: a few inharmonic partials with exponential decay and a short attack.
function bell(freq, seconds, { gain = 0.35, decay = 3 } = {}) {
  const n = Math.round(seconds * RATE), out = new Float32Array(n)
  const partials = [[1, 1], [2.01, 0.35], [3.02, 0.12], [4.2, 0.05]]
  for (let i = 0; i < n; i++) {
    const t = i / RATE, env = Math.min(1, t / 0.008) * Math.exp(-decay * t)
    out[i] = gain * env * partials.reduce((s, [m, a]) => s + a * Math.sin(2 * Math.PI * freq * m * t), 0)
  }
  return out
}
const mix = (len, parts) => {
  const out = new Float32Array(Math.round(len * RATE))
  for (const [at, buf] of parts) buf.forEach((v, i) => { const j = i + Math.round(at * RATE); if (j < out.length) out[j] += v })
  return out
}
const dir = 'public/audio/tones'
mkdirSync(dir, { recursive: true })
wav(bell(660, 1.2), `${dir}/soft.wav`)
wav(bell(1320, 0.18, { gain: 0.3, decay: 25 }), `${dir}/tick.wav`)
wav(bell(880, 1.2, { gain: 0.4 }), `${dir}/high.wav`)
wav(mix(1.5, [[0, bell(784, 1.0, { gain: 0.4 })], [0.35, bell(988, 1.1, { gain: 0.4 })]]), `${dir}/double.wav`)
wav(mix(2.2, [[0, bell(784, 1.2)], [0.4, bell(659, 1.2)], [0.8, bell(523, 1.4)]]), `${dir}/end.wav`)

// Ambient: low-passed noise swelling like slow waves (8 s period). The loop length is a whole number of wave
// periods and the end is cross-faded into the start, so it repeats without a click.
const seconds = 24, n = seconds * RATE, fade = 2 * RATE
let seed = 7
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1
const raw = new Float32Array(n + fade)
let lp1 = 0, lp2 = 0
for (let i = 0; i < raw.length; i++) {
  lp1 += 0.06 * (rnd() - lp1)
  lp2 += 0.06 * (lp1 - lp2)
  const t = i / RATE, wave = 0.55 + 0.45 * Math.sin(2 * Math.PI * t / 8 - Math.PI / 2)
  raw[i] = lp2 * wave * 2.2
}
const loop = new Float32Array(n)
for (let i = 0; i < n; i++) loop[i] = i < fade ? raw[i] * (i / fade) + raw[n + i] * (1 - i / fade) : raw[i]
const peak = loop.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
wav(loop.map(v => (v / peak) * 0.25), 'public/audio/ambient-water.wav')
console.log('tones and ambient written')
