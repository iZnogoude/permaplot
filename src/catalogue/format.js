// Mise en forme lisible des valeurs du catalogue de plantes (src/data/plantes.json),
// dans la langue de l'interface (`plants` des locales).
import i18n from '../i18n/index.js'
import { formatTyped as nombre } from '../i18n/format.js'
import { labels } from '../i18n/labels.js'

const t = (cle, valeurs) => i18n.t(cle, valeurs)
const absent = v => v === null || v === undefined

/** « 10 à 15 cm », « 46 cm », « au moins 2 sem. » ; null si pas de valeur. */
export function plage(v, unite = '') {
  if (!v || absent(v.min)) return null
  const u = unite ? ` ${unite}` : ''
  if (absent(v.max)) return t('plants.values.atLeast', { value: `${nombre(v.min)}${u}` })
  if (v.min === v.max) return `${nombre(v.min)}${u}`
  return t('common.range', { min: nombre(v.min), max: `${nombre(v.max)}${u}` })
}

const semaines = n => t('plants.weeks', { count: n, number: nombre(n) })
const deSemaines = (a, b) => (a === b ? semaines(b) : t('common.range', { min: nombre(a), max: semaines(b) }))

/** Période exprimée en semaines par rapport à la dernière gelée (négatif = avant). */
export function semainesGelee({ min, max }) {
  if (absent(max)) {
    return min <= 0 ? t('plants.frost.after') : t('plants.frost.orMore', { weeks: semaines(min) })
  }
  if (min === 0 && max === 0) return t('plants.frost.onDate')
  if (max <= 0) return t('plants.frost.before', { weeks: deSemaines(max === 0 ? 0 : -max, -min) })
  if (min >= 0) return t('plants.frost.afterBy', { weeks: deSemaines(min, max) })
  return t('plants.frost.across', { before: semaines(-min), after: semaines(max) })
}

export const MODES = labels('calendar.modes', ['repiquage', 'semis', 'plantation'])
const CONDITIONS = labels('plants.values', ['sol-degele'])

/** Une façon de mettre la plante en place, en une phrase. */
export function miseEnPlace(o) {
  const verbe = MODES[o.mode] ?? o.mode
  if (o.semaines) return `${verbe} ${semainesGelee(o.semaines)}`
  if (o.solMinC !== undefined) return `${verbe} ${t('plants.values.soilAt', { temperature: nombre(o.solMinC) })}`
  if (o.condition) return `${verbe} ${CONDITIONS[o.condition] ?? o.condition}`
  return verbe
}

export function germination(g) {
  const parties = [t('plants.values.min', { value: nombre(g.min) })]
  const optimale = g.plageOptimale && plage(g.plageOptimale, '°C')
  if (g.optimum !== undefined) {
    parties.push(t('plants.values.optimum', { value: `${nombre(g.optimum)} °C` })
      + (optimale ? ` ${t('plants.values.range', { range: optimale })}` : ''))
  } else if (optimale) parties.push(t('plants.values.optimum', { value: optimale }))
  if (g.max !== undefined) parties.push(t('plants.values.max', { value: nombre(g.max) }))
  return parties.join(' · ')
}

export function kc(k) {
  return [
    k.ini !== undefined && t('plants.values.kcStart', { value: nombre(k.ini) }),
    k.mid !== undefined && t('plants.values.kcMid', { value: nombre(k.mid) }),
    k.end && t('plants.values.kcEnd', { value: plage(k.end) }),
  ].filter(Boolean).join(' · ')
}

export function recolte(r) {
  return t(`plants.values.since.${r.depuis}`, { duration: plage(r, t('units.jours')) })
}

export const GROUPES_ROTATION = labels('rotation.groups',
  ['choux', 'legumineuses', 'alliacees', 'solanacees', 'racines', 'hors-rotation'])
export const RUSTICITES = labels('plants.hardiness', ['rustique', 'semi-rustique', 'frileuse', 'tres-frileuse'])

/** Valeur simple d'un champ codé, en clair. */
export function valeurSimple(champ, v) {
  if (champ === 'groupeRotation') return GROUPES_ROTATION[v] ?? v
  if (champ === 'rusticite') return RUSTICITES[v] ?? v
  if (champ === 'frileuse') return t(v ? 'plants.values.tender' : 'plants.values.notTender')
  return String(v)
}
