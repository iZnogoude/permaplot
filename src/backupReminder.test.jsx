// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { db, setSetting } from './db/database'
import { violations, doublures } from './a11y/axe'
import { deviceStore } from './autoBackup'
import { backupReminder, downloadBackup, lastDownload, snoozeReminder } from './backupReminder'

doublures()

const DAY = 24 * 3600 * 1000
const KEY = 'permaplot.backupReminder'
const now = Date.now()
const remember = values => localStorage.setItem(KEY, JSON.stringify(values))

beforeEach(async () => {
  for (const t of db.tables) await t.clear()
  localStorage.clear()
  await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
  await setSetting('wizardDone', true)
  URL.createObjectURL = vi.fn(() => 'blob:test')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); delete globalThis.showDirectoryPicker })

describe('when to remind', () => {
  it('never downloaded: 7 days after the garden was first seen here', async () => {
    expect(await backupReminder(now)).toBeNull()
    expect(await backupReminder(now + 6.9 * DAY)).toBeNull()
    expect(await backupReminder(now + 7 * DAY)).toEqual({ days: null })
  })

  it('no garden: nothing, and the 7 days do not start', async () => {
    await setSetting('wizardDone', false)
    expect(await backupReminder(now)).toBeNull()
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('downloaded: after 7 days, only if the garden has changed', async () => {
    await downloadBackup()
    expect(lastDownload()).toBeGreaterThanOrEqual(now)
    expect(await backupReminder(now + 30 * DAY)).toBeNull()
    await db.niveaux.add({ nom: 'New' })
    expect(await backupReminder(now + 6 * DAY)).toBeNull()
    expect(await backupReminder(lastDownload() + 8.5 * DAY)).toEqual({ days: 8 })
  })

  it('put off until the next day', async () => {
    remember({ since: now - 10 * DAY })
    snoozeReminder(now)
    expect(await backupReminder(now + 0.9 * DAY)).toBeNull()
    expect(await backupReminder(now + 1.1 * DAY)).toEqual({ days: null })
  })

  it('nothing when an automatic backup is set up', async () => {
    remember({ since: now - 10 * DAY })
    globalThis.showDirectoryPicker = () => {}
    const get = vi.spyOn(deviceStore, 'get').mockResolvedValue({ device: 'ab12' })
    expect(await backupReminder(now)).toBeNull()
    get.mockResolvedValue(undefined)
    expect(await backupReminder(now)).toEqual({ days: null })
  })

  it('damaged or blocked storage: no error', async () => {
    localStorage.setItem(KEY, '{')
    expect(await backupReminder(now)).toBeNull()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(await backupReminder(now + 30 * DAY)).toBeNull()
    await downloadBackup()
  })
})

describe('on screen', () => {
  const notice = () => screen.queryByRole('region', { name: 'Rappel de sauvegarde' })

  it('shown on the plan; downloading removes it; passes axe', async () => {
    const u = userEvent.setup()
    remember({ since: now - 40 * DAY, downloadedAt: now - 12 * DAY, content: 'old' })
    render(<App />)
    await waitFor(() => expect(notice()).toBeTruthy())
    expect(notice().textContent).toMatch(/dernière sauvegarde date d'il y a 12 jours/)
    expect(await violations(notice())).toEqual([])
    await u.click(screen.getByRole('button', { name: 'Télécharger une sauvegarde' }))
    await waitFor(() => expect(notice()).toBeNull())
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(1)
    await u.click(screen.getByRole('button', { name: 'Administration' }))
    await u.click(await screen.findByRole('button', { name: 'Sauvegarde' }))
    expect(await screen.findByText(/^Dernière sauvegarde téléchargée depuis ce navigateur : /)).toBeTruthy()
  })

  it('put off with the close button', async () => {
    const u = userEvent.setup()
    remember({ since: now - 10 * DAY })
    render(<App />)
    await u.click(await screen.findByRole('button', { name: 'Me le rappeler demain' }))
    await waitFor(() => expect(notice()).toBeNull())
    expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled()
  })

  it('a failed download is shown, and the reminder stays', async () => {
    const u = userEvent.setup()
    remember({ since: now - 10 * DAY })
    URL.createObjectURL = () => { throw new Error('no space') }
    render(<App />)
    await u.click(await screen.findByRole('button', { name: 'Télécharger une sauvegarde' }))
    await waitFor(() => expect(notice().textContent).toMatch(/Export impossible : no space/))
    expect(lastDownload()).toBeNull()
  })
})
