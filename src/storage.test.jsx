// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { db, setSetting } from './db/database'
import { violations, doublures } from './a11y/axe'
import { isStorageProtected, protectStorage, protectStorageAtStart } from './storage'
import StorageProtection from './components/admin/StorageProtection'

doublures()

const DAY = 24 * 3600 * 1000
/** A browser that gives these answers, one per request. */
function browser(...answers) {
  let kept = false
  const storage = {
    persisted: vi.fn(async () => kept),
    persist: vi.fn(async () => (kept = answers.shift() ?? kept)),
  }
  Object.defineProperty(navigator, 'storage', { value: storage, configurable: true })
  return storage
}

beforeEach(async () => { for (const t of db.tables) await t.clear(); localStorage.clear() })
afterEach(() => { cleanup(); delete navigator.storage })

describe('requests for protection', () => {
  it('a browser that cannot protect: unknown, with no error', async () => {
    expect(await isStorageProtected()).toBeNull()
    expect(await protectStorage()).toBeNull()
    await protectStorageAtStart()
    expect(localStorage.length).toBe(1) // date of the explicit request only
  })

  it('a browser that fails: unknown, with no error', async () => {
    const storage = browser()
    storage.persisted.mockRejectedValue(new Error('blocked'))
    storage.persist.mockRejectedValue(new Error('blocked'))
    expect(await isStorageProtected()).toBeNull()
    expect(await protectStorage()).toBeNull()
  })

  it('at start-up: asks again after 30 days, and no more once accepted', async () => {
    const storage = browser(false, true)
    const now = Date.now()
    await protectStorageAtStart(now)
    await protectStorageAtStart(now + 29 * DAY)
    expect(storage.persist).toHaveBeenCalledTimes(1)
    await protectStorageAtStart(now + 31 * DAY)
    expect(storage.persist).toHaveBeenCalledTimes(2)
    await protectStorageAtStart(now + 365 * DAY)
    expect(storage.persist).toHaveBeenCalledTimes(2)
  })
})

describe('in the app', () => {
  it('asks nothing before there is a garden, then at start-up, without waiting for the answer', async () => {
    const storage = browser()
    render(<App />)
    await screen.findByRole('button', { name: 'Commencer' })
    expect(storage.persist).not.toHaveBeenCalled()
    cleanup()
    storage.persist.mockReturnValue(new Promise(() => {})) // the user has not answered yet
    await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
    await setSetting('wizardDone', true)
    render(<App />)
    await screen.findByRole('button', { name: 'Administration' })
    await waitFor(() => expect(storage.persist).toHaveBeenCalledTimes(1))
  })

  it('shows the state, a refusal, then the protection; passes axe', async () => {
    browser(false, true)
    const u = userEvent.setup()
    const { container } = render(<StorageProtection />)
    expect((await screen.findByRole('status')).textContent).toMatch(/^Non protégé/)
    expect(await violations(container)).toEqual([])
    await u.click(screen.getByRole('button', { name: 'Demander la protection' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/pas accepté pour l'instant/))
    await u.click(screen.getByRole('button', { name: 'Demander la protection' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/^Protégé/))
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows nothing when the browser cannot tell', async () => {
    const { container } = render(<StorageProtection />)
    await new Promise(r => setTimeout(r, 20))
    expect(container.textContent).toBe('')
  })
})
