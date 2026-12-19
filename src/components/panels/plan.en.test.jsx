// @vitest-environment jsdom
// The plan in English: every editor of the right panel, with no French left outside the
// parts marked lang="fr" (data sheets), and no automatic accessibility problem.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../../App'
import { db, setSetting } from '../../db/database'
import { violations, doublures } from '../../a11y/axe'
import { changeLanguage, DEFAULT_LANGUAGE } from '../../i18n'
import { TYPES, UNITES } from '../../journal'
import { MECANISMES } from '../../catalogue/associations'
import { GROUPES_ROTATION } from '../../catalogue/format'
import { NIVEAUX } from '../../catalogue/catalogue'

doublures()

const year = new Date().getFullYear()

beforeEach(async () => {
  for (const t of db.tables) await t.clear()
  await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
  await setSetting('wizardDone', true)
  await db.niveaux.bulkAdd([{ id: 1, nom: 'Low', altitudeCm: 0, x: 0, y: 0 }, { id: 2, nom: 'High', altitudeCm: 200, x: 0, y: 400 }])
  await db.planches.add({ id: 1, nom: 'North bed', x: 0, y: 0, largeurCm: 200, longueurCm: 300, type: 'bac', profondeurCm: 45, zone: 1, niveauId: 1 })
  await db.cuves.add({ id: 1, nom: 'Blue tank', capaciteL: 1000, niveauId: 2, x: 500, y: 500 })
  await db.arbres.add({ id: 1, essence: 'Pommier', hauteurCm: 400, rayonCouronneM: 2, x: 900, y: 500 })
  await db.poulailler.add({ id: 1, capaciteMax: 6, occupants: [{ ponteJour: 4.25 }] })
  await db.secteurs.bulkAdd([
    { id: 1, type: 'vent', direction: 270, x: 0, y: 0 }, { id: 2, type: 'soleil', lever: 45, coucher: 315, x: 0, y: 0 },
    { id: 3, type: 'gel', rayonM: 2.5, x: 0, y: 0 }, { id: 4, type: 'ruissellement', x: 0, y: 0 },
  ])
  const potatoes = { famille: { valeur: 'Solanaceae' }, groupeRotation: { valeur: 'solanacees' } }
  await db.plantes.bulkAdd([{ id: 1, nom: 'Tomato', ...potatoes }, { id: 2, nom: 'Potato', ...potatoes }, { id: 3, nom: 'Fennel' }])
  await db.associations.add({ relation: 'defavorable', mecanisme: 'allelopathie', niveau: 'tradition', affirmation: 'Le fenouil gêne la tomate.', source: 'rhs-rotation', plantes1Ids: [1], plantes2Ids: [3], planteIds: [1, 3] })
  await db.cultures.bulkAdd([
    { plancheId: 1, planteId: 2, saison: year - 1 }, { plancheId: 1, planteId: 3, saison: year },
    { plancheId: 1, planteId: 1, saison: year, dateSemis: `${year}-03-05`, quantite: 1, surfaceM2: 1.5 },
  ])
  await db.journal.add({ plancheId: 1, type: 'recolte', date: `${year - 1}-08-09`, planteId: 2, quantite: 2.5, unite: 'piece', note: '' })
  await db.sol.add({ date: '2026-03-02', zone: null, boule: true, ruban: true, rubanCm: 6, coucheImpermeable: true })
  await changeLanguage('en')
})
afterEach(async () => { cleanup(); await changeLanguage(DEFAULT_LANGUAGE); localStorage.clear() })

// Accents or common French words in what is read or announced, outside lang="fr"
const FRENCH = /[àâçéèêëîïôûùœ«»]|\b(le|la|les|un|une|des|du|de|et|est|dans|avec|planche|cuve|niveau|arbre|poules?|semis|aucune?)\b/i
async function frenchLeft(panel) {
  // Names of catalogue plants are data: still in French
  const plants = new Set((await db.plantes.toArray()).filter(p => p.cle).map(p => p.nom))
  const copy = panel.cloneNode(true)
  copy.querySelectorAll('[lang="fr"], datalist').forEach(e => e.remove())
  const texts = [...copy.querySelectorAll('*')].flatMap(e => [
    ...[...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data),
    ...['aria-label', 'title', 'placeholder'].map(a => e.getAttribute(a) ?? ''),
  ])
  return texts.filter(x => !plants.has(x)).filter(x => FRENCH.test(x) || /\b[a-z]+\.[a-z]+[.\w]*[A-Z]\w*/.test(x))
}

