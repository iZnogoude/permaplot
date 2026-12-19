// @vitest-environment jsdom
// Administration, backup and About in English: no French left outside lang="fr", no
// accessibility problem.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import NETWORK from '../data/destinations-reseau.json'
import { db, setSetting } from '../db/database'
import { doublures } from '../a11y/axe'
import { plage, semainesGelee, germination, recolte, valeurSimple } from '../catalogue/format'
import { validerSauvegarde, resumeSauvegarde, exporterDonnees } from '../db/sauvegarde'
import i18n, { changeLanguage, DEFAULT_LANGUAGE } from './index'
import { openPage } from './frenchLeft'

doublures()

beforeEach(async () => {
  for (const t of db.tables) await t.clear()
  await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 90, lat: 48.8, lon: 2, altitude: 150 })
  await setSetting('wizardDone', true)
  const low = await db.niveaux.add({ nom: 'Low', altitudeCm: 0, x: 0, y: 0, w: 500, h: 300 })
  await db.cuves.bulkAdd([
    { nom: 'Tank 1', capaciteL: 1000, niveauId: low, hauteurSupportCm: 40, x: 80, y: 80 },
    { nom: 'Tank 2', capaciteL: 1000, hauteurSupportCm: 0, x: 80, y: 80 },
  ])
  await db.races.add({ nom: 'Sussex', ponteJour: 0.7, rusticite: 4, adaptation: 'Cold' })
  await db.poulailler.add({ capaciteMax: 6, occupants: [{ raceNom: 'Sussex', ponteJour: 0.7, nom: 'Kiki' }] })
  await changeLanguage('en')
})
afterEach(async () => { cleanup(); await changeLanguage(DEFAULT_LANGUAGE); localStorage.clear() })

const openTab = async name => {
  const page = await openPage('Administration')
  await page.u.click(screen.getByRole('button', { name }))
  return page
}

describe('administration in English', () => {
  it('every tab, with the map', async () => {
    await setSetting('carteActive', true)
    const { u, body, check } = await openPage('Administration')
    await screen.findByRole('application', { name: /OpenStreetMap map of the plot/ })
    expect(body.textContent).toMatch(/downloads its tiles from tile\.openstreetmap\.org \(OpenStreetMap\)/)
    expect(body.textContent).toMatch(/suggests cycles of 3 or 4 years/)
    await check()
    for (const name of ['Levels', 'Tanks', 'Chicken coop', 'Plants', 'Companions', 'Breeds', 'Backup']) {
      await u.click(within(body).getByRole('button', { name }))
      await within(body).findAllByRole('heading', { level: 3 })
      await check()
    }
  })

  it('names new objects in English and explains refused values', async () => {
    const { u } = await openTab('Levels')
    await u.click(screen.getByRole('button', { name: 'Add' }))
    const altitude = await screen.findByLabelText('Altitude (cm) of level New level')
    fireEvent.blur(altitude, { target: { value: 'abc' } })
    expect(await screen.findByText(/^Level altitude: enter a number/)).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Chicken coop' }))
    expect(await screen.findByText('~0.7 eggs/day')).toBeTruthy()
  })
})

