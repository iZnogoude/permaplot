// Conception des planches (CDC F1.8) : repères et quantités à prévoir selon le type et
// les dimensions. Les valeurs viennent de src/data/planches.json (RHS) ; butte et lasagne
// sont des traditions : aucune quantité de construction n'est calculée pour elles.
import R from './data/planches.json'
import i18n from './i18n'
import { formatNumber } from './i18n/format'

const type = (cle, niveau) => ({ cle, niveau, get libelle() { return i18n.t(`beds.types.${cle}`) } })
export const TYPES_PLANCHE = [
  type('pleine-terre', 'reconnu'),
  type('bac', 'reconnu'),
  type('lasagne', 'tradition'),
  type('butte', 'tradition'),
]

const metres = cm => formatNumber(cm / 100)

// Sources du repère de chaque type (textes : `beds.tips` des locales)
const SOURCES_REPERES = { 'pleine-terre': ['rhs-no-dig'], bac: ['rhs-bac'], lasagne: [], butte: ['wsu-butte'] }

// 1 m² sur 1 cm d'épaisseur = 10 L
const litres = (m2, cm) => Math.round(m2 * cm * 10)

function quantites(type, m2, profondeurCm) {
  const couche = (cle, libelle, min, max, source) => ({ cle, libelle, minL: litres(m2, min), maxL: litres(m2, max), source })
  const liste = []
  if (type === 'pleine-terre') {
    const { min, max } = R.compostCreationCm
    liste.push(couche('compost-creation', i18n.t('beds.compostFirstYear', { min, max }), min, max, 'rhs-no-dig'))
    liste.push(couche('compost-annuel', i18n.t('beds.compostYearly', { depth: R.compostAnnuelCm }), R.compostAnnuelCm, R.compostAnnuelCm, 'rhs-no-dig'))
  }
  if (type === 'bac' && profondeurCm > R.bac.sousLeBordCm) {
    const hauteur = profondeurCm - R.bac.sousLeBordCm
    const total = R.bac.parts.reduce((s, p) => s + p.parts, 0)
    const melange = couche('melange', i18n.t('beds.fillingMix', { depth: formatNumber(hauteur) }), hauteur, hauteur, 'rhs-bac')
    melange.parts = R.bac.parts.map(p => ({
      ...p, libelle: i18n.t(`beds.mix.${p.cle}`), litres: litres(m2, hauteur * p.parts / total),
    }))
    liste.push(melange)
  }
  const { min, max } = R.paillisCm
  liste.push(couche('paillis', i18n.t('beds.mulch', { min: formatNumber(min), max: formatNumber(max) }), min, max, 'rhs-paillage'))
  return liste
}

function alerteLargeur(type, largeurCm, longueurCm) {
  const petitCote = Math.min(largeurCm, longueurCm)
  const max = type === 'bac' ? R.bac.largeurMaxCm : R.largeurMaxCm
  if (!(petitCote > max)) return null
  return i18n.t('beds.tooWide', { width: metres(petitCote), max: metres(max) })
}

/**
 * Conseils pour une planche { type?, largeurCm, longueurCm, profondeurCm? } :
 * { niveau, reperes, sources, quantites: [{ cle, libelle, minL, maxL, source, parts? }],
 *   manque, alerteLargeur }.
 */
export function conseilPlanche({ type, largeurCm, longueurCm, profondeurCm }) {
  const largeur = Number(largeurCm), longueur = Number(longueurCm), profondeur = Number(profondeurCm)
  const m2 = largeur > 0 && longueur > 0 ? largeur * longueur / 10000 : 0
  const infos = TYPES_PLANCHE.find(t => t.cle === type)
  return {
    niveau: infos?.niveau ?? null,
    reperes: SOURCES_REPERES[type] ? [i18n.t(`beds.tips.${type}`, { gap: R.bac.sousLeBordCm })] : [],
    sources: [...(SOURCES_REPERES[type] ?? []), 'rhs-no-dig'].filter((s, i, a) => a.indexOf(s) === i),
    allees: i18n.t('beds.paths', { width: metres(R.largeurMaxCm), path: R.alleeCm }),
    quantites: m2 ? quantites(type, m2, profondeur) : [],
    manque: type === 'bac' && !(profondeur > R.bac.sousLeBordCm) ? i18n.t('beds.depthMissing') : null,
    alerteLargeur: alerteLargeur(type, largeur, longueur),
  }
}
