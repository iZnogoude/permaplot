// @vitest-environment jsdom
// Reference sheets in the other languages: complete, and never applied to what the gardener typed.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import PLANTS from '../data/plantes.json'
import COMPANIONS from '../data/associations.json'
import { db, setSetting } from '../db/database'
import { doublures } from '../a11y/axe'
import { formulation } from '../catalogue/associations'
import { changeLanguage, DEFAULT_LANGUAGE } from './index'
import plantsEn from './sheets/plants.en.json'
import companionsEn from './sheets/companions.en.json'
import { plantName, familyName, storedFamily } from './sheets'
import { openPage } from './frenchLeft'

doublures()
beforeEach(() => changeLanguage('en'))
afterEach(async () => { cleanup(); await changeLanguage(DEFAULT_LANGUAGE); localStorage.clear() })

const numbers = text => (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map(n => n.replace(',', '.')).sort()

describe('English sheets', () => {
  it('every plant has a name, its family and its notes, with the same figures', () => {
    expect(Object.keys(plantsEn.plants)).toEqual(PLANTS.plantes.map(p => p.cle))
    for (const p of PLANTS.plantes) {
      const { name, notes = {} } = plantsEn.plants[p.cle]
      expect(name, p.cle).toBeTruthy()
      expect(plantsEn.families[p.famille.valeur], p.cle).toBeTruthy()
      const fields = Object.keys(p).filter(k => p[k]?.note)
      expect(Object.keys(notes), p.cle).toEqual(fields)
      for (const f of fields) expect(numbers(notes[f]), `${p.cle} ${f}`).toEqual(numbers(p[f].note))
    }
    expect(new Set(Object.values(plantsEn.plants).map(p => p.name)).size).toBe(PLANTS.plantes.length)
  })

  it('every companion planting entry has the same texts as in French, with the same figures', () => {
    expect(Object.keys(companionsEn)).toEqual(COMPANIONS.associations.map(a => a.cle))
    for (const a of COMPANIONS.associations) {
      const fields = ['affirmation', 'constat', 'mythe', 'note'].filter(f => a[f])
      expect(Object.keys(companionsEn[a.cle]), a.cle).toEqual(fields)
      for (const f of fields) expect(numbers(companionsEn[a.cle][f]), `${a.cle} ${f}`).toEqual(numbers(a[f]))
      // Shown after "Myth:" or "According to tradition:", in lower case: no proper name first
      const { affirmation, mythe = '' } = companionsEn[a.cle]
      for (const x of [mythe, a.niveau === 'tradition' ? affirmation : '']) expect(x, a.cle).not.toMatch(/^(French|Brussels|Swiss)/)
    }
  })
})

describe('at display time', () => {
  it('translates catalogue names, not those the gardener typed', async () => {
    const tomato = PLANTS.plantes.find(p => p.cle === 'tomate')
    expect(plantName(tomato)).toBe('Tomato')
    expect(plantName({ ...tomato, nom: 'Tomate de Mamie' })).toBe('Tomate de Mamie')
    expect(plantName({ nom: 'Tomate' })).toBe('Tomate')
    await changeLanguage('fr')
    expect(plantName(tomato)).toBe('Tomate')
  })

  it('keeps families in French in the database', () => {
    expect(familyName('Solanacées')).toBe('Solanaceae')
    expect(storedFamily(' solanaceae ')).toBe('Solanacées')
    expect(storedFamily('Mine')).toBe('Mine')
  })

  it('never states a tradition as a fact', () => {
    const entry = COMPANIONS.associations.find(a => a.cle === 'basilic-tomate')
    expect(formulation(entry)).toBe('According to tradition (not proven): basil and tomatoes protect each other.')
    expect(formulation({ raison: 'Seen here' })).toBe('No source: seen here')
    expect(formulation({})).toBe('No source: no explanation given.')
  })

  it('correcting a sheet in English leaves the French name and family untouched', async () => {
    for (const t of db.tables) await t.clear()
    await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
    await setSetting('wizardDone', true)
    const { u } = await openPage('Administration')
    await u.click(screen.getByRole('button', { name: 'Plants' }))
    await u.type(await screen.findByLabelText('Search for a plant'), 'zucc')
    await u.click(await screen.findByRole('button', { name: /Open the sheet for Courgette/ }))
    await u.click(screen.getByRole('button', { name: 'Correct the sheet' }))
    expect(screen.getByLabelText('Botanical family').value).toBe('Cucurbitaceae')
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'ok' } })
    await u.click(screen.getByRole('button', { name: 'Save' }))
    const stored = () => db.plantes.where('cle').equals('courgette').first()
    await waitFor(async () => expect((await stored()).notes).toBe('ok'))
    const { nom, famille } = await stored()
    expect([nom, famille]).toEqual(["Courgette, courge d'été", { valeur: 'Cucurbitacées', source: 'gbif' }])
  })
})
