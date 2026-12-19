// @vitest-environment jsdom
// Reference sheets in the other languages: complete, and never applied to what the gardener typed.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import PLANTS from '../data/plantes.json'
import COMPANIONS from '../data/associations.json'
import PESTS from '../data/ravageurs.json'
import FRUITS from '../data/fruitiers.json'
import GREEN_MANURES from '../data/engrais-verts.json'
import SOURCES from '../data/sources.json'
import { db, setSetting, seedDefaultData } from '../db/database'
import { doublures } from '../a11y/axe'
import { formulation } from '../catalogue/associations'
import { ficheDeLEssence, formaterPlage } from '../catalogue/fruitiers'
import { changeLanguage, DEFAULT_LANGUAGE } from './index'
import plantsEn from './sheets/plants.en.json'
import companionsEn from './sheets/companions.en.json'
import pestsEn from './sheets/pests.en.json'
import fruitsEn from './sheets/fruits.en.json'
import greenManuresEn from './sheets/greenManures.en.json'
import breedsEn from './sheets/breeds.en.json'
import sourcesEn from './sheets/sources.en.json'
import { plantName, familyName, storedFamily } from './sheets'
import { frenchLeft, openPage } from './frenchLeft'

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

describe('pests, diseases and beneficial animals', () => {
  it('every sheet has the same texts as in French, with the same figures', () => {
    expect(Object.keys(pestsEn)).toEqual(PESTS.fiches.map(f => f.cle))
    for (const f of PESTS.fiches) {
      const french = { ...f, methodes: f.methodes.map(m => m.texte) }
      const fields = ['nom', 'hotes', 'mange', 'reconnaitre', 'favorise', 'methodes', 'sansMethode', 'remarque'].filter(k => french[k]?.length)
      expect(Object.keys(pestsEn[f.cle]), f.cle).toEqual(fields)
      for (const k of fields) {
        const [there, here] = [french[k], pestsEn[f.cle][k]].map(x => [x].flat().map(numbers))
        expect(here, `${f.cle} ${k}`).toEqual(there)
      }
    }
  })

  it('page: every sheet, then those of one plant', async () => {
    for (const t of db.tables) await t.clear()
    await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
    await setSetting('wizardDone', true)
    const { u, body, check } = await openPage('Pests and beneficial animals')
    await screen.findByText('Tomato blight')
    expect(body.querySelectorAll('.fiche-sante')).toHaveLength(PESTS.fiches.length)
    expect(await frenchLeft(body)).toEqual([])
    expect(screen.getByText(/copper wire/).closest('li').textContent).toMatch(/^Myth/)
    expect(screen.getByText(/horsetail decoction, which/i).closest('li').textContent).toMatch(/^Tradition/)
    await u.selectOptions(screen.getByLabelText('For the plant'), 'Melon')
    await screen.findByRole('heading', { name: 'What may attack it' })
    expect(screen.getByText('Hoverflies')).toBeTruthy()
    expect(screen.queryByText('Carrot fly')).toBeNull()
    await check()
    await u.selectOptions(screen.getByLabelText('For the plant'), 'Borage')
    await screen.findByText(/^No sheet mentions this plant/)
  })
})

