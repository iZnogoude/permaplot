// Grainothèque (CDC F2.7) : lots de semences et alerte de péremption.
// Table `semences` : { planteId, variete, provenance, annee (ou null), quantite, unite }.
// Les durées de conservation viennent de src/data/semences.json (CSU) : une plante sans
// durée sourcée ne déclenche jamais d'alerte.
import CONSERVATION from './data/semences.json'
import { BORNES, lireNombre } from './saisie.js'
import i18n from './i18n'
import { labels } from './i18n/labels'

export const UNITES_SEMENCE = labels('seeds.units', ['graines', 'g', 'sachets'])
export const SOURCE_CONSERVATION = CONSERVATION.source

export const dureeConservation = plante => CONSERVATION.annees[plante?.cle] ?? null

/** « environ 4 ans » */
export const texteDuree = duree => i18n.t('seeds.life', { count: duree })

/** Alerte d'un lot pour l'année en cours : { niveau: 'derniere' | 'depassee', message } ou null. */
export function etatSemence(lot, plante, anneeCourante = new Date().getFullYear()) {
  const duree = dureeConservation(plante)
  if (!duree || !lot.annee) return null
  const age = anneeCourante - lot.annee
  if (age < duree) return null
  const life = texteDuree(duree)
  return age === duree
    ? { niveau: 'derniere', message: i18n.t('seeds.lastYear', { life }) }
    : { niveau: 'depassee', message: i18n.t('seeds.tooOld', { life, age }) }
}

/** Contrôle la saisie d'un lot (champs texte du formulaire). */
export function lireSemence(saisie, anneeCourante = new Date().getFullYear()) {
  const planteId = Number(saisie.planteId) || null
  if (!planteId) return { ok: false, message: i18n.t('crops.plantMissing') }
  const annee = lireNombre(saisie.annee, { ...BORNES.saison, libelle: i18n.t('seeds.seedYear'), max: anneeCourante }, { optionnel: true, entier: true })
  if (!annee.ok) return annee
  const quantite = lireNombre(saisie.quantite, BORNES.quantiteSemence, { optionnel: true })
  if (!quantite.ok) return quantite
  return {
    ok: true,
    valeur: {
      planteId,
      variete: (saisie.variete ?? '').trim(),
      provenance: (saisie.provenance ?? '').trim(),
      annee: annee.valeur,
      quantite: quantite.valeur,
      unite: quantite.valeur === null ? null : (UNITES_SEMENCE[saisie.unite] ? saisie.unite : 'graines'),
    },
  }
}
