// @vitest-environment jsdom
// Local climate, weather forecast, heat and frost dates in English: no French left outside
// lang="fr", no accessibility problem. Answers of the services are recorded ones.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
import SectionGel from '../components/gel/SectionGel'
import { db, setSetting } from '../db/database'
import { doublures, violations } from '../a11y/axe'
import { changeLanguage, DEFAULT_LANGUAGE } from './index'
import { frenchLeft, openPage } from './frenchLeft'
import { lireGel } from '../gel'
import { analyserClimat, chercherCommunes, obtenirProjections } from '../climat'
import { fichiersDeLaPeriode } from '../climat/meteoFrance'
import { obtenirPrevisions } from '../meteo'
import openMeteo from '../climat/enregistrements/open-meteo-48.8-2.0-1994-2024.json'
import townSearch from '../climat/enregistrements/climadiag-recherche-trappes.json'
import townProjections from '../climat/enregistrements/climadiag-78621.json'
import fileList from '../climat/enregistrements/meteo-france-liste-Q_78.xml?raw'

doublures()

const extract = readFileSync('src/climat/enregistrements/meteo-france-Q_78-extrait.csv.gz')
const period = { debut: '1994-07-01', fin: '2024-06-30', saisons: 30 }
const position = { lat: 48.774333, lon: 2.009833 }
const stationAnalysis = () => analyserClimat({
  source: 'meteo-france', departement: '78', altitude: 150, position, periode: period, maintenant: new Date('2026-12-01T10:00:00'),
  telecharger: async url => new Response(url.includes('list-type') ? fileList : extract),
})
const day = new Date().toLocaleDateString('sv-SE')

beforeEach(async () => {
  for (const t of db.tables) await t.clear()
  await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0, ...position, altitude: 150 })
  await setSetting('wizardDone', true)
  await db.plantes.bulkAdd([
    { id: 1, nom: 'Tomate', cle: 'tomate', origine: 'catalogue', germination: { min: 10, plageOptimale: { min: 16 } } },
    { id: 2, nom: 'Poivron', cle: 'poivron', origine: 'catalogue', germination: { min: 4 } },
    { id: 3, nom: 'My plant' },
  ])
  await db.cultures.add({ plancheId: 1, planteId: 1, saison: new Date().getFullYear() })
  await changeLanguage('en')
})
afterEach(async () => { vi.unstubAllGlobals(); cleanup(); await changeLanguage(DEFAULT_LANGUAGE); localStorage.clear() })

