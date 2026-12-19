// Reminder to download a backup, for browsers without automatic backup (src/autoBackup.js): shown
// when the garden has changed and the last download is at least 7 days old. The dates belong to
// this device: they are kept in localStorage, outside backups. If it is blocked, no reminder.
import { db, getSetting } from './db/database'
import { exporterDonnees, nomFichierSauvegarde } from './db/sauvegarde'
import { canAutoBackup, deviceStore, fingerprint } from './autoBackup'

const KEY = 'permaplot.backupReminder'
const DAY = 24 * 3600 * 1000
export const DAYS_BEFORE_REMINDER = 7

// { since: first time a garden was seen here, downloadedAt, content: fingerprint, snoozedUntil }
function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {}
  } catch {
    return {}
  }
}
const listeners = new Set()
export function onBackupReminder(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function write(changes) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), ...changes }))
  } catch { /* storage blocked */ }
  listeners.forEach(listener => listener())
}

const contentOf = async backup => {
  try {
    return await fingerprint(JSON.stringify(backup.tables))
  } catch {
    return null // unknown: counts as changed
  }
}

/** Date (ms) of the last backup downloaded from this browser, or null. */
export const lastDownload = () => read().downloadedAt ?? null

/** Downloads all the data as a JSON file. The browser does not say whether the file was kept. */
export async function downloadBackup() {
  const backup = await exporterDonnees()
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nomFichierSauvegarde()
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  write({ downloadedAt: Date.now(), content: await contentOf(backup), snoozedUntil: null })
}

export const snoozeReminder = (now = Date.now()) => write({ snoozedUntil: now + DAY })

/** null when there is nothing to say, otherwise { days } since the last download (null: never). */
export async function backupReminder(now = Date.now()) {
  if (!await getSetting('wizardDone')) return null
  const { since, downloadedAt, content, snoozedUntil } = read()
  if (!since) write({ since: now })
  const from = downloadedAt ?? since ?? now
  if (now - from < DAYS_BEFORE_REMINDER * DAY || now < snoozedUntil) return null
  // An automatic backup has its own notice when it stops working
  if (canAutoBackup() && await deviceStore.get().catch(() => null)) return null
  if (content && content === await contentOf(await db.transaction('r', db.tables, () => exporterDonnees()))) return null
  return { days: downloadedAt ? Math.floor((now - downloadedAt) / DAY) : null }
}
