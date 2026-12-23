// Publishes the app bundle for live updates (adapted from ai-human-scanner/scripts/ota-publish.mjs).
// Usage: node scripts/ota-publish.mjs <build dir> [site dir, default = build dir]
// Writes <site>/ota/bundle-<version>.zip and <site>/ota/latest.json, which the store app reads on launch.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'

const [appDir, siteDir = appDir] = process.argv.slice(2).map(d => resolve(d))
const { homepage } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const siteUrl = (process.env.SITE_URL || homepage).replace(/\/?$/, '/')
const { name: label, version, nativeApi } = JSON.parse(readFileSync(join(appDir, 'ota-version.json'), 'utf8'))

// Zip a copy without the ota folder itself (the site may be the same folder). Only that folder: ota-version.json
// must stay in, or the updated app cannot tell which version it is and never updates again.
const otaDir = join(appDir, 'ota')
const staging = mkdtempSync(join(tmpdir(), 'frenzel-ota-'))
cpSync(appDir, staging, { recursive: true, filter: src => src !== otaDir && !src.startsWith(otaDir + sep) })
mkdirSync(join(siteDir, 'ota'), { recursive: true })
const name = `bundle-${version}.zip`
const zipPath = join(siteDir, 'ota', name)
rmSync(zipPath, { force: true })
// index.html must sit at the root of the zip.
if (process.platform === 'win32') execFileSync('C:/Windows/System32/tar.exe', ['-a', '-c', '-f', zipPath, '-C', staging, '.'])
else execFileSync('zip', ['-r', '-q', '-X', zipPath, '.'], { cwd: staging })
rmSync(staging, { recursive: true, force: true })

// The updater plugin refuses a bundle without a checksum: the SHA-256 of the zip, in hex.
const checksum = createHash('sha256').update(readFileSync(zipPath)).digest('hex')
const latest = { name: label, version, nativeApi, url: `${siteUrl}ota/${name}`, checksum, size: statSync(zipPath).size }
writeFileSync(join(siteDir, 'ota', 'latest.json'), JSON.stringify(latest, null, 2) + '\n')
console.log(latest)
