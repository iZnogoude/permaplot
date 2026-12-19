// Takes the README screenshots, in each language, from an example garden made for the purpose.
// Run `npm run build`, then `npm run screenshots`. Needs Google Chrome or Chromium: set
// CHROME to its path if it is not found. Nothing is read from or written to your own garden:
// the browser profile is temporary.
/* global indexedDB, document, requestAnimationFrame */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CHROME = process.env.CHROME ?? 'google-chrome'
const TODAY = '2026-05-15T10:00:00' // fixed, so that pictures only change when the app does

// ─── example garden ──────────────────────────────────────────────────────────
const NAMES = {
  en: { garden: 'Example garden', low: 'Lower terrace', high: 'Upper terrace', beds: ['Tomatoes', 'Courgettes', 'Beans', 'Lettuces', 'Carrots', 'Leeks'], trees: ['Apple tree', 'Plum tree', 'Fig tree'], tanks: ['North tank', 'South tank'] },
  fr: { garden: 'Potager d’exemple', low: 'Terrasse basse', high: 'Terrasse haute', beds: ['Tomates', 'Courgettes', 'Haricots', 'Laitues', 'Carottes', 'Poireaux'], trees: ['Pommier', 'Prunier', 'Figuier'], tanks: ['Cuve nord', 'Cuve sud'] },
}
const CROPS = [['tomate', 'basilic'], ['courgette'], ['haricot-vert'], ['laitue', 'radis'], ['carotte'], ['poireau']]

function exampleGarden(names) {
  const beds = names.beds.map((nom, i) => ({
    id: i + 1, nom, largeurCm: 120, longueurCm: 400, x: 250 + i * 276, y: 170, niveauId: 1, type: 'pleine-terre', connexion: i < 4 ? 'connecte' : 'nonconn',
  }))
  return {
    settings: {
      terrain: { nom: names.garden, longueur: 20, largeur: 14, nord: 0, lat: 45, lon: 1, altitude: 150 },
      gel: { derniere: { mediane: '04-15', quintile: '04-30' }, premiere: '11-05', risque: 'mediane' },
      wizardDone: true,
    },
    tables: {
      niveaux: [
        { id: 1, nom: names.low, altitudeCm: 0, x: 0, y: 0, w: 2000, h: 750 },
        { id: 2, nom: names.high, altitudeCm: 150, x: 0, y: 750, w: 2000, h: 650 },
      ],
      planches: beds,
      arbres: names.trees.map((essence, i) => ({ id: i + 1, essence, hauteurCm: 400, rayonCouronneM: 1.6, x: 950 + i * 400, y: 1070 })),
      cuves: names.tanks.map((nom, i) => ({ id: i + 1, nom, capaciteL: 1000, niveauId: 2, hauteurSupportCm: 40, hauteurCuveCm: 100, x: 80 + i * 170, y: 830 })),
      poulailler: [{ id: 1, capaciteMax: 6, surfaceInterieurM2: 4, surfaceParcours: 20, occupants: [], x: 480, y: 830 }],
      connexions: beds.slice(0, 4).map((b, i) => ({ id: i + 1, sourceId: i < 2 ? 1 : 2, sourceType: 'cuve', cibleId: b.id, cibleType: 'planche' })),
    },
    crops: CROPS.flatMap((cles, i) => cles.map(cle => ({ plancheId: i + 1, cle, saison: Number(TODAY.slice(0, 4)) }))),
  }
}

// Runs in the page: fills the app's own (temporary) database
async function fill({ settings, tables, crops }) {
  const done = request => new Promise((ok, ko) => { request.onsuccess = () => ok(request.result); request.onerror = () => ko(request.error) })
  const base = await done(indexedDB.open('PotagerManagerV2'))
  const names = ['settings', 'plantes', 'cultures', ...Object.keys(tables)]
  const tx = base.transaction(names, 'readwrite')
  const finished = new Promise((ok, ko) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => ko(tx.error) })
  for (const [key, value] of Object.entries(settings)) tx.objectStore('settings').add({ key, value })
  for (const [name, rows] of Object.entries(tables)) for (const row of rows) tx.objectStore(name).add(row)
  const plants = new Map((await done(tx.objectStore('plantes').getAll())).map(p => [p.cle, p.id]))
  for (const { cle, ...crop } of crops) {
    if (!plants.has(cle)) throw new Error(`Unknown plant: ${cle}`)
    tx.objectStore('cultures').add({ ...crop, planteId: plants.get(cle), dateSemis: null, datePlantation: null, quantite: null, surfaceM2: null })
  }
  await finished
  base.close()
}