async function openPlan() {
  const u = userEvent.setup()
  const { container } = render(<App />)
  await screen.findByRole('button', { name: /North bed/ })
  const panel = container.querySelector('.right-panel')
  const check = async () => {
    expect(await frenchLeft(panel)).toEqual([])
    expect(await violations(panel)).toEqual([])
  }
  return { u, panel, check, pick: name => u.click(within(panel).getByRole('button', { name })) }
}

describe('right panel in English', () => {
  it('bed: size, crops, journal and watering', async () => {
    const { u, panel, check, pick } = await openPlan()
    await pick(/^North bed/)
    expect(panel.textContent).toContain('This bed is 2 m wide: beyond about 1.5 m')
    expect(panel.textContent).toContain('Filling mix (40 cm deep): 2,400 L (600 L of organic matter, 400 L of washed river sand, 1,400 L of topsoil)')
    expect(panel.textContent).toContain('Zone 1 — visited daily (salad leaves, herbs, seedlings)')
    await within(panel).findByText(/Soil \(tested on 02\/03\/2026, whole plot\)/)
    await check()
    await u.clear(screen.getByLabelText('Width (cm)'))
    await u.click(screen.getByRole('button', { name: 'Save' }))
    expect(panel.textContent).toContain('Bed width: enter a number between')

    await pick('crops')
    await within(panel).findByText('Bad companion: Fennel')
    expect(panel.textContent).toContain(`sown on 05/03/${year} · 1 plant · 1.5 m²`)
    expect(panel.textContent).toContain(`Back too soon: Solanaceae already in this bed in ${year - 1} (Potato).`)
    expect(panel.textContent).toContain(`${year - 1}: Solanaceae (Potato)`)
    expect(within(panel).getAllByText(/Le fenouil gêne/i)[0].lang).toBe('fr')
    await check()
    await u.click(screen.getByRole('button', { name: 'Add crop' }))
    expect(screen.getByRole('alert').textContent).toBe('Plant: choose a plant.')

    await pick('journal')
    await within(panel).findByText(`09/08/${year - 1}`)
    expect(panel.textContent).toContain('Harvested · Potato · 2.5 item(s)')
    await check()

    await pick('watering')
    await u.click(screen.getByRole('checkbox', { name: 'Blue tank' }))
    expect(panel.textContent).toContain('tank almost empty: 0.196 bar · tank full: tank height not set')
    await check()
  })

  it('level, tank, tree, coop and sectors', async () => {
    const { panel, check, pick } = await openPlan()
    for (const [name, text] of [
      [/^High/, 'Width on the plan (cm)'],
      [/^Blue tank/, 'Bottom of the tank: altitude 200 cm'],
      [/^Pommier/, 'Estimated height (cm)'],
      [/6 hens/, 'Estimated laying: ~4.3 eggs/day'],
      [/^Prevailing wind/, 'Comes from the west. Record what you see on site'],
      [/^Sun path/, 'Rises in the north-east, sets in the north-west.'],
      [/^Frost pocket/, 'Radius 2.5 m.'],
      [/^Water run-off/, 'Direction to be set.'],
    ]) {
      await pick(name)
      await waitFor(() => expect(panel.textContent).toContain(text))
      await check()
    }
  })

  it('shadow settings', async () => {
    const { u } = await openPlan()
    await u.click(screen.getByRole('button', { name: 'Display filters' }))
    await u.click(screen.getByRole('button', { name: 'Shadows' }))
    const region = await screen.findByRole('region', { name: 'Shadows' })
    expect(region.textContent).toContain('Enter the plot location')
    expect(await frenchLeft(region)).toEqual([])
    expect(await violations(region)).toEqual([])
  })

  it('switching language updates the open panel', async () => {
    const { u, panel } = await openPlan()
    await u.selectOptions(screen.getByRole('combobox', { name: /Language/ }), 'fr')
    await waitFor(() => expect(panel.textContent).toContain('Vent dominant'))
    expect(panel.textContent).toContain('6 poules')
  })
})

describe('label lists', () => {
  it('each label has a text in every language', async () => {
    for (const code of ['fr', 'en']) {
      await changeLanguage(code)
      const all = [...[TYPES, UNITES, MECANISMES, GROUPES_ROTATION].flatMap(Object.values), ...Object.values(NIVEAUX).flatMap(n => [n.libelle, n.sens])]
      expect(all.length).toBe(34)
      expect(all.filter(x => /^\w+\.\w+\.[\w-]/.test(x))).toEqual([])
    }
  })
})
