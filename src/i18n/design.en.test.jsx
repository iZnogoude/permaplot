// @vitest-environment jsdom
// Garden creation, soil test and watering in English: no French left outside lang="fr",
// no accessibility problem.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { screen, cleanup, within, waitFor } from '@testing-library/react'
import { db, setSetting } from '../db/database'
import { doublures } from '../a11y/axe'
import { changeLanguage, DEFAULT_LANGUAGE } from './index'
import { openPage } from './frenchLeft'
import { controlerMateriel } from '../hydraulique'
import { conseilsSol, lectureDrainage, lireDiagnostic, saisieDe } from '../sol'
import { TYPES_MATERIEL } from '../catalogue/materiel'
import { chercherCommunes } from '../climat'
import { obtenirRestrictions } from '../eau/restrictions'

doublures()

const year = new Date().getFullYear()
const size = { largeurCm: 120, longueurCm: 300 }

beforeEach(async () => {
  for (const t of db.tables) await t.clear()
  await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
  await setSetting('wizardDone', true)
  await setSetting('besoinEau', { et0MmJour: null, pluieMm: 12.5 })
  await db.niveaux.bulkAdd([{ id: 1, nom: 'Bottom', altitudeCm: 0 }, { id: 2, nom: 'Top', altitudeCm: 250 }])
  await db.cuves.bulkAdd([
    { id: 1, nom: 'Tank A', capaciteL: 1000, niveauId: 2, hauteurCuveCm: 100, surfaceToitureM2: 30 },
    { id: 2, nom: 'Tank B', capaciteL: 200, niveauId: 2, surfaceToitureM2: 30 },
  ])
  await db.planches.bulkAdd([
    { id: 1, nom: 'North bed', type: 'pleine-terre', niveauId: 1, zone: 1, ...size },
    { id: 2, nom: 'South bed', type: 'bac', profondeurCm: 40, niveauId: 1, ...size },
    { id: 3, nom: 'East bed', type: 'butte', connexion: 'nonconn', ...size },
    { id: 4, nom: 'West bed' },
    { id: 5, nom: 'Shallow bed', type: 'bac', ...size },
  ])
  await db.connexions.bulkAdd([1, 2].map(id => ({ sourceType: 'cuve', sourceId: id, cibleType: 'planche', cibleId: id })))
  await db.plantes.bulkAdd([
    { id: 1, nom: 'Tomato', espacementCm: { min: 45, max: 60, source: 'csu-720' }, kc: { ini: 0.6, mid: 1.15, end: 0.8, source: 'fao-56' } },
    { id: 2, nom: 'Fennel' },
  ])
  await db.cultures.bulkAdd([
    { plancheId: 1, planteId: 1, saison: year, quantite: 12, stade: 'developpement' },
    { plancheId: 2, planteId: 1, saison: year, surfaceM2: 1.5, stade: 'pleine' },
    { plancheId: 2, planteId: 1, saison: year },
    { plancheId: 2, planteId: 2, saison: year, surfaceM2: 1, stade: 'fin' },
    { plancheId: 4, planteId: 1, saison: year, stade: 'pleine' },
  ])
  await db.sol.bulkAdd([
    { date: '2026-03-01', zone: null, boule: true, ruban: true, rubanCm: 6, toucher: 'neutre', bocalSableCm: 2, bocalLimonCm: 1, bocalArgileCm: 1, ph: 6.5, vinaigre: true, baisseCm: 9, dureeH: 3, nappeHaute: true, coucheImpermeable: true, notes: 'near the hedge' },
    { date: '2026-04-01', zone: 2, boule: false, ph: 9, vinaigre: false, eauApres24h: true },
  ])
  await db.materielArrosage.bulkAdd([
    { nom: 'Line A', type: 'tuyau-poreux', actif: true, pressionMinBar: 0.3, plancheIds: [1] },
    { nom: 'Line B', type: 'Autre', actif: false },
  ])
  const parMois = Array.from({ length: 12 }, (_, i) => ({ mois: i + 1, pluieMm: 40, et0Mm: 60, ecartMm: -20, annees: 30 }))
  await db.climat.add({ source: 'meteo-france', calculeLe: '2026-12-07T10:00:00.000Z', periode: { saisons: 30 }, eau: { parMois } })
  await setSetting('eauRestrictions', {
    commune: { code: '78621', nom: 'Trappes' }, obtenuLe: '2026-12-07T10:00:00.000Z',
    zones: [
      { nom: 'Île-de-France', type: 'AEP', niveau: 'alerte_renforcee', usages: [{ nom: 'Arrosage des pelouses', description: 'Interdit' }], arrete: { url: 'https://example.org/a.pdf', cadre: 'https://example.org/b.pdf', debut: '2026-06-01', fin: '2026-09-30' } },
      { nom: 'Yvelines', type: 'SOU', niveau: null, usages: [], arrete: null },
    ],
  })
  await changeLanguage('en')
})
afterEach(async () => { cleanup(); await changeLanguage(DEFAULT_LANGUAGE); localStorage.clear() })