describe('fruit trees, soft fruit and perennial herbs', () => {
  it('every sheet has the same texts as in French, with the same figures', () => {
    expect(Object.keys(fruitsEn.sheets)).toEqual(FRUITS.fiches.map(f => f.cle))
    for (const f of FRUITS.fiches) {
      const own = fruitsEn.sheets[f.cle]
      expect(own.nom && own.mots.length, f.cle).toBeTruthy()
      for (const k of ['espacement', 'taille', 'recolte', 'aSavoir', 'lacunes']) {
        expect((own[k] ?? []).map(numbers), `${f.cle} ${k}`).toEqual((f[k] ?? []).map(v => numbers(v.texte ?? v)))
      }
      for (const p of f.porteGreffes ?? []) expect(fruitsEn.vigour[p.vigueur], p.nom).toBeTruthy()
    }
  })

  it('finds the sheet of a tree by its English or French name, in both languages', async () => {
    const key = species => ficheDeLEssence(species)?.cle ?? null
    for (const language of ['en', 'fr']) {
      await changeLanguage(language)
      for (const f of FRUITS.fiches) expect(key(fruitsEn.sheets[f.cle].nom), f.cle).toBe(f.cle)
      expect(['Apple tree Cox', 'cherries', 'Red currant', 'Apple mint', 'Pommier'].map(key)).toEqual(['pommier', 'cerisier', 'groseillier', 'menthe', 'pommier'])
      expect(['Oak', 'Cherry laurel', 'Strawberry tree', 'Pineapple', 'Bay willow'].map(key)).toEqual([null, null, null, null, null])
    }
  })

  it('page: every sheet, with rootstocks and the trees on the plan', async () => {
    for (const t of db.tables) await t.clear()
    await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
    await setSetting('wizardDone', true)
    await db.arbres.bulkAdd([{ essence: 'Pear tree', x: 0, y: 0 }, { essence: 'Oak', x: 0, y: 0 }, { essence: '', x: 0, y: 0 }])
    const { body, check } = await openPage('Fruit trees and perennials')
    await screen.findByText('Pear tree: see the Pear sheet below')
    expect(body.textContent).toMatch(/Oak: no sheet.*Tree with no species: no sheet/)
    expect(body.querySelectorAll('.fiche-sante')).toHaveLength(FRUITS.fiches.length)
    expect(screen.getByRole('table', { name: 'Rootstocks for Pear', hidden: true }).textContent).toMatch(/Quince Cdwarfing2\.5 to 3 m3 m4 years/)
    expect(screen.getAllByText('Differing opinion').length).toBeGreaterThan(0)
    expect(formaterPlage({ min: 4.5, max: null })).toBe('more than 4.5 m')
    await check()
  }, 20000)
})

describe('green manures, sources and chicken breeds', () => {
  it('every green manure and rule has the same texts as in French, with the same figures', () => {
    expect(greenManuresEn.rules.map(numbers)).toEqual(GREEN_MANURES.regles.map(r => numbers(r.texte)))
    expect(Object.keys(greenManuresEn.species)).toEqual(GREEN_MANURES.especes.map(e => e.cle))
    for (const e of GREEN_MANURES.especes) {
      const own = greenManuresEn.species[e.cle]
      const values = list => (list ?? []).map(v => numbers(v.valeur ?? v))
      expect(own.nom, e.cle).toBeTruthy()
      expect(plantsEn.families[e.famille.valeur], e.cle).toBeTruthy()
      expect(numbers(own.semis), e.cle).toEqual(numbers(e.semis.texte))
      expect(own.enPlace && numbers(own.enPlace), e.cle).toEqual(e.enPlace && numbers(e.enPlace.valeur))
      for (const k of ['hiver', 'remarques']) expect(values(own[k]), `${e.cle} ${k}`).toEqual(values(e[k]))
    }
  })

  it('every source says in English what it is used for and its rights, with the same figures', () => {
    expect(Object.keys(sourcesEn)).toEqual(SOURCES.sources.map(s => s.id))
    for (const s of SOURCES.sources) {
      for (const [k, text] of Object.entries({ utiliseePour: '', droits: '', ...sourcesEn[s.id] })) {
        expect(text, `${s.id} ${k}`).toBeTruthy()
        expect(numbers(text), `${s.id} ${k}`).toEqual(numbers(String(s[k])))
      }
    }
  })

  it('breeds supplied with the app: translated on screen, stored in French', async () => {
    for (const t of db.tables) await t.clear()
    await seedDefaultData()
    for (const { adaptation } of await db.races.toArray()) expect(breedsEn.suitedTo[adaptation], adaptation).toBeTruthy()
    await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
    await setSetting('wizardDone', true)
    const { u } = await openPage('Administration')
    await u.click(screen.getByRole('button', { name: 'Breeds' }))
    const field = await screen.findByDisplayValue('Excellent for cold climates')
    const stored = async () => (await db.races.where('nom').equals('Wyandotte').first()).adaptation
    fireEvent.blur(field)
    await new Promise(r => setTimeout(r, 50))
    expect(await stored()).toBe('Excellent pour climat froid')
    fireEvent.blur(field, { target: { value: 'My cold yard' } })
    await waitFor(async () => expect(await stored()).toBe('My cold yard'))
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
