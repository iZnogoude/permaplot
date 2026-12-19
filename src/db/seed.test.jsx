// @vitest-environment jsdom
import { StrictMode } from 'react'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import App from '../App'
import { doublures } from '../a11y/axe'
import { db, getSetting, seedDefaultData } from './database'

doublures()

beforeEach(async () => { for (const t of db.tables) await t.clear() })
afterEach(cleanup)

describe('starting data (issue 48)', () => {
  it('is added once when two tabs open the app for the first time together', async () => {
    await Promise.all([seedDefaultData(), seedDefaultData()])
    expect(await db.races.count()).toBe(8)
    expect(await db.settings.where('key').equals('seeded').count()).toBe(1)
  })

  it('is not added again once the gardener has deleted it', async () => {
    await seedDefaultData()
    await db.races.clear()
    await seedDefaultData()
    expect(await db.races.count()).toBe(0)
    expect(await getSetting('seeded')).toBe(true)
  })

  it('has no duplicate after a start in strict mode, which runs effects twice', async () => {
    render(<StrictMode><App /></StrictMode>)
    await screen.findByRole('button', { name: 'Commencer' })
    await waitFor(async () => expect(await db.ravageurs.count()).toBeGreaterThan(0))
    for (const [table, key] of [['races', 'nom'], ['plantes', 'cle'], ['associations', 'cle'], ['ravageurs', 'cle']]) {
      const values = (await db.table(table).toArray()).map(row => row[key])
      expect(values.length, table).toBeGreaterThan(0)
      expect(new Set(values).size, table).toBe(values.length)
    }
  })
})
