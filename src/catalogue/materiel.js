// Catalogue de types de matériel d'arrosage (CDC F1.11, §5 Fiabilité ; #20).
//
// Des types, pas des marques : chaque plage de src/data/materiel.json est un repère, le
// chiffre d'un modèle précis avec sa source. Le contrôle par planche n'utilise jamais ces
// repères : il compare avec ce que le jardinier a saisi depuis la fiche de son matériel.
// Les textes (nom, remarque, modèle et plage annoncée) sont dans `equipment` des locales.
import MATERIEL from '../data/materiel.json'
import SOURCES from '../data/sources.json'
import i18n from '../i18n'
import { formatRange, formatTyped } from '../i18n/format'

const texte = t => typeof t === 'string' && t.trim() !== ''

/** Raisons du refus d'un type ([] s'il est accepté). */
function validerType(t, idsSources) {
  const raisons = []
  if (!texte(t?.cle)) raisons.push('identifiant (cle) manquant')
  if (!i18n.exists(`equipment.types.${t?.cle}`)) raisons.push('nom manquant')
  if (!Array.isArray(t?.plages)) raisons.push('liste des plages manquante')
  else if (!t.plages.length && !i18n.exists(`equipment.notes.${t.cle}`)) raisons.push('ni plage ni explication de son absence')
  for (const p of t?.plages ?? []) {
    if (!i18n.exists(`equipment.models.${p?.source}`)) raisons.push('plage sans modèle')
    if (!Number.isFinite(p?.minBar)) raisons.push('plage sans minimum')
    if (!idsSources.has(p?.source)) raisons.push(`source inconnue « ${p?.source} »`)
  }
  return raisons
}

// Textes lus à l'affichage, dans la langue de l'interface
const avecTextes = t => ({
  ...t,
  get nom() { return i18n.t(`equipment.types.${t.cle}`) },
  get remarque() { return i18n.exists(`equipment.notes.${t.cle}`) ? i18n.t(`equipment.notes.${t.cle}`) : null },
  plages: t.plages.map(p => ({
    ...p,
    get modele() { return i18n.t(`equipment.models.${p.source}.name`) },
    get annonce() { return i18n.t(`equipment.models.${p.source}.stated`) },
  })),
})

/** Lit le jeu livré : { types acceptés, refuses: [{ cle, raisons }] }. */
export function chargerMateriel(donnees = MATERIEL, sources = SOURCES) {
  const ids = new Set(sources.sources.map(s => s.id))
  const types = []
  const refuses = []
  for (const t of donnees.types ?? []) {
    const raisons = validerType(t, ids)
    if (raisons.length) refuses.push({ cle: t?.cle ?? null, raisons })
    else types.push(avecTextes(t))
  }
  return { types, refuses }
}

export const TYPES_MATERIEL = chargerMateriel().types

export const typeMateriel = cle => TYPES_MATERIEL.find(t => t.cle === cle) ?? null

export function formaterPlage({ minBar, maxBar }) {
  return Number.isFinite(maxBar)
    ? i18n.t('equipment.bar', { pressure: formatRange({ min: minBar, max: maxBar }) })
    : i18n.t('equipment.barFrom', { pressure: formatTyped(minBar) })
}
