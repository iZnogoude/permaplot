// Content of the reference sheets in the other languages, read at display time: the database
// and `src/data` keep the French text. A text with no translation is shown in French.
import i18n from '../index.js'
import PLANTS from '../../data/plantes.json'
import plantsEn from './plants.en.json'
import companionsEn from './companions.en.json'
import pestsEn from './pests.en.json'

const PLANT_NAMES = new Map(PLANTS.plantes.map(p => [p.cle, p.nom]))
const SHEETS = { en: { ...plantsEn, companions: companionsEn, pests: pestsEn } }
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
