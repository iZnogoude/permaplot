// @vitest-environment jsdom
// Everyday screens in English: no French left outside lang="fr", no accessibility problem.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { db, setSetting } from '../db/database'
import { violations, doublures } from '../a11y/axe'
import { changeLanguage, DEFAULT_LANGUAGE } from './index'
import { frenchLeft } from './frenchLeft'
import { calendrierCulture } from '../calendrier'
import { groupesDuPlan, placerGroupe } from '../rotation'
import { formaterJourMois } from '../gel'

doublures()

const year = new Date().getFullYear()
const today = new Date().toISOString().slice(0, 10)
const gel = { derniere: { mediane: '04-15', quintile: null }, premiere: '11-01', risque: 'mediane' }

beforeEach(async () => {
  for (const t of db.tables) await t.clear()
  await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
  await setSetting('wizardDone', true)
  await setSetting('gel', gel)
  await db.planches.bulkAdd([{ id: 1, nom: 'North bed' }, { id: 2, nom: 'South bed' }])
  await db.plantes.bulkAdd([
    {
      id: 1, nom: 'Tomato', groupeRotation: { valeur: 'solanacees' },
      semisAbri: { semaines: { min: 6, max: 8 }, source: 'unh-calendrier' },
      miseEnPlace: { options: [{ mode: 'repiquage', semaines: { min: 0, max: 2 } }, { mode: 'semis', solMinC: 16 }], source: 'unh-calendrier' },
      recolteJours: { min: 60, max: 90, depuis: 'repiquage', source: 'unh-calendrier' },
    },
    { id: 2, nom: 'Fennel' },
    { id: 3, nom: 'Broccoli', groupeRotation: { valeur: 'choux' }, miseEnPlace: { options: [{ mode: 'semis', condition: 'sol-degele' }] } },
  ])
  await db.cultures.bulkAdd([
    { plancheId: 1, planteId: 1, saison: year, decalages: { miseEnPlace: 3 } }, { plancheId: 1, planteId: 2, saison: year },
    { plancheId: 2, planteId: 3, saison: year, dateSemis: today },
  ])
  await db.journal.bulkAdd([
    { plancheId: 1, type: 'recolte', date: `${year}-01-02`, planteId: 1, quantite: 1.5, unite: 'kg', note: '' },
    { plancheId: 1, type: 'recolte', date: `${year}-01-02`, planteId: 1, quantite: 4, unite: 'piece', note: '' },
  ])
  await changeLanguage('en')
})
afterEach(async () => { cleanup(); await changeLanguage(DEFAULT_LANGUAGE); localStorage.clear() })

async function open(name) {
  const u = userEvent.setup()
  const { container } = render(<App />)
  await u.click(await screen.findByRole('button', { name }))
  await screen.findByRole('heading', { level: 2, name })
  const body = container.querySelector('.app-body')
  expect(body.hasAttribute('lang')).toBe(false)
  const check = async () => {
    expect(await frenchLeft(body)).toEqual([])
    expect(await violations(body)).toEqual([])
  }
  return { u, body, check }
}

