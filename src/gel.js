// Date de gel du terrain (CDC F1.7). Saisie par le jardinier, jamais supposée : sans elle,
// pas de calendrier calculé. Gardée dans les réglages (clé `gel`), donc dans l'export :
//   { derniere: { mediane: 'MM-JJ'|null, quintile: 'MM-JJ'|null },
//     premiere: 'MM-JJ'|null, risque: 'mediane'|'quintile' }
// `derniere` : dernière gelée de printemps ; `premiere` : première gelée d'automne ;
// `risque` : la date de dernière gelée retenue pour les calculs.
import { getSetting, setSetting } from './db/database.js'
import i18n from './i18n'
import { formatDate } from './i18n/format'
import { labels } from './i18n/labels'

export const RISQUES = labels('frost.risks', ['mediane', 'quintile'])

// Le 29 février est écarté : la date doit exister chaque année
const JOURS_DU_MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

const deux = n => String(n).padStart(2, '0')

// { jour, mois } (textes) → { ok, valeur: 'MM-JJ'|null } ou { ok: false, message }
function lireJourMois({ jour, mois }, champ) {
  const refus = cle => ({ ok: false, message: i18n.t(`frost.errors.${cle}`, { field: i18n.t(`frost.names.${champ}`) }) })
  if (jour === '' && mois === '') return { ok: true, valeur: null }
  const j = Number(jour)
  const m = Number(mois)
  if (jour === '' || mois === '') return refus('incomplete')
  if (!Number.isInteger(j) || !Number.isInteger(m) || m < 1 || m > 12 || j < 1 || j > JOURS_DU_MOIS[m - 1]) {
    return refus('notYearly')
  }
  return { ok: true, valeur: `${deux(m)}-${deux(j)}` }
}

/** Contrôle la saisie : { mediane, quintile, premiere: {jour, mois}, risque }. */
export function lireGel(saisie) {
  const lues = {}
  for (const champ of ['mediane', 'quintile', 'premiere']) {
    const r = lireJourMois(saisie[champ], champ)
    if (!r.ok) return r
    lues[champ] = r.valeur
  }
  const { mediane, quintile, premiere } = lues
  const { risque } = saisie
  if (!lues[risque]) {
    return { ok: false, message: i18n.t('frost.errors.missing', { risk: RISQUES[risque] }) }
  }
  if (mediane && quintile && quintile < mediane) {
    return { ok: false, message: i18n.t('frost.errors.order') }
  }
  return { ok: true, valeur: { derniere: { mediane, quintile }, premiere, risque } }
}

/** Date de dernière gelée qui sert aux calculs ('MM-JJ'), ou null si elle n'est pas saisie. */
export function dateGelRetenue(gel) {
  return gel?.derniere?.[gel.risque] ?? null
}

/** « 15 avril », « 1er mai » ; « non renseigné » sans date. */
export function formaterJourMois(date) {
  if (!date) return i18n.t('frost.notSet')
  const jour = `2001-${date}T12:00:00`
  return date.endsWith('-01')
    ? i18n.t('frost.firstOfMonth', { month: formatDate(jour, { month: 'long' }) })
    : formatDate(jour, { day: 'numeric', month: 'long' })
}

export const lireGelEnregistre = () => getSetting('gel')
export const enregistrerGel = gel => setSetting('gel', gel)
