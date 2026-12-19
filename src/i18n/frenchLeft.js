// For tests of translated screens: the French texts left on a screen shown in English.
import { db } from '../db/database'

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
  return texts.filter(x => !plants.has(x)).filter(x => FRENCH.test(x) || /\b[a-z]+\.[a-z]+[.\w]*[A-Z]\w*/.test(x))
}
