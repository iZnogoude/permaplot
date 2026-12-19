// Protection of the garden's storage. By default a browser may erase the data of a site when the
// device runs out of space; a site can ask for its data to be kept. The browser decides: some ask
// the user, others accept or refuse without a word. Nothing is sent. This does not prevent the user
// from clearing the browser's data: backups are still needed.
const ASKED_KEY = 'permaplot.storageAsked'
const DAYS_BETWEEN_REQUESTS = 30

const manager = () => {
  const storage = globalThis.navigator?.storage
  return storage?.persist && storage?.persisted ? storage : null
}

/** true: protected; false: not protected; null: the browser cannot tell. */
export async function isStorageProtected() {
  try {
    return await manager()?.persisted() ?? null
  } catch {
    return null
  }
}

/** Asks the browser for protection. Same result as `isStorageProtected`. */
export async function protectStorage() {
  try {
    globalThis.localStorage?.setItem(ASKED_KEY, String(Date.now()))
  } catch { /* storage blocked */ }
  try {
    return await manager()?.persist() ?? null
  } catch {
    return null
  }
}

/**
 * At start-up, for a garden that is not protected yet. At most once every 30 days: a browser may
 * accept later what it refused at first, but one that asks the user must not do so every time.
 */
export async function protectStorageAtStart(now = Date.now()) {
  if (await isStorageProtected() !== false) return
  try {
    const asked = Number(globalThis.localStorage?.getItem(ASKED_KEY))
    if (asked && now - asked < DAYS_BETWEEN_REQUESTS * 24 * 3600 * 1000) return
  } catch { return } // the date cannot be kept: the button in Administration remains
  await protectStorage()
}