describe('everyday screens in English', () => {
  it('in the garden', async () => {
    const { u, check } = await open('In the garden')
    await u.click(screen.getByRole('button', { name: 'Harvested' }))
    await u.click(screen.getByRole('button', { name: 'Record' }))
    expect(screen.getByRole('alert').textContent).toBe('Plant: choose a plant.')
    await u.selectOptions(screen.getByLabelText('Plant'), 'Tomato')
    await u.type(screen.getByLabelText('Quantity harvested'), '2.5')
    await u.click(screen.getByRole('button', { name: 'Record' }))
    expect((await screen.findByRole('status')).textContent).toBe('Recorded: Harvested · Tomato · 2.5 kg in North bed.')
    await check()
  })

  it('harvests', async () => {
    const { body, check } = await open('Harvests')
    expect(body.textContent).toContain(`${year} season`)
    expect(body.textContent).toContain('Tomato1.5 kg and 4 item(s)2')
    await check()
  })

  it('calendar', async () => {
    const { u, body, check } = await open('Calendar')
    await within(body).findByText('Your last frost date: 15 April (a later frost 1 year in 2).')
    expect(body.textContent).toContain('Planting out: from 18 April to 2 May (shifted by +3 days)')
    expect(body.textContent).toContain('(date you entered)')
    expect(body.textContent).toContain('The catalogue has no sowing or planting dates.')
    expect(body.textContent).toContain('Sources for the timings: UNH Extension')
    await within(body).findByText('Sow direct', { selector: 'strong' })
    await check()
    await u.click(screen.getByRole('button', { name: 'Adjust dates for Tomato — North bed' }))
    expect(screen.getByLabelText('Shift: Planting out (days)').value).toBe('3')
    await check()
  })

  it('rotation plan', async () => {
    await placerGroupe({ plancheId: 1, anneeDebut: year, cycle: 3, groupeDepart: 'choux' })
    const { u, body } = await open('Rotation plan')
    expect(body.textContent).toContain('in the order potatoes and tomatoes → legumes, onion family and roots → brassicas, then')
    await within(body).findByText(/grown outside the plan: Tomato/)
    expect(body.textContent).toContain(`North bed, ${year}: planned "Brassicas"; grown outside the plan: Tomato; no known rotation group, not compared: Fennel`)
    expect(screen.getByLabelText(`Group for North bed in ${year}`).value).toBe('choux')
    const between = screen.getByLabelText(`Between ${year} (Brassicas) and ${year + 1} (Potatoes and tomatoes)`)
    await u.selectOptions(between, within(between).getAllByRole('option')[1])
    // Green manure sheets are still in French: names quoted in an English sentence
    const copy = body.cloneNode(true)
    copy.querySelectorAll('.interculture > .small').forEach(e => { expect(e.textContent).toMatch(/^(Left out, same family as "[A-Z][a-z, ]+": [^:]+\. )+$/); e.remove() })
    expect(await frenchLeft(copy)).toEqual([])
    expect(await violations(body)).toEqual([])
  })

  it('seed inventory', async () => {
    const { u, body, check } = await open('Seed inventory')
    const catalogue = await db.plantes.where('cle').equals('tomate').first()
    expect(catalogue).toBeTruthy()
    await db.semences.bulkAdd([
      { planteId: catalogue.id, variete: 'Gardener', provenance: '', annee: year - 4, quantite: 1200, unite: 'graines' },
      { planteId: catalogue.id, variete: 'Roma', provenance: '', annee: year - 9, quantite: null, unite: null },
      { planteId: catalogue.id, variete: 'Cherry', provenance: '', annee: year, quantite: 1, unite: 'sachets' },
    ])
    await within(body).findByText('Last year of storage life (about 4 years).')
    expect(body.textContent).toContain('Too old: they keep for about 4 years, and these seeds are 9 years old.')
    expect(body.textContent).toContain('1,200 seeds')
    await check()
    await u.selectOptions(screen.getByLabelText('Plant'), 'Tomato')
    await u.type(screen.getByLabelText('Seed year'), '1900')
    await u.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(body.textContent).toContain('Seed year: enter a whole number between'))
  })
})

it('dates, plan groups and calendar gaps follow the language', async () => {
  const missing = option => calendrierCulture({ plante: { miseEnPlace: { options: [option] } }, gel, annee: year }).manques
  expect(formaterJourMois('05-01')).toBe('1 May')
  expect(missing({ mode: 'semis', solMinC: 16 })[0]).toMatch(/^Start the crop when the soil reaches 16 °C/)
  expect(missing({ mode: 'semis' })).toContain('Time to harvest not set.')
  expect(groupesDuPlan(4).map(g => g.nom)).toEqual(['Legumes', 'Brassicas', 'Potatoes and tomatoes', 'Onion family and roots'])
  await changeLanguage('fr')
  expect(formaterJourMois('05-01')).toBe('1er mai')
  expect(groupesDuPlan(3)[2].nom).toBe('Choux')
})
