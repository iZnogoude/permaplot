// For tests of translated screens: the French texts left on a screen shown in English.
import { createElement } from 'react'
import { expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { db } from '../db/database'
import { violations } from '../a11y/axe'
import SOURCES from '../data/sources.json'
import sourcesEn from './sheets/sources.en.json'

/** Opens a page from the toolbar; `check` looks for leftover French and accessibility problems. */
export async function openPage(name) {
  const u = userEvent.setup()
  const { container } = render(createElement(App))
  await u.click(await screen.findByRole('button', { name }))
  const body = container.querySelector('.app-body')
  expect(body.hasAttribute('lang')).toBe(false)
  const check = async () => {
    expect(await frenchLeft(body)).toEqual([])
    expect(await violations(body)).toEqual([])
  }
  return { u, body, check }
}

// Titles and authors with no translation are shown as published; addresses too
const sourceNames = SOURCES.sources.flatMap(s => [s.url, ...['titre', 'auteur'].filter(k => !sourcesEn[s.id][k]).map(k => s[k])])

// Accents or common French words in what is read or announced, outside lang="fr"
const FRENCH = /[àâçéèêëîïôûùœ«»]|\b(le|la|les|un|une|des|du|de|et|est|dans|avec|planche|cuve|niveau|arbre|poules?|semis|aucune?|année|plante|récolte|jours|semaines?)\b/i
export async function frenchLeft(panel) {
  // Names of chicken breeds are proper names
  const names = (await db.races.toArray())
    .map(x => x.nom).concat(sourceNames).sort((a, b) => b.length - a.length)
  const withoutNames = text => names.reduce((rest, name) => rest.replaceAll(name, ''), text)
  const copy = panel.cloneNode(true)
  copy.querySelectorAll('[lang="fr"], datalist').forEach(e => e.remove())
  const texts = [...copy.querySelectorAll('*')].flatMap(e => [
    ...[...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data),
    ...['aria-label', 'title', 'placeholder'].map(a => e.getAttribute(a) ?? ''),
  ])
  // French names that stay as they are in an English sentence
  return texts.map(x => withoutNames(x).replace(/Québec\.ca|Météo-France|Centre-Val de Loire|Loir-et-Cher|Paupière|et al\./g, '')).filter(x => FRENCH.test(x) || /\b[a-z]+\.[a-z]+[.\w]*[A-Z]\w*/.test(x))
}
