// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../../App'
import { db, setSetting } from '../../db/database'
import { doublures } from '../../a11y/axe'

doublures()
afterEach(cleanup)
beforeEach(async () => {
  for (const t of db.tables) await t.clear()
  await setSetting('terrain', { nom: 'Test', longueur: 20, largeur: 10, nord: 0 })
  await setSetting('wizardDone', true)
  await db.niveaux.add({ nom: 'Bas', altitudeCm: 0, x: 0, y: 0, w: 100, h: 100 })
  await db.cuves.add({ nom: 'IBC #1', capaciteL: 1000, hauteurSupportCm: 0, x: 0, y: 0 })
  await db.poulailler.add({ capaciteMax: 6, occupants: [{ raceNom: 'Sussex', ponteJour: 0.7, nom: '' }] })
})

// On a phone, CSS hides the column headings of these tables and shows `data-label` instead
describe('tables shown as cards on a phone', () => {
  for (const [tab, columns] of [['Niveaux', 2], ['Cuves', 6], ['Poulailler', 3], ['Races', 4]]) {
    it(`${tab}: every cell carries the heading of its column`, async () => {
      const u = userEvent.setup()
      const { container } = render(<App />)
      await u.click(await screen.findByRole('button', { name: 'Administration' }))
      await u.click(await screen.findByRole('button', { name: tab }))
      await waitFor(() => expect(container.querySelector('.cards-on-phone tbody tr')).toBeTruthy())
      const headings = [...container.querySelectorAll('.cards-on-phone thead th')].map(th => th.textContent).slice(0, -1)
      const labels = [...container.querySelectorAll('.cards-on-phone tbody tr:first-child td')].map(td => td.dataset.label)
      expect(headings).toHaveLength(columns)
      expect(labels).toEqual([...headings, undefined]) // the last one holds the delete button
    })
  }
})