describe('garden creation, soil and watering in English', () => {
  it('create my garden', async () => {
    const { body, check } = await openPage('Create my garden')
    await within(body).findByText('2 levels · 2 tanks')
    await within(body).findByText('2 soil tests recorded.')
    for (const text of [
      '5 beds. Add more on the plan',
      'Not recorded yet: prevailing wind, sun path, water run-off, frost pocket.',
      '10 to 12', 'Square grid over the whole bed, 45 to 60 cm spacing', 'entered: 12',
      'Area of 1.5 m² ÷ spacing²', 'no spacing in the catalogue', 'enter the area of this crop',
      'Cardboard: 3.6 m² to cover (North bed).', 'Timber for raised beds: 3.36 m² of sides',
      'East bed (traditional method: no sourced quantity); West bed (choose the bed type); Shallow bed (enter the raised bed depth)',
      'Available pressure: 0.245 bar with the tank almost empty, 0.343 bar with the tank full.',
      'not calculated for a full tank', 'DIG GF100 gravity kit, 0.14 to 1.03 bar', 'no tank connected: pressure unknown.',
    ]) expect(body.textContent).toContain(text)
    await check()
  })

  it('soil test', async () => {
    const { u, body, check } = await openPage('Soil test')
    await within(body).findByRole('heading', { name: 'Whole plot, 01/03/2026' })
    for (const text of [
      'Hold the ball between thumb and forefinger', 'Clay. Fine texture', '50% sand, 25% silt, 25% clay',
      '6.5: moderately acidic. 6.5 is the best', '9: outside the bands published by the RHS',
      '3 cm/h. Between 2.5 and 5 cm per hour', 'raised beds may be needed', 'Zone 2, 01/04/2026', 'Notes: near the hedge',
    ]) expect(body.textContent).toContain(text)
    await check()
    const form = within(screen.getByRole('form', { name: 'New soil test' }))
    await u.click(form.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert').textContent).toBe('Record at least one test result.')
    await u.type(form.getByLabelText('Jar: sand (cm)'), 'x')
    await u.click(form.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert').textContent).toMatch(/^Sand layer: enter a number between/)
    await u.click(screen.getByRole('button', { name: 'Edit soil test Zone 2, 01/04/2026' }))
    await check()
  })

  it('watering', async () => {
    const { u, body, check } = await openPage('Watering')
    await within(body).findByText('Trappes (78), checked on 07/12/2026', { exact: false })
    await u.click(await within(body).findByRole('button', { name: 'Use the local climate' }))
    await within(body).findByText(/^Taken from the local climate: .*Météo-France weather station, 30 years\)/)
    await waitFor(() => expect(body.textContent).toContain('L per day'))
    for (const text of [
      '1,200 L', 'Beds not connected: East bed', 'Not enough pressure as the tank empties: 0.245 bar with the tank almost empty, 0.3 bar needed. To use the tank down to the bottom, raise it by at least 0.6 m.',
      '(whole bed)', 'no Kc in its sheet', 'set the stage', '(partial)', 'the tanks will not last this long',
      'At most 1,200 L for 40 mm of rain; the tank holds 1,000 L, the rest overflows.', '1 metre of height = 0.0981 bar.',
      'Drinking water (mains): Heightened alert', 'order valid from 01/06/2026 to 30/09/2026', 'Groundwater (wells, aquifers): level not given',
      'Order not provided by VigiEau.', 'Water restrictions: VigiEau, French Ministry for the Ecological Transition, licence: Licence Ouverte 2.0.',
    ]) expect(body.textContent).toContain(text)
    await u.click(screen.getByRole('button', { name: /Line A/ }))
    await u.click(screen.getByRole('button', { name: /Line B/ }))
    expect(body.textContent).toContain('BluSoak (designed for gravity): 0.14 to 0.55 bar (stated: 2 to 8 PSI)')
    await check()
    await u.click(screen.getByRole('button', { name: /New equipment/ }))
    await waitFor(async () => expect((await db.materielArrosage.toArray()).at(-1)).toMatchObject({ nom: 'New equipment', type: 'Autre' }))
  })
})

it('calculated texts follow the language', async () => {
  const check = (videBar, pleineBar, min, max) => controlerMateriel({ statut: 'ok', videBar, pleineBar }, { pressionMinBar: min, pressionMaxBar: max }).explication
  expect(check(0.1, 0.2, 0.5)).toMatch(/^Not enough pressure even with the tank full: 0\.200 bar available, 0\.5 bar needed\. At least 3\.1 m more/)
  expect(check(0.1, 0.2, 0, 0.15)).toBe('Too much pressure: 0.200 bar available, 0.15 bar at most for this equipment.')
  expect(check(0.1, null, 0.05)).toBe('Enter the tank height to check the pressure with the tank full.')
  expect(check(0.1, null)).toMatch(/^Enter the minimum pressure/)
  expect(lectureDrainage({ eauApres24h: true }).texte).toBe('Water is left after 24 hours: drainage is too slow.')
  expect(conseilsSol({ ph: 4 })[0].texte).toMatch(/^Very acidic pH/)
  expect(lireDiagnostic({ ...saisieDe({}), date: '' }).message).toBe('Enter the date of the soil test.')
  expect(TYPES_MATERIEL.find(t => t.cle === 'oya').nom).toBe('Ollas (buried clay pots)')
  const answer = (body, status) => ({ telecharger: async () => Response.json(body, { status }) })
  const commune = { code: '78621' }
  await expect(obtenirRestrictions({ commune, ...answer({}, 409) })).rejects.toThrow('This town is split')
  await expect(obtenirRestrictions({ commune, ...answer({}, 200) })).rejects.toThrow('VigiEau sent an unexpected answer.')
  await expect(chercherCommunes('Trappes', answer({}, 503))).rejects.toThrow('The service answered 503.')
  await expect(chercherCommunes('Trappes', answer({}, 200))).rejects.toThrow('data.gouv.fr sent an unexpected answer.')
})