// ─── browser (Chrome DevTools protocol) ──────────────────────────────────────
async function openBrowser() {
  const profile = mkdtempSync(join(tmpdir(), 'permaplot-'))
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--hide-scrollbars', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  // `close`, not `exit`: Chrome's child processes share stderr and may still write to the profile
  const exited = new Promise(ok => { chrome.on('close', ok); chrome.on('error', ok) })
  const close = async () => {
    chrome.kill()
    await exited
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  }
  try {
    const port = await new Promise((ok, ko) => {
      let text = ''
      chrome.stderr.on('data', d => { text += d; const m = text.match(/ws:\/\/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]) })
      exited.then(() => ko(new Error(`Chrome did not start (${CHROME}): set CHROME to its path. ${text}`)))
    })
    const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page')
    const ws = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko })
    const pending = new Map()
    let id = 0, loaded = () => {}
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data)
      if (m.id) { pending.get(m.id)(m); pending.delete(m.id) } else if (m.method === 'Page.loadEventFired') loaded()
    }
    const send = async (method, params = {}) => {
      const r = await new Promise(ok => { pending.set(++id, ok); ws.send(JSON.stringify({ id, method, params })) })
      if (r.error) throw new Error(`${method}: ${r.error.message}`)
      return r.result
    }
    const run = async expression => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
      return r.result.value
    }
    const load = async (method, params) => { const l = new Promise(ok => { loaded = ok }); await send(method, params); await l }
    await send('Page.enable')
    return { send, run, load, close }
  } catch (e) {
    await close()
    throw e
  }
}

// Runs in the page: waits for an element, up to 10 s
function waitFor(selector) {
  return new Promise((ok, ko) => {
    const start = performance.now()
    const look = () => {
      const el = document.querySelector(selector)
      if (el) ok(el)
      else if (performance.now() - start > 10000) ko(new Error(`Not found: ${selector}`))
      else requestAnimationFrame(look)
    }
    look()
  })
}
const call = (f, ...args) => `(${f})(${args.map(a => JSON.stringify(a)).join(', ')})`

// ─── pictures ────────────────────────────────────────────────────────────────
// `page` is the position of the page's button in the toolbar (PAGES in Toolbar.jsx)
const PICTURES = [
  { name: 'calendar', page: 4, ready: '.ligne-calendrier' },
  { name: 'watering', page: 14, ready: '.page-scroll h2, .page-scroll h3' },
  // Last: the plan is drawn once, so the font must already be loaded when it opens
  { name: 'plan', page: 1, ready: '.canvas-container canvas' },
]

async function main() {
  const server = await preview({ root: ROOT, logLevel: 'error', preview: { host: '127.0.0.1', port: 0 } })
  let browser
  try {
    const url = `http://127.0.0.1:${server.httpServer.address().port}/permaplot/`
    browser = await openBrowser()
    const { send, run, load } = browser
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `{ const shift = new Date('${TODAY}') - Date.now(); const Real = Date; globalThis.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + shift) } static now() { return Real.now() + shift } } }`,
    })
    for (const language of Object.keys(NAMES)) {
      const folder = join(ROOT, 'docs/screenshots', language)
      mkdirSync(folder, { recursive: true })
      await load('Page.navigate', { url })
      await run(`${call(waitFor, '.wizard-container')}.then(() => true)`)
      await run(`localStorage.setItem('permaplot.language', '${language}'); ${call(fill, exampleGarden(NAMES[language]))}`)
      await load('Page.reload')
      for (const { name, page, ready } of PICTURES) {
        await run(`${call(waitFor, `.nav-btn:nth-child(${page})`)}.then(b => { b.click(); b.blur() })`)
        await run(`${call(waitFor, ready)}.then(() => document.fonts.ready).then(() => Promise.allSettled(document.getAnimations().map(a => a.finished))).then(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok(true)))))`)
        const { data } = await send('Page.captureScreenshot')
        writeFileSync(join(folder, `${name}.png`), Buffer.from(data, 'base64'))
        console.log(`docs/screenshots/${language}/${name}.png`)
      }
      await load('Page.navigate', { url: 'about:blank' })
      await send('Storage.clearDataForOrigin', { origin: new URL(url).origin, storageTypes: 'all' })
    }
  } finally {
    await browser?.close()
    await server.close()
  }
}
await main()
process.exit()
