// Compares two screenshot folders made by scripts/shots.mjs and writes diff images for any screen that changed.
// Usage: node scripts/compare-shots.mjs <before dir> <after dir> <diff dir>
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
const [before, after, diffDir] = process.argv.slice(2)
mkdirSync(diffDir, { recursive: true })
let changed = 0
for (const file of readdirSync(before).filter(f => f.endsWith('.png'))) {
  if (!existsSync(join(after, file))) { console.log('missing', file); changed++; continue }
  const a = PNG.sync.read(readFileSync(join(before, file))), b = PNG.sync.read(readFileSync(join(after, file)))
  if (a.width !== b.width || a.height !== b.height) { console.log('size', file, `${a.width}x${a.height} -> ${b.width}x${b.height}`); changed++; continue }
  const diff = new PNG({ width: a.width, height: a.height })
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.05 })
  if (n) { console.log('diff', file, n, 'px'); writeFileSync(join(diffDir, file), PNG.sync.write(diff)); changed++ }
}
console.log(changed ? `${changed} screens differ` : 'all screens identical')
