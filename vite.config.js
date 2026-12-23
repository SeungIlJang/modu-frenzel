import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
// Where the website, privacy policy and live-update files are published (GitHub Pages; no server of our own).
const siteUrl = (process.env.SITE_URL || pkg.homepage).replace(/\/?$/, '/')

// Every production build carries ota-version.json: a hash of the bundle's content (same content → same version),
// the readable version from package.json (raise it with each release), the native compatibility number, and the build time. The store app compares it with ota/latest.json.
// Pattern from ai-human-scanner (vite.config.js).
function otaVersion() {
  let outDir
  return {
    name: 'ota-version',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir },
    closeBundle() {
      if (process.env.NODE_ENV === 'development') return
      const hash = createHash('sha256')
      const walk = dir => readdirSync(dir).sort().forEach(name => {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) return walk(path)
        const rel = relative(outDir, path).replaceAll('\\', '/')
        if (rel === 'ota-version.json' || rel.startsWith('ota/')) return
        hash.update(rel).update(readFileSync(path))
      })
      walk(outDir)
      writeFileSync(join(outDir, 'ota-version.json'), JSON.stringify({ name: pkg.version, version: hash.digest('hex').slice(0, 16), nativeApi: pkg.liveUpdate.nativeApi, built: new Date().toISOString() }) + '\n')
    },
  }
}

// base './': the same build runs at the site's sub-path and at the root of the app's web view (hash routing).
export default defineConfig({ base: './', define: { __SITE_URL__: JSON.stringify(siteUrl), __NATIVE_API__: JSON.stringify(pkg.liveUpdate.nativeApi) }, plugins: [vue(), otaVersion()] })
