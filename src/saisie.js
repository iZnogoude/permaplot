import LIMITES from './data/bornes.json'
import i18n from './i18n'

// Lecture contrôlée des champs numériques : nombres finis, bornes, champs facultatifs
// vraiment facultatifs. Les bornes sont des garde-fous de bon sens (refuser 0, négatif ou
// absurde), pas des données de jardinage : aucune valeur agronomique n'est portée ici.
// Les valeurs vivent dans src/data/bornes.json : les modifier ne demande aucun code.

// Libellé et unité sont lus au moment de l'affichage, dans la langue de l'interface
// (`limits` et `units` de src/i18n/locales) ; un appelant peut les remplacer.
export const BORNES = Object.fromEntries(Object.entries(LIMITES).map(([cle, { min, max, unite }]) => [cle, {
  min, max,
  get libelle() { return i18n.t(`limits.${cle}`) },
  get unite() { return unite && i18n.t(`units.${unite}`, { defaultValue: unite }) },
}]))

const vide = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '')

// Lit un nombre (texte ou nombre) : { ok: true, valeur } ou { ok: false, message }.
// Un champ facultatif vide donne { ok: true, valeur: null }.
export function lireNombre(texte, borne, { optionnel = false, entier = false } = {}) {
  if (vide(texte) && optionnel) return { ok: true, valeur: null }
  const refus = () => ({
    ok: false,
    message: i18n.t(entier ? 'input.integer' : 'input.number', {
      label: borne.libelle, min: borne.min, max: borne.max, unit: borne.unite ? ` ${borne.unite}` : '',
    }),
  })
  if (vide(texte)) return refus()
  const v = typeof texte === 'number' ? texte : Number(String(texte).trim().replace(',', '.'))
  if (!Number.isFinite(v) || v < borne.min || v > borne.max) return refus()
  if (entier && !Number.isInteger(v)) return refus()
  return { ok: true, valeur: v }
}

// Lit plusieurs champs : { nom: { texte, borne, optionnel?, entier? } }.
// Renvoie { ok: true, valeurs } ou { ok: false, message } (premier champ refusé).
export function lireChamps(champs) {
  const valeurs = {}
  for (const [nom, { texte, borne, optionnel, entier }] of Object.entries(champs)) {
    const r = lireNombre(texte, borne, { optionnel, entier })
    if (!r.ok) return { ok: false, message: r.message }
    valeurs[nom] = r.valeur
  }
  return { ok: true, valeurs }
}

// Position du terrain : tout est facultatif, mais latitude et longitude vont ensemble.
export function lireGps(lat, lon, altitude) {
  if (vide(lat) !== vide(lon)) {
    return { ok: false, message: i18n.t('input.latitudeAndLongitude') }
  }
  return lireChamps({
    lat: { texte: lat, borne: BORNES.latitude, optionnel: true },
    lon: { texte: lon, borne: BORNES.longitude, optionnel: true },
    altitude: { texte: altitude, borne: BORNES.altitudeGpsM, optionnel: true },
  })
}

// Valeur de départ d'un champ à partir d'une donnée enregistrée : les NaN écrits par les
// anciennes versions (GPS vide) deviennent un champ vide.
export const texteSaisie = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : (typeof v === 'string' ? v : ''))

const nombre = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

// Texte du récapitulatif de la position : jamais « NaN ».
export function formaterGps(gps) {
  const lat = nombre(gps?.lat), lon = nombre(gps?.lon), alt = nombre(gps?.altitude)
  if (lat === null || lon === null) return i18n.t('common.notProvided')
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}` + (alt === null ? '' : ` · ${alt} m`)
}
