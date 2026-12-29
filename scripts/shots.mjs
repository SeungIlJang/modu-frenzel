// Captures every route of the running dev server with headless Edge over CDP.
// Based on ai-human-scanner/scripts/store-screenshots.mjs (same CDP launch), reduced to plain route captures.
// Animations are frozen so two runs can be compared pixel by pixel (scripts/compare-shots.mjs).
// Usage: node scripts/shots.mjs <dev server url> <output dir> [routes.json]
//   routes.json: [{ "name": "home", "path": "/", "setup": "optional JS run after load" }]
//   or { "init": "JS added to every new document before the app runs", "routes": [...] }
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

let [site, out, routesFile = 'scripts/routes.json'] = process.argv.slice(2)
if (!site || !out) throw new Error('Usage: node scripts/shots.mjs <url|self> <out dir> [routes.json]')
// "self" builds the app in development mode (dev-only routes included) and serves it from a small static server
// for the duration of the capture. A built copy is steadier than a dev server for long runs.
let server
if (site === 'self') {
  const { build } = await import('vite')
  const { createServer } = await import('node:http')
  const { extname, resolve } = await import('node:path')
  const root = resolve('.shots/site')
  process.env.NODE_ENV = 'development' // keeps import.meta.env.DEV true in the build
  await build({ mode: 'development', logLevel: 'warn', build: { outDir: root, emptyOutDir: true, minify: false } })
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' }
  server = createServer((req, res) => {
    const path = decodeURIComponent(req.url.split('?')[0])
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path))
    if (!file.startsWith(root)) { res.writeHead(403).end(); return }
    let body
    try { body = readFileSync(file) } catch { res.writeHead(404).end(); return }
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }).end(body)
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  site = `http://127.0.0.1:${server.address().port}/`
}
const routesJson = JSON.parse(readFileSync(routesFile, 'utf8'))
const routes = Array.isArray(routesJson) ? routesJson : routesJson.routes
// "seed": a saved-data file (relative to the routes file) written before every route, so each shot starts from the
// same records. "@-N" date strings become the local date N days ago. A reload inside a route keeps what the route saved.
const seedFile = Array.isArray(routesJson) ? null : routesJson.seed
const localDay = n => { const t = new Date(); t.setDate(t.getDate() + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }
const seed = seedFile ? readFileSync(join(dirname(routesFile), seedFile), 'utf8').replace(/"@(-?\d+)"/g, (_, n) => JSON.stringify(localDay(Number(n)))) : null
const seedScript = seed ? `if(!sessionStorage.getItem('__seeded')){localStorage.setItem('CapacitorStorage.modu-frenzel',${JSON.stringify(JSON.stringify(JSON.parse(seed)))});sessionStorage.setItem('__seeded','1')}` : ''
const init = (Array.isArray(routesJson) ? '' : routesJson.init || '') + ';' + seedScript
const browser = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const port = Number(process.env.CDP_PORT || 9334)
const width = Number(process.env.SHOT_WIDTH || 360), height = Number(process.env.SHOT_HEIGHT || 800), dsf = Number(process.env.SHOT_SCALE || 1)
const themes = (process.env.SHOT_THEMES || 'dark,light').split(',')
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

mkdirSync(out, { recursive: true })
const profile = mkdtempSync(join(tmpdir(), 'frenzel-shots-'))
const child = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--hide-scrollbars', '--no-first-run', ...(Array.isArray(routesJson) ? [] : routesJson.browserArgs || []), 'about:blank'], { stdio: 'ignore' })
let errors = 0
try {
  let target
  for (let attempt = 0; attempt < 40 && !target; attempt++) {
    await sleep(250)
    target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then(r => r.json()).catch(() => null)
  }
  if (!target) throw new Error('The browser did not start.')
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  let id = 0
  const pending = new Map()
  socket.onmessage = event => {
    const message = JSON.parse(event.data)
    if (message.method === 'Runtime.exceptionThrown') { errors++; console.error('page error:', message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text) }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') { errors++; console.error('page log:', message.params.entry.text, message.params.entry.url ?? '') }
    if (!pending.has(message.id)) return
    const { resolve, reject } = pending.get(message.id)
    pending.delete(message.id)
    message.error ? reject(new Error(message.error.message)) : resolve(message.result)
  }
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
  const run = async expression => {
    const result = await send('Runtime.evaluate', { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
    return result.result.value
  }
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dsf, mobile: true })
  const freeze = `const s=document.createElement('style');s.textContent='*,*:before,*:after{animation:none!important;transition:none!important;caret-color:transparent!important}';document.head.appendChild(s);`
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `${init};addEventListener('DOMContentLoaded',()=>{${freeze}})` })
  // "grant": browser permissions given without a prompt, e.g. ["videoCapture"] for the fake camera.
  if (!Array.isArray(routesJson) && routesJson.grant) await send('Browser.grantPermissions', { permissions: routesJson.grant, origin: new URL(site).origin })
  await send('Page.navigate', { url: site })
  await sleep(1500)
  // A cold first load can take longer; a route started before the app is up lands on the wrong screen.
  for (let i = 0; i < 40 && !(await run("return !!document.querySelector('#app')?.children.length").catch(() => false)); i++) await sleep(250)
  for (const theme of themes) {
    for (const route of routes) {
      const url = `${site.replace(/[#/]+$/, '')}/#${route.path}`
      await send('Page.navigate', { url })
      // Hash navigation within the same document does not reload; force a fresh document (and fresh seed) per shot.
      await run("sessionStorage.clear(); location.reload()").catch(() => {})
      await sleep(700)
      await run(`await document.fonts.ready; document.documentElement.dataset.theme=${JSON.stringify(theme)}; ${route.clip ? "document.querySelector('.tabs')?.style.setProperty('display','none');" : ''}${route.setup || ''}; await new Promise(r=>setTimeout(r,${route.wait || 250}))`)
      // "after": reload the page as if the app was closed and opened again (saved data is kept), then run these steps.
      // "reopen": the path the app opens at after the restart (a closed app starts at its first screen, not where it was).
      if (route.after !== undefined) {
        await run(`${route.reopen ? `history.replaceState(null,'',location.pathname+'#${route.reopen}');` : ''}location.reload()`).catch(() => {})
        await sleep(900)
        await run(`await document.fonts.ready; document.documentElement.dataset.theme=${JSON.stringify(theme)}; ${route.after}; await new Promise(r=>setTimeout(r,250))`)
      }
      const full = route.full !== false
      const box = route.clip ? await run(`const r=document.querySelector(${JSON.stringify(route.clip)}).getBoundingClientRect();return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height}`) : null
      const size = await run('return {w:document.documentElement.scrollWidth,h:Math.max(document.documentElement.scrollHeight,innerHeight)}')
      const shot = await send('Page.captureScreenshot', box
        ? { format: 'png', captureBeyondViewport: true, clip: { ...box, scale: 1 } }
        : full
        ? { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: size.h, scale: 1 } }
        : { format: 'png' })
      writeFileSync(join(out, `${route.name}-${theme}.png`), Buffer.from(shot.data, 'base64'))
      process.stdout.write('.')
    }
  }
  console.log(`\n${routes.length * themes.length} shots in ${out}; page errors: ${errors}`)
  socket.close()
} finally {
  // Edge spawns helper processes; end the whole tree so no headless browser keeps the debugging port.
  if (process.platform === 'win32') {
    const { execSync } = await import('node:child_process')
    try { execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: 'ignore' }) } catch {}
    // Helpers such as the crash handler outlive the tree kill; end every process that uses this run's profile.
    const dir = profile.split(/[\\/]/).pop()
    try { execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"name='msedge.exe'\\" | Where-Object { $_.CommandLine -like '*${dir}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"`, { stdio: 'ignore' }) } catch {}
  } else child.kill()
  server?.close()
  await sleep(500)
  try { rmSync(profile, { recursive: true, force: true }) } catch {}
}
