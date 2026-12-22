// Makes the source images that @capacitor/assets turns into the Android and iOS icons and splash screens.
// Usage: npm run assets  (this script, then `capacitor-assets generate --assetPath assets --android --ios`).
// Pattern from modu-facegunghap/scripts/build-app-assets.mjs. The mark is resources/icon.svg (drawn for this app);
// no text is drawn, so it renders the same everywhere. Store icons are full squares: the OS cuts its own corners.
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const mark = readFileSync(new URL('../resources/icon.svg', import.meta.url), 'utf8')
const inner = mark.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
const motif = inner.replace(/<rect [^>]*\/>/, '') // the mark without its rounded background
const BG = '#071b27', LIGHT = '#f1f6f3'
const svg = (size, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`)
const out = new URL('../assets/', import.meta.url)
mkdirSync(out, { recursive: true })
const write = (name, size, body) => sharp(svg(size, body)).png().toFile(fileURLToPath(new URL(name, out)))
const center = (size, scale) => `translate(${(size - 1024 * scale) / 2} ${(size - 1024 * scale) / 2}) scale(${scale})`

await Promise.all([
  write('icon-only.png', 1024, `<rect width="1024" height="1024" fill="${BG}"/>${motif}`),
  // Android adaptive icon: the circle kept inside the middle 66% every launcher mask shows (r 337 → 0.9 × 337 < 338).
  write('icon-foreground.png', 1024, `<g transform="${center(1024, 0.9)}">${motif}</g>`),
  write('icon-background.png', 1024, `<rect width="1024" height="1024" fill="${BG}"/>`),
  // Splash: the mark in the middle of the app's dark background (the app opens in dark mode), and a light variant.
  write('splash.png', 2732, `<rect width="2732" height="2732" fill="${BG}"/><g transform="${center(2732, 0.6)}">${motif}</g>`),
  write('splash-dark.png', 2732, `<rect width="2732" height="2732" fill="${BG}"/><g transform="${center(2732, 0.6)}">${motif}</g>`),
])
// Website: favicon and home-screen icon.
mkdirSync(new URL('../public/icons/', import.meta.url), { recursive: true })
await sharp(svg(1024, `<rect width="1024" height="1024" fill="${BG}"/>${motif}`)).resize(180, 180).png().toFile(fileURLToPath(new URL('../public/icons/apple-touch-icon.png', import.meta.url)))
await sharp(svg(1024, inner)).resize(64, 64).png().toFile(fileURLToPath(new URL('../public/favicon.png', import.meta.url)))
console.log('assets/: icon-only, icon-foreground, icon-background, splash, splash-dark; public/icons/apple-touch-icon.png, public/favicon.png')
