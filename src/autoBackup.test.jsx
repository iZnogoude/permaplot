// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { db, setSetting } from './db/database'
import { importerDonnees } from './db/sauvegarde'
import { violations, doublures } from './a11y/axe'
import {
  autoBackupName, autoBackupState, chooseBackupFolder, deviceStore, resumeAutoBackup, saveNow,
  startAutoBackup, stopAutoBackup,
} from './autoBackup'
import AutoBackup, { AutoBackupNotice } from './components/admin/AutoBackup'

doublures()

const failure = (name, message = name) => Object.assign(new Error(message), { name })

/** A folder in memory. `breaks` makes the next writes fail. */
function fakeFolder(name = 'Garden') {
  const folder = {
    name, files: {}, permission: 'granted', breaks: null, writes: 0,
    queryPermission: async () => folder.permission,
    requestPermission: vi.fn(async () => (folder.permission = 'granted')),
    getFileHandle: async file => {
      if (folder.breaks) throw folder.breaks
      let text = ''
      return {
        createWritable: async () => ({
          write: async t => { text = t },
          close: async () => { folder.files[file] = text; folder.writes++ },
          abort: async () => {},
        }),
      }
    },
  }
  return folder
}
const saved = folder => JSON.parse(Object.values(folder.files).at(-1))

let folder
beforeEach(async () => {
  for (const t of db.tables) await t.clear()
  await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
  await setSetting('wizardDone', true)
  // A fake folder holds functions, which the simulated database cannot store
  let stored
  vi.spyOn(deviceStore, 'get').mockImplementation(async () => stored)
  vi.spyOn(deviceStore, 'set').mockImplementation(async v => { stored = v })
  vi.spyOn(deviceStore, 'clear').mockImplementation(async () => { stored = undefined })
  folder = fakeFolder()
  globalThis.showDirectoryPicker = vi.fn(async () => folder)
})
afterEach(async () => {
  cleanup()
  await stopAutoBackup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  delete globalThis.showDirectoryPicker
})

describe('backup files', () => {
  it('one name a day and per device', () => {
    expect(autoBackupName('ab12', new Date(2026, 0, 5))).toBe('permaplot-auto-2026-01-05-ab12.json')
  })

  it('writes everything at once, in a file that can be imported', async () => {
    await db.niveaux.add({ nom: 'Terrace' })
    await chooseBackupFolder()
    expect(autoBackupState()).toMatchObject({ status: 'active', folder: 'Garden' })
    expect(Object.keys(folder.files)).toEqual([expect.stringMatching(/^permaplot-auto-\d{4}-\d\d-\d\d-[0-9a-f]{4}\.json$/)])
    await db.niveaux.clear()
    await importerDonnees(saved(folder), 'remplacer')
    expect((await db.niveaux.toArray()).map(n => n.nom)).toEqual(['Terrace'])
  })

  it('does not contain the folder, and writes nothing when nothing has changed', async () => {
    await chooseBackupFolder()
    expect(JSON.stringify(saved(folder))).not.toMatch(/Garden|autoBackup/)
    await saveNow()
    await startAutoBackup()
    expect(folder.writes).toBe(1)
  })

  it('writes after a change, once for several changes close together', async () => {
    await chooseBackupFolder()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await db.niveaux.add({ nom: 'A' })
    await db.niveaux.add({ nom: 'B' })
    expect(folder.writes).toBe(1)
    vi.advanceTimersByTime(5000)
    vi.useRealTimers()
    await waitFor(() => expect(folder.writes).toBe(2))
    expect(saved(folder).tables.niveaux).toHaveLength(2)
  })

  it('does not wait when the page is hidden', async () => {
    await chooseBackupFolder()
    await db.niveaux.add({ nom: 'A' })
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    await waitFor(() => expect(folder.writes).toBe(2))
  })

  it('catches up at start-up with a change made just before closing', async () => {
    await chooseBackupFolder()
    await db.niveaux.add({ nom: 'Late' })
    await startAutoBackup()
    expect(saved(folder).tables.niveaux).toHaveLength(1)
  })

  it('writes nothing before there is a garden', async () => {
    await setSetting('wizardDone', false)
    await chooseBackupFolder()
    expect(folder.writes).toBe(0)
  })

  it('stops, and keeps the files', async () => {
    await chooseBackupFolder()
    await stopAutoBackup()
    await db.niveaux.add({ nom: 'A' })
    await saveNow()
    expect(folder.writes).toBe(1)
    expect(Object.keys(folder.files)).toHaveLength(1)
    expect(autoBackupState().status).toBe('off')
  })
})

