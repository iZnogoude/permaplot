// For tests of translated screens: the French texts left on a screen shown in English.
import { createElement } from 'react'
import { expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { db } from '../db/database'
import { violations } from '../a11y/axe'
import SOURCES from '../data/sources.json'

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

// Short names of sources are data too
const sourceNames = new Set(SOURCES.sources.map(s => s.court))

// Accents or common French words in what is read or announced, outside lang="fr"
const FRENCH = /[àâçéèêëîïôûùœ«»]|\b(le|la|les|un|une|des|du|de|et|est|dans|avec|planche|cuve|niveau|arbre|poules?|semis|aucune?|année|plante|récolte|jours|semaines?)\b/i
export async function frenchLeft(panel) {
  // Names of catalogue plants are data: still in French
  const plants = new Set((await db.plantes.toArray()).filter(p => p.cle).map(p => p.nom))
  const copy = panel.cloneNode(true)
  copy.querySelectorAll('[lang="fr"], datalist').forEach(e => e.remove())
  const texts = [...copy.querySelectorAll('*')].flatMap(e => [
    ...[...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data),
    ...['aria-label', 'title', 'placeholder'].map(a => e.getAttribute(a) ?? ''),
  ])
  // French names that stay as they are in an English sentence
  return texts.filter(x => !plants.has(x) && !sourceNames.has(x)).map(x => x.replace(/Québec\.ca|Météo-France/g, '')).filter(x => FRENCH.test(x) || /\b[a-z]+\.[a-z]+[.\w]*[A-Z]\w*/.test(x))
}
