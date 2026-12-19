// Automatic backup: one file a day in a folder chosen by the gardener, rewritten after each change.
// If a cloud client (Drive, Nextcloud, Dropbox…) synchronises that folder, the backup goes with it:
// the app itself sends nothing. Only some browsers can write to a folder (File System Access API).
// Files are never deleted, and they are imported like any other backup.
import Dexie from 'dexie'
import { db, getSetting } from './db/database'
import { exporterDonnees } from './db/sauvegarde'

const DELAY = 5000 // ms without a change before writing
const ACCESS = { mode: 'readwrite' }

// The folder belongs to this device, not to the garden: it is kept in a database of its own, and so
// out of backups. Dexie rather than localStorage, which cannot hold a folder handle.
const deviceDb = new Dexie('PermaplotDevice')
deviceDb.version(1).stores({ values: '' })
export const deviceStore = {
  get: () => deviceDb.table('values').get('autoBackup'),
  set: value => deviceDb.table('values').put(value, 'autoBackup'),
  clear: () => deviceDb.table('values').delete('autoBackup'),
}

// ─── state shown on screen ───────────────────────────────────────────────────
// status: 'off' | 'active' | 'paused' (the browser wants a new permission) | 'missing' (folder
// moved or deleted) | 'error' (`reason` says why)
const OFF = { status: 'off', folder: '', savedAt: null, reason: '' }
let state = OFF
const listeners = new Set()
export const autoBackupState = () => state
export function onAutoBackup(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function show(status, config, reason = '') {
  state = config ? { status, folder: config.folder.name, savedAt: config.savedAt, reason } : OFF
  listeners.forEach(listener => listener())
}

export const canAutoBackup = () => typeof globalThis.showDirectoryPicker === 'function'

// ─── writing ─────────────────────────────────────────────────────────────────
const two = n => String(n).padStart(2, '0')
/** `device` keeps apart the files of two computers that share the same folder. */
export const autoBackupName = (device, date = new Date()) =>
  `permaplot-auto-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}-${device}.json`

export async function fingerprint(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('')
}

async function writeFile(folder, name, text) {
  const file = await folder.getFileHandle(name, { create: true })
  // The browser writes to a temporary file, which replaces the real one on close()
  const stream = await file.createWritable()
  try {
    await stream.write(text)
    await stream.close()
  } catch (e) {
    await stream.abort?.().catch(() => {})
    throw e
  }
}

async function save() {
  const config = await deviceStore.get() // read again: another tab may have saved, or stopped
  if (!config) return show('off', null)
  try {
    if (await config.folder.queryPermission(ACCESS) !== 'granted') return show('paused', config)
    if (!await getSetting('wizardDone')) return show('active', config) // no garden yet
    const backup = await db.transaction('r', db.tables, () => exporterDonnees())
    const content = await fingerprint(JSON.stringify(backup.tables))
    if (content === config.content) return show('active', config)
    await writeFile(config.folder, autoBackupName(config.device), JSON.stringify(backup))
    const saved = { ...config, content, savedAt: Date.now() }
    await deviceStore.set(saved)
    show('active', saved)
  } catch (e) {
    if (e.name === 'NotAllowedError') show('paused', config)
    else if (e.name === 'NotFoundError') show('missing', config)
    else show('error', config, e.message)
  }
}

// One at a time, between tabs too
let queue = Promise.resolve()
const inTurn = task => (queue = queue.then(() =>
  (globalThis.navigator?.locks ? navigator.locks.request('permaplot.autoBackup', task) : task())))

let timer = null
export function saveNow() {
  clearTimeout(timer)
  timer = null
  return inTurn(save)
}

// Dexie reports every write of every tab; keys look like idb://database/table/index
const ours = `idb://${db.name}/`
function onChange(parts) {
  if (!parts.all && !Object.keys(parts).some(key => key.startsWith(ours))) return
  clearTimeout(timer)
  timer = setTimeout(saveNow, DELAY)
}
const onHide = () => { if (document.visibilityState === 'hidden' && timer) saveNow() }

function watch(on) {
  Dexie.on.storagemutated.unsubscribe(onChange)
  document.removeEventListener('visibilitychange', onHide)
  if (!on) { clearTimeout(timer); timer = null; return }
  Dexie.on('storagemutated', onChange)
  document.addEventListener('visibilitychange', onHide)
}

// ─── actions ─────────────────────────────────────────────────────────────────
/** At start-up: resumes, and catches up with changes made just before the app was closed. */
export async function startAutoBackup() {
  if (!canAutoBackup()) return
  try {
    if (!await deviceStore.get()) return
  } catch { return } // storage blocked: nothing was configured
  watch(true)
  await saveNow()
}

/** Asks for a folder, then writes a first backup. Must follow a click. */
export async function chooseBackupFolder() {
  let folder
  try {
    folder = await globalThis.showDirectoryPicker({ id: 'permaplot', startIn: 'documents', ...ACCESS })
  } catch (e) {
    if (e.name === 'AbortError') return // closed without choosing
    throw e
  }
  await inTurn(async () => {
    const device = (await deviceStore.get())?.device ?? crypto.randomUUID().slice(0, 4)
    await deviceStore.set({ folder, device, content: null, savedAt: null })
  })
  watch(true)
  await saveNow()
}

/** Asks the browser for the permission again. Must follow a click. */
export async function resumeAutoBackup() {
  const config = await deviceStore.get()
  if (config) await config.folder.requestPermission(ACCESS)
  await saveNow()
}

/** Stops; the files already written stay in the folder. */
export async function stopAutoBackup() {
  watch(false)
  await inTurn(() => deviceStore.clear())
  show('off', null)
}