describe('plants in English', () => {
  it('sheet, correction and removal', async () => {
    const { u, body, check } = await openTab('Plants')
    await u.click(await screen.findByRole('button', { name: 'Open the sheet for Tomato' }))
    const row = name => screen.getByRole('row', { name }).textContent
    expect(row(/Sowing or planting outdoors/)).toMatch(/Plant out 1 to 2 weeks after the last frost/)
    expect(row(/Frost-tender/)).toMatch(/yes, frost-tender/)
    await check()
    await u.click(screen.getByRole('button', { name: 'Correct the sheet' }))
    await check()
    const set = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } })
    const save = () => u.click(screen.getByRole('button', { name: 'Save' }))
    set('Minimum spacing (cm)', '80')
    set('Maximum spacing (cm)', '70')
    await save()
    expect(screen.getByRole('alert').textContent).toBe('Spacing: the minimum must be less than or equal to the maximum.')
    set('Minimum spacing (cm)', '50.5')
    await save()
    expect((await screen.findByRole('row', { name: /Spacing/ })).textContent).toMatch(/50\.5 to 70 cmYour entryNo source/)
    expect(body.textContent).toMatch(/Catalogue, corrected/)
    await u.click(screen.getByRole('button', { name: 'Remove from the catalogue' }))
    await check()
    await u.click(screen.getByRole('button', { name: 'Confirm removal' }))
    await u.click(await screen.findByLabelText('Show removed plants'))
    expect(body.textContent).toMatch(/Catalogue, corrected · removed/)
  })

  it('other sheets: direct sowing, missing values, soil temperature', async () => {
    const { u, check } = await openTab('Plants')
    for (const name of ['Carrot', 'Basil', 'Pea', 'French bean (green bean)', 'Strawberry']) {
      await u.click(await screen.findByRole('button', { name: `Open the sheet for ${name}` }))
      await screen.findByRole('heading', { name, level: 3 })
      await check()
      await u.click(screen.getByRole('button', { name: 'Back to the list' }))
    }
  })

  it('values', () => {
    expect(plage({ min: 2 }, 'cm')).toBe('at least 2 cm')
    expect(semainesGelee({ min: -4, max: -2 })).toBe('2 to 4 weeks before the last frost')
    expect(semainesGelee({ min: -1, max: 2 })).toBe('from 1 week before to 2 weeks after the last frost')
    expect(semainesGelee({ min: 2, max: null })).toBe('2 weeks or more after the last frost')
    expect(germination({ min: 10, optimum: 29.5, plageOptimale: { min: 16, max: 29 }, max: 35 }))
      .toBe('min. 10 °C · optimum 29.5 °C (range 16 to 29 °C) · max. 35 °C')
    expect(recolte({ min: 60, max: 90, depuis: 'repiquage' })).toBe('60 to 90 days after planting out')
    expect(valeurSimple('rusticite', 'semi-rustique')).toBe('semi-hardy')
  })
})

describe('backup in English', () => {
  it('import, merge and replace', async () => {
    const file = async () => new File([JSON.stringify(await exporterDonnees())], 'backup.json', { type: 'application/json' })
    const { u, body, check } = await openTab('Backup')
    const choose = async f => u.upload(body.querySelector('input[type="file"]'), f)
    await choose(new File(['{nope'], 'x.json', { type: 'application/json' }))
    expect((await screen.findByRole('alert')).textContent).toBe('This file is not a readable JSON file.')
    await choose(await file())
    await screen.findByText('What should be done with this file?')
    expect(body.textContent).toMatch(/— exported on \d\d\/\d\d\/\d{4}/)
    expect(body.textContent).toMatch(/1 level, 2 tanks, 1 chicken coop/)
    await check()
    await u.click(screen.getByRole('button', { name: 'Merge with my garden' }))
    expect((await screen.findByRole('status')).textContent).toMatch(/^Merge complete: 3 items added, \d+ skipped \(/)
    await choose(await file())
    await u.click(await screen.findByLabelText(/^Replace/))
    await u.click(screen.getByRole('button', { name: 'Replace my data…' }))
    await screen.findByRole('alertdialog')
    await check()
    await u.click(screen.getByRole('button', { name: 'Yes, replace my data' }))
    expect((await screen.findByRole('status')).textContent).toMatch(/^Data replaced: \d+ rows imported\.$/)
  })

  it('damaged files', () => {
    const file = tables => ({ application: 'potager-manager', format: 1, schema: 1, tables })
    const refusal = f => { try { validerSauvegarde(f) } catch (e) { return e.message } }
    expect(refusal({})).toBe('This file is not a Permaplot backup.')
    expect(refusal({ ...file({}), schema: 999 })).toMatch(/newer version/)
    expect(refusal(file({ cuves: [{ id: 1 }, { id: 1 }] }))).toBe('Damaged backup: table "cuves": duplicate identifier 1.')
    expect(resumeSauvegarde(file({}))).toBe('no garden data')
  })
})

describe('About in English', () => {
  it('from the toolbar', async () => {
    const { body, check } = await openPage('About')
    expect(body.textContent).toMatch(/Free software under the GNU AGPL-3\.0 licence/)
    expect(body.textContent).toMatch(/Forecast: Open-Meteo\.com/)
    await check()
  })

  it('from the setup', async () => {
    await setSetting('wizardDone', false)
    const u = userEvent.setup()
    const { container } = render(<App />)
    await u.click(await screen.findByRole('button', { name: 'About and licences' }))
    expect((await screen.findByRole('heading', { name: 'About' })).closest('[lang="fr"]')).toBeNull()
    expect(container.textContent).toMatch(/Source code: https/)
  })

  it('names every online service that needs a credit', () => {
    for (const { id, fonction } of NETWORK.destinations.filter(d => d.statut === 'actif' && d.credit)) {
      expect(i18n.exists(`about.services.${id}`), id).toBe(true)
      expect(i18n.t(`about.services.${id}`, { lng: 'fr' })).toBe(fonction)
    }
  })
})
