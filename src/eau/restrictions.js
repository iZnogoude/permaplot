// Restrictions d'eau en vigueur (CDC F2.8, #31) : API VigiEau de l'État, sans clé.
// Documentation : https://github.com/MTES-MCT/vigieau-api ; jeu « Donnée Sécheresse -
// VigiEau » (Licence Ouverte). L'application montre le niveau, l'arrêté et ses mesures
// tels que publiés, elle ne les interprète pas. Facultatif, désactivé par défaut.
// Accès au réseau injecté (`telecharger`, même contrat que `fetch`).
import { getSetting, setSetting } from '../db/database.js'
import i18n from '../i18n'
import { labels } from '../i18n/labels'

export const HOTE = 'api.vigieau.gouv.fr'

export const ATTRIBUTION = {
  url: 'https://vigieau.gouv.fr',
  licence: 'Licence Ouverte 2.0',
  licenceUrl: 'https://www.data.gouv.fr/pages/legal/licences/etalab-2-0',
}

export const NIVEAUX_GRAVITE = labels('waterLimits.levels', ['vigilance', 'alerte', 'alerte_renforcee', 'crise'])
export const TYPES_EAU = labels('waterLimits.types', ['AEP', 'SUP', 'SOU'])

const milliemes = v => String(Math.round(Number(v) * 1000) / 1000)

/** Sans position : le code commune. Avec : les coordonnées, au millième de degré (~100 m). */
export function urlRestrictions({ commune, position }) {
  const p = new URLSearchParams(position
    ? { lat: milliemes(position.lat), lon: milliemes(position.lon) }
    : { commune: commune.code })
  p.set('profil', 'particulier')
  return `https://${HOTE}/api/zones?${p}`
}

const jour = d => (d ? String(d).slice(0, 10) : null)

/** → { commune, zones: [{ nom, type, niveau, arrete, usages }], obtenuLe } */
export async function obtenirRestrictions({ commune, position, telecharger = url => fetch(url), maintenant = new Date() }) {
  const r = await telecharger(urlRestrictions({ commune, position }))
  if (r.status === 409) {
    throw Object.assign(new Error(i18n.t('waterLimits.errors.severalZones')), { plusieursZones: true })
  }
  if (!r.ok) throw new Error(i18n.t('network.status', { status: r.status }))
  const corps = await r.json().catch(() => null)
  if (!Array.isArray(corps)) throw new Error(i18n.t('network.unexpected', { service: 'VigiEau' }))
  // VigiEau ne garantit pas l'ordre des zones : tri par type d'eau, pour un écran stable
  const ordre = Object.keys(TYPES_EAU)
  const zones = [...corps].sort((a, b) => ordre.indexOf(a.type) - ordre.indexOf(b.type)).map(z => ({
    nom: z.nom,
    type: z.type,
    niveau: z.niveauGravite,
    arrete: z.arrete
      ? { url: z.arrete.cheminFichier ?? null, cadre: z.arrete.cheminFichierArreteCadre ?? null, debut: jour(z.arrete.dateDebutValidite), fin: jour(z.arrete.dateFinValidite) }
      : null,
    usages: (z.usages ?? []).map(u => ({ nom: u.nom, thematique: u.thematique, description: u.description })),
  }))
  return { commune: { code: commune.code, nom: commune.nom }, zones, obtenuLe: maintenant.toISOString() }
}

export const lireEauActive = async () => (await getSetting('eauActive')) === true
export const activerEau = actif => setSetting('eauActive', actif === true)
export const enregistrerRestrictions = r => setSetting('eauRestrictions', r)
export const lireRestrictions = async () => (await getSetting('eauRestrictions')) ?? null
