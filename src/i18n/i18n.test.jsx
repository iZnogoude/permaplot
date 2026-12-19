// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { db, setSetting } from '../db/database'
import { violations, doublures } from '../a11y/axe'
import { BORNES, lireNombre, lireGps } from '../saisie'
import LIMITES from '../data/bornes.json'
import i18n, { LANGUAGES, DEFAULT_LANGUAGE, STORAGE_KEY, changeLanguage, storedLanguage, browserLanguage, startLanguage } from './index'
import { formatNumber, formatDate } from './format'

doublures()

const flatten = (o, prefix = '') => Object.entries(o).flatMap(([k, v]) =>
  (typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [[prefix + k, v]]))
const texts = code => Object.fromEntries(flatten(i18n.getResourceBundle(code, 'translation')))
const marks = text => (text.match(/\{\{\w+\}\}|<\/?\w+>/g) ?? []).sort()
// Plural forms differ between languages: compare keys without their plural suffix
const base = key => key.replace(/_(zero|one|two|few|many|other)$/, '')
const keys = code => [...new Set(Object.keys(texts(code)).map(base))].sort()

beforeEach(async () => { for (const t of db.tables) await t.clear() })
afterEach(async () => { cleanup(); await changeLanguage(DEFAULT_LANGUAGE); localStorage.clear() })

describe('translation files', () => {
  const reference = texts(DEFAULT_LANGUAGE)
  for (const { code } of LANGUAGES) {
    it(`${code}: same keys as the reference, no empty text, same placeholders and tags`, () => {
      expect(keys(code)).toEqual(keys(DEFAULT_LANGUAGE))
      for (const [key, text] of Object.entries(texts(code))) {
        expect(text.trim(), key).not.toBe('')
        expect(marks(text), key).toEqual(marks(reference[key] ?? reference[`${base(key)}_other`]))
      }
    })
    it(`${code}: every plural form the language needs, below one million`, () => {
      const forms = new Set([0, 1, 2, 3, 5, 11, 21, 100].map(n => new Intl.PluralRules(code).select(n)))
      const all = texts(code)
      for (const key of new Set(Object.keys(all).filter(k => k !== base(k)).map(base))) {
        for (const f of forms) expect(all[`${key}_${f}`], `${key}_${f}`).toBeTruthy()
      }
    })
  }

  it('every key written in the code exists', () => {
    // Full keys, and the groups given to labels()
    const known = new Set(keys(DEFAULT_LANGUAGE).flatMap(k => k.split('.').map((_, i, parts) => parts.slice(0, i + 1).join('.'))))
    const groups = Object.keys(i18n.getResourceBundle(DEFAULT_LANGUAGE, 'translation')).join('|')
    const pattern = new RegExp(`['"]((?:${groups})\\.[\\w.-]+)['"]`, 'g')
    const sources = readdirSync('src', { recursive: true }).filter(f => /\.jsx?$/.test(f) && !f.includes('.test.'))
    const used = sources.flatMap(f => [...readFileSync(join('src', f), 'utf8')
      .matchAll(pattern)].map(m => m[1]))
    expect(used.length).toBeGreaterThan(150)
    expect(used.filter(k => !known.has(k))).toEqual([])
  })

  it('every numeric field limit has a name', () => {
    for (const key of Object.keys(LIMITES)) expect(i18n.exists(`limits.${key}`), key).toBe(true)
  })
})

