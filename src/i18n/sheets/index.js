// Content of the reference sheets in the other languages, read at display time: the database
// and `src/data` keep the French text. A text with no translation is shown in French.
import i18n from '../index.js'
import PLANTS from '../../data/plantes.json'
import plantsEn from './plants.en.json'
import companionsEn from './companions.en.json'
import pestsEn from './pests.en.json'
import fruitsEn from './fruits.en.json'
import greenManuresEn from './greenManures.en.json'
import breedsEn from './breeds.en.json'
import sourcesEn from './sources.en.json'

const PLANT_NAMES = new Map(PLANTS.plantes.map(p => [p.cle, p.nom]))
const SHEETS = {
  en: {
    ...plantsEn, companions: companionsEn, pests: pestsEn, fruits: fruitsEn,
    greenManures: greenManuresEn, breeds: breedsEn, sources: sourcesEn,
  },
}
const sheets = () => SHEETS[i18n.language]

const FRENCH_FAMILIES = new Map(Object.values(SHEETS).flatMap(({ families }) =>
  Object.entries(families).map(([french, name]) => [name.toLowerCase(), french])))

/** Name of a plant. A name that the gardener typed is never translated. */
export function plantName(plant) {
  return PLANT_NAMES.get(plant.cle) === plant.nom ? sheets()?.plants[plant.cle]?.name ?? plant.nom : plant.nom
}

/** Name of a botanical family, stored in French. */
export const familyName = french => sheets()?.families[french] ?? french

/** A family as it is stored: in French when it is a known one, so that rotation can compare them. */
export const storedFamily = typed => FRENCH_FAMILIES.get(typed.trim().toLowerCase()) ?? typed.trim()

/** Note on a catalogue value. */
export const plantNote = (plant, field) =>
  sheets()?.plants[plant.cle]?.notes?.[field] ?? plant[field].note

/** Text of a companion planting entry: affirmation, constat, mythe or note. */
export const companionText = (entry, field) => sheets()?.companions[entry.cle]?.[field] ?? entry[field]

/** Pest, disease or beneficial animal sheet, with its texts in the current language. */
export function pestSheet(sheet) {
  const { methodes = [], ...texts } = sheets()?.pests[sheet.cle] ?? {}
  return { ...sheet, ...texts, methodes: sheet.methodes.map((m, i) => ({ ...m, texte: methodes[i] ?? m.texte })) }
}

/** Fruit tree, soft fruit or perennial herb sheet, with its texts in the current language. */
export function fruitSheet(sheet) {
  const { sheets: texts, rootstocks, vigour } = sheets()?.fruits ?? {}
  const own = texts?.[sheet.cle]
  if (!own) return sheet
  const section = key => sheet[key]?.map((v, i) => ({ ...v, texte: own[key]?.[i] ?? v.texte }))
  return {
    ...sheet, nom: own.nom, lacunes: own.lacunes ?? sheet.lacunes,
    espacement: section('espacement'), taille: section('taille'), recolte: section('recolte'), aSavoir: section('aSavoir'),
    porteGreffes: sheet.porteGreffes?.map(p => ({ ...p, nom: rootstocks[p.nom] ?? p.nom, vigueur: vigour[p.vigueur] ?? p.vigueur })),
  }
}

/** Words that link a tree to its sheet, in every language: a plan keeps its sheets when the language changes. */
export const fruitWords = sheet =>
  [...sheet.mots, ...Object.values(SHEETS).flatMap(({ fruits }) => fruits.sheets[sheet.cle]?.mots ?? [])]

/** Species that start with one of these words without being that fruit (cherry laurel…). */
export const FRUIT_HOMONYMS = Object.values(SHEETS).flatMap(({ fruits }) => fruits.homonyms)

/** Green manure, with its texts in the current language. */
export function greenManureSheet(sheet) {
  const own = sheets()?.greenManures.species[sheet.cle]
  const famille = { ...sheet.famille, valeur: familyName(sheet.famille.valeur) }
  if (!own) return { ...sheet, famille }
  const list = key => sheet[key]?.map((v, i) => ({ ...v, valeur: own[key]?.[i] ?? v.valeur }))
  return {
    ...sheet, famille, nom: own.nom,
    semis: { ...sheet.semis, texte: own.semis ?? sheet.semis.texte },
    enPlace: sheet.enPlace && { ...sheet.enPlace, valeur: own.enPlace ?? sheet.enPlace.valeur },
    hiver: list('hiver'), remarques: list('remarques'),
  }
}

/** Rules about green manures, in the order of `src/data/engrais-verts.json`. */
export const greenManureRules = rules =>
  rules.map((rule, i) => ({ ...rule, texte: sheets()?.greenManures.rules[i] ?? rule.texte }))

const FRENCH_SUITED_TO = new Map(Object.values(SHEETS).flatMap(({ breeds }) =>
  Object.entries(breeds.suitedTo).map(([french, text]) => [text, french])))

/** Climate that suits a chicken breed: the texts supplied with the app are translated, not the gardener's. */
export const suitedTo = text => sheets()?.breeds.suitedTo[text] ?? text

/** The same text as it is stored: in French when it is one supplied with the app. */
export const storedSuitedTo = typed => FRENCH_SUITED_TO.get(typed) ?? typed

/** A source, with its name, use and rights in the current language. Titles stay as published. */
export const sourceSheet = source => ({ ...source, ...sheets()?.sources[source.id] })