describe('climate, weather and heat in English', () => {
  it('local climate: what is sent, the analysis, the dates to use, the projections', async () => {
    vi.stubGlobal('fetch', async url => Response.json(
      !url.includes('tabular-api') ? openMeteo : url.includes('libelle_commune') ? townSearch : townProjections))
    const { u, body, check } = await openPage('Local climate')
    await within(body).findByText('No analysis saved.')
    expect(body.textContent).toContain('Location: latitude 48.8, longitude 2, rounded to 0.1°')
    expect(body.textContent).toMatch(/Period: 1 July \d{4} to 30 June \d{4} \(30 seasons, July to June\)/)
    await u.click(screen.getByRole('checkbox', { name: /Allow a connection/ }))
    await u.click(screen.getByRole('button', { name: 'Run the analysis' }))
    await within(body).findByRole('table', { name: /Frost dates/ })
    await within(body).findByRole('rowheader', { name: 'Poivron' })
    for (const text of [
      'still frost after 17 April', '30 of 30', '224 days without frost', '−22.8', '+51.6',
      '19 January (16 of 30 years); already reached on 1 January in 14 years', 'On average 5.2 days a year at 30 °C or more',
      'the first 15 years compared with the last 15', '6 days earlier', '9 days later', 'Open-Meteo grid point: latitude 48.',
      'Suggestion: last frost on 9 April (1 year in 2) and 17 April', 'Current dates: last frost not set',
      'ERA5 reanalysis / Copernicus, licence: CC BY 4.0. Indicators calculated by Permaplot',
    ]) expect(body.textContent).toContain(text)
    await u.click(screen.getByRole('button', { name: 'Use these dates' }))
    expect((await screen.findByRole('status')).textContent).toBe('Frost dates of the plot saved. Last frost date used: 9 April (a later frost 1 year in 2).')
    await u.type(screen.getByRole('textbox', { name: 'Town name' }), 'trappes')
    await u.click(screen.getByRole('button', { name: 'Find the town' }))
    await u.click(await screen.findByRole('button', { name: 'Trappes (78)' }))
    await screen.findByRole('table', { name: 'Projections: days per year at 35 °C or more in Trappes (78)' })
    expect(screen.getByRole('rowheader', { name: 'Around 2050' })).toBeTruthy()
    await check()
  })

  it('local climate from a weather station, over ten years', async () => {
    await db.climat.add(await stationAnalysis())
    await setSetting('climatChoix', { source: 'meteo-france', departement: '78', annees: 10 })
    const { body, check } = await openPage('Local climate')
    await within(body).findByRole('table', { name: /Frost dates/ })
    for (const text of [
      'Météo-France weather station: TRAPPES', '0 km from the plot, altitude 167 m: 17 m higher than the plot.',
      'The department number: 78.', 'Over 10 years you see the recent trend', 'only rain is available from this source',
      'Soil temperature: not available', 'Calculated on 1 December 2026.',
    ]) expect(body.textContent).toContain(text)
    // Names of departments are data
    body.querySelectorAll('select option').forEach(o => { if (/^\d/.test(o.value)) o.lang = 'fr' })
    await check()
  })

  it('weather forecast', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ daily: { time: [day], temperature_2m_min: [-1.5], temperature_2m_max: [34], precipitation_sum: [25] } }))
    const { u, body, check } = await openPage('Weather forecast')
    await u.click(await within(body).findByRole('checkbox', { name: 'Allow the online forecast and alerts' }))
    await within(body).findByText('Tomate: threshold of 30 °C reached')
    expect(body.textContent).toMatch(/Frost: \d+ \w+, -1\.5 °C/)
    expect(body.textContent).toMatch(/Heavy rain: \d+ \w+, 25 mm/)
    expect(body.textContent).toContain('maximum temperature of 32 °C or more')
    await check()
    await u.click(screen.getByRole('button', { name: 'See the heat and drought advice' }))
    expect(await within(body).findByRole('heading', { name: 'Heat and drought' })).toBeTruthy()
  })

  it('heat and drought', async () => {
    const { body, check } = await openPage('Heat and drought')
    await within(body).findByRole('rowheader', { name: 'Tomate' })
    for (const text of ['Water early in the morning', 'Study read through its abstract', 'Threshold: 30 °C', 'fruit set drops', 'Gap: no sourced data.', 'British and American']) {
      expect(body.textContent).toContain(text)
    }
    await check()
  })

  it('frost dates form, inside the administration page still in French', async () => {
    const { container } = render(<SectionGel />)
    await screen.findByRole('heading', { name: 'Frost dates' })
    expect(container.firstChild.lang).toBe('en')
    const choose = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } })
    choose('Last frost, 1 year in 2: day', '15')
    fireEvent.click(screen.getByRole('button', { name: 'Save frost dates' }))
    expect(screen.getByRole('alert').textContent).toBe('Last frost (1 year in 2): choose the day and the month.')
    choose('Last frost, 1 year in 2: month', '4')
    expect(screen.getAllByRole('option', { name: 'April' })).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: 'Save frost dates' }))
    expect((await screen.findByRole('status')).textContent).toBe('Saved. Last frost date used: 15 April.')
    expect(await frenchLeft(container)).toEqual([])
    expect(await violations(container)).toEqual([])
  })
})

it('error messages follow the language', async () => {
  const none = { jour: '', mois: '' }
  const date = (jour, mois) => ({ jour, mois })
  const frost = fields => lireGel({ mediane: none, quintile: none, premiere: none, risque: 'mediane', ...fields }).message
  expect(frost({})).toBe('Enter the last frost date for the risk you chose (a later frost 1 year in 2).')
  expect(frost({ premiere: date('31', '4') })).toBe('First autumn frost: this date does not exist every year.')
  expect(frost({ mediane: date('15', '4'), quintile: date('1', '4') })).toMatch(/falls later/)
  const answer = (body, status) => ({ telecharger: async () => Response.json(body, { status }) })
  await expect(analyserClimat({ position: {} })).rejects.toThrow('Enter the plot location first')
  await expect(analyserClimat({ position, ...answer({ error: true }, 400) })).rejects.toThrow('Open-Meteo refused the request: no reason given.')
  await expect(analyserClimat({ position, ...answer({}, 200) })).rejects.toThrow('Open-Meteo sent an unexpected answer.')
  await expect(analyserClimat({ position, source: 'meteo-france' })).rejects.toThrow('Choose the department')
  expect(() => fichiersDeLaPeriode('', '78', period)).toThrow('No daily data file')
  expect(() => fichiersDeLaPeriode(fileList, '78', { debut: '2026-07-01', fin: '2027-06-30' })).toThrow('has not yet published the year 2027')
  await expect(chercherCommunes('a')).rejects.toThrow('Enter at least 2 letters')
  await expect(obtenirProjections({ code: '1' }, answer({ data: [] }, 200))).rejects.toThrow('No projection is published')
  await expect(obtenirPrevisions({ position: {} })).rejects.toThrow('Enter the plot location first')
  await expect(obtenirPrevisions({ position, ...answer({}, 503) })).rejects.toThrow('The service answered 503.')
})