describe('when it goes wrong', () => {
  it('permission to give again: paused, then resumed', async () => {
    await chooseBackupFolder()
    folder.permission = 'prompt'
    await db.niveaux.add({ nom: 'A' })
    await startAutoBackup()
    expect(autoBackupState().status).toBe('paused')
    expect(folder.requestPermission).not.toHaveBeenCalled()
    await resumeAutoBackup()
    expect(autoBackupState().status).toBe('active')
    expect(folder.writes).toBe(2)
  })

  it('folder deleted, then disk full: says so, keeps trying', async () => {
    await chooseBackupFolder()
    await db.niveaux.add({ nom: 'A' })
    folder.breaks = failure('NotFoundError')
    await saveNow()
    expect(autoBackupState().status).toBe('missing')
    folder.breaks = failure('QuotaExceededError', 'Disk full')
    await saveNow()
    expect(autoBackupState()).toMatchObject({ status: 'error', reason: 'Disk full' })
    folder.breaks = null
    await saveNow()
    expect(autoBackupState().status).toBe('active')
    expect(folder.writes).toBe(2)
  })

  it('choice cancelled: nothing changes', async () => {
    globalThis.showDirectoryPicker.mockRejectedValue(failure('AbortError'))
    await chooseBackupFolder()
    expect(autoBackupState().status).toBe('off')
  })
})

describe('on screen', () => {
  it('Backup tab: choose, state, stop; passes axe', async () => {
    const u = userEvent.setup()
    const { container } = render(<AutoBackup />)
    expect(await violations(container)).toEqual([])
    await u.click(screen.getByRole('button', { name: 'Choisir un dossier…' }))
    expect(await screen.findByText(/^Active dans le dossier « Garden »\. Dernière sauvegarde : /)).toBeTruthy()
    expect(await violations(container)).toEqual([])
    await u.click(screen.getByRole('button', { name: 'Arrêter' }))
    expect(await screen.findByRole('button', { name: 'Choisir un dossier…' })).toBeTruthy()
  })

  it('a browser that cannot: says so, with no button', () => {
    delete globalThis.showDirectoryPicker
    render(<AutoBackup />)
    expect(screen.getByText(/^Ce navigateur ne permet pas/)).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('a refusal by the browser is shown', async () => {
    const u = userEvent.setup()
    globalThis.showDirectoryPicker.mockRejectedValue(failure('SecurityError', 'Not allowed'))
    render(<AutoBackup />)
    await u.click(screen.getByRole('button', { name: 'Choisir un dossier…' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Action impossible : Not allowed')
  })

  it('in the app: notice on the plan when paused, gone once resumed', async () => {
    const u = userEvent.setup()
    await chooseBackupFolder()
    folder.permission = 'prompt'
    render(<App />)
    const notice = await screen.findByRole('region', { name: 'Sauvegarde automatique' })
    expect(notice.textContent).toMatch(/en pause/)
    expect(await violations(notice)).toEqual([])
    await u.click(screen.getByRole('button', { name: 'Reprendre la sauvegarde' }))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Sauvegarde automatique' })).toBeNull())
  })

  it('the notice can be hidden, and comes back for another problem', async () => {
    const u = userEvent.setup()
    await chooseBackupFolder()
    folder.permission = 'prompt'
    await act(saveNow)
    render(<AutoBackupNotice />)
    await u.click(screen.getByRole('button', { name: "Masquer pour l'instant" }))
    expect(screen.queryByRole('region')).toBeNull()
    folder.permission = 'granted'
    folder.breaks = failure('NotFoundError')
    await db.niveaux.add({ nom: 'A' })
    await act(saveNow)
    expect(screen.getByRole('region').textContent).toMatch(/introuvable/)
  })
})