describe('language choice', () => {
  it('follows the browser, in the order of its languages; English when it has none of ours', () => {
    expect(browserLanguage(['fr-CA', 'en'])).toBe('fr')
    expect(browserLanguage(['en-US', 'fr'])).toBe('en')
    expect(browserLanguage(['de-DE', 'FR', 'en'])).toBe('fr')
    expect(browserLanguage(['de-DE'])).toBe('en')
    expect(browserLanguage([])).toBe('en')
  })

  it('at start-up: the choice made on this device first, then the browser', () => {
    const languages = vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-GB'])
    try {
      expect(startLanguage()).toBe('en')
      localStorage.setItem(STORAGE_KEY, 'fr')
      expect(startLanguage()).toBe('fr')
      localStorage.setItem(STORAGE_KEY, 'xx')
      expect(storedLanguage()).toBeNull()
      expect(startLanguage()).toBe('en')
    } finally { languages.mockRestore() }
  })

  it('is remembered on this device and set on the page; an unknown language is ignored', async () => {
    await changeLanguage('en')
    expect(storedLanguage()).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    await changeLanguage('xx')
    expect(i18n.language).toBe('en')
  })

  it('applies to input errors, numbers and dates', async () => {
    expect(formatNumber(1234.5)).toBe((1234.5).toLocaleString('fr-FR'))
    await changeLanguage('en')
    expect(lireNombre('0', BORNES.longueurTerrainM).message).toBe('Plot length: enter a number between 1 and 5000 m.')
    expect(lireNombre('1.5', BORNES.capacitePoules, { entier: true }).message).toBe('Coop capacity: enter a whole number between 1 and 10000 hens.')
    expect(lireNombre('99', BORNES.phSol).message).toBe('Soil pH: enter a number between 0 and 14.')
    expect(lireGps('48', '', '').message).toMatch(/^Location: enter both/)
    expect(formatNumber(1234.5)).toBe('1,234.5')
    expect(formatDate('2026-12-19T12:00:00')).toBe('19/12/2026')
  })
})

describe('screens in English', () => {
  it('setup: switched from the selector, complete to the summary, passes axe', async () => {
    const u = userEvent.setup()
    const { container } = render(<App />)
    await screen.findByRole('button', { name: 'Commencer' })
    await u.selectOptions(screen.getByRole('combobox', { name: /Language/ }), 'en')
    await u.click(await screen.findByRole('button', { name: 'Get started' }))
    await u.type(screen.getByLabelText('Plot name'), 'Test')
    await u.type(screen.getByLabelText('Length (m)'), '1200')
    await u.type(screen.getByLabelText('Width (m)'), '10')
    const next = () => u.click(screen.getByRole('button', { name: 'Next' }))
    await next(); await next()
    await u.click(screen.getByRole('button', { name: /Add a level/ }))
    expect(screen.getByLabelText('Name of level 2').value).toBe('Level 2')
    await ok(container)
    await next()
    expect(container.textContent).toMatch(/= 0\.0981 bar\. The tank height/)
    await ok(container)
    await next()
    await u.click(screen.getByRole('checkbox'))
    await ok(container)
    await next()
    expect(container.textContent).toMatch(/1,200 m × 10 m · North 0°/)
    expect(container.textContent).toMatch(/2 levels/)
    expect(container.textContent).toMatch(/1 IBC tank1,000 L in total/)
    expect(container.textContent).toMatch(/Room for 6 hens · 4 m² indoors/)
    await ok(container)
  })

  it('toolbar: names, menus and new objects', async () => {
    await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
    await setSetting('wizardDone', true)
    await changeLanguage('en')
    const u = userEvent.setup()
    const { container } = render(<App />)
    await u.click(await screen.findByRole('button', { name: 'Add an object' }))
    expect(screen.getByRole('button', { name: 'Sector: frost pocket' })).toBeTruthy()
    await ok(container)
    await u.click(screen.getByRole('button', { name: 'Bed' }))
    expect((await db.planches.toArray())[0].nom).toBe('Bed')
    await u.click(screen.getByRole('button', { name: 'Display filters' }))
    expect(screen.getByRole('button', { name: 'Shadows' })).toBeTruthy()
    await ok(container)
    await u.click(screen.getByRole('button', { name: 'Fruit trees and perennials' }))
    const heading = await screen.findByRole('heading', { name: 'Fruit trees and perennials' })
    expect(heading.closest('[lang="fr"]')).toBeNull()
  })
})

async function ok(container) { expect(await violations(container)).toEqual([]) }
