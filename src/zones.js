// Zones et secteurs (CDC F2.6) : démarche de conception permacole (Mollison, Holmgren).
// Zone = fréquence de visite d'un élément ; secteur = ce qui traverse le terrain sans qu'on
// le contrôle. Le jardinier note ce qu'il observe : rien n'est calculé ni deviné.
import i18n from './i18n'
import { formatNumber } from './i18n/format'

// Les libellés sont lus dans la langue de l'interface (src/i18n/locales).
export const ZONES = [0, 1, 2, 3, 4, 5].map(numero => ({
  numero,
  get frequence() { return i18n.t(`zones.${numero}.frequency`) },
  get exemples() { return i18n.t(`zones.${numero}.examples`) },
}))

export const libelleZone = numero => {
  const z = ZONES.find(x => x.numero === numero)
  return z ? i18n.t('zones.description', { number: z.numero, frequency: z.frequence, examples: z.exemples }) : null
}

const secteur = (cle, couleur) => ({ cle, couleur, get libelle() { return i18n.t(`sectors.types.${cle}`) } })
export const TYPES_SECTEUR = [
  secteur('vent', '#a5b4fc'),
  secteur('soleil', '#facc15'),
  secteur('ruissellement', '#38bdf8'),
  secteur('gel', '#e0f2fe'),
]

// Caps en degrés depuis le nord, dans le sens des aiguilles d'une montre. `de`, `vers` et
// `a` : « du nord », « vers le nord », « au nord »
export const DIRECTIONS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'].map((cle, i) => ({
  cap: i * 45,
  get libelle() { return i18n.t(`directions.${cle}.name`) },
  get de() { return i18n.t(`directions.${cle}.from`) },
  get vers() { return i18n.t(`directions.${cle}.to`) },
  get a() { return i18n.t(`directions.${cle}.in`) },
}))

export const RAYON_DEFAUT_M = 2 // taille du dessin sur le plan

const direction = cap => DIRECTIONS.find(d => d.cap === cap)

export const nomSecteur = s => TYPES_SECTEUR.find(t => t.cle === s.type)?.libelle ?? i18n.t('sectors.unknown')

export function decrireSecteur(s) {
  if (s.type === 'gel') return i18n.t('sectors.radius', { radius: formatNumber(s.rayonM ?? RAYON_DEFAUT_M) })
  if (s.type === 'soleil') {
    const lever = direction(s.lever), coucher = direction(s.coucher)
    return lever && coucher ? i18n.t('sectors.sun', { rise: lever.a, set: coucher.a }) : i18n.t('sectors.sunMissing')
  }
  const d = direction(s.direction)
  if (!d) return i18n.t('sectors.directionMissing')
  return s.type === 'vent' ? i18n.t('sectors.wind', { from: d.de }) : i18n.t('sectors.runoff', { to: d.vers })
}

/** Vecteur unitaire, à l'écran (y vers le bas), d'un cap sur un plan dont le nord est tourné de `nord`°. */
export function vecteur(cap, nord) {
  const a = (cap + (Number(nord) || 0)) * Math.PI / 180
  return { x: Math.sin(a), y: -Math.cos(a) }
}
