// Interface languages. Every translation is bundled: no request, works offline.
// To add a language, see "Translations" in CONTRIBUTING.md.
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import fr from './locales/fr.json'
import en from './locales/en.json'

// `locale` drives number and date formats. English uses British conventions: metric units
// and day before month, like the rest of the app.
export const LANGUAGES = [
  { code: 'fr', label: 'Français', locale: 'fr-FR' },
  { code: 'en', label: 'English (beta)', locale: 'en-GB' },
]

// French is the reference: a text missing from another language is shown in French.
export const DEFAULT_LANGUAGE = 'fr'
// For a browser set to none of the languages above.
export const INTERNATIONAL_LANGUAGE = 'en'
export const STORAGE_KEY = 'permaplot.language'

const isSupported = code => LANGUAGES.some(l => l.code === code)

// The language belongs to this device, not to the garden: it is kept out of the database,
// and so out of backups. Storage may be missing or blocked: the choice then lasts until reload.
export function storedLanguage() {
  try {
    const code = globalThis.localStorage?.getItem(STORAGE_KEY)
    return isSupported(code) ? code : null
  } catch {
    return null
  }
}

/** First language of the browser that the app has ("fr-CA" gives "fr"), in the user's order. */
export function browserLanguage(languages = globalThis.navigator?.languages ?? []) {
  return languages.map(tag => tag.toLowerCase().split('-')[0]).find(isSupported) ?? INTERNATIONAL_LANGUAGE
}

/** Language at start-up: the one chosen on this device, otherwise the browser's. */
export const startLanguage = () => storedLanguage() ?? browserLanguage()

export async function changeLanguage(code) {
  if (!isSupported(code)) return
  await i18n.changeLanguage(code)
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, code)
  } catch { /* storage blocked */ }
}

i18n.on('languageChanged', code => {
  if (typeof document !== 'undefined') document.documentElement.lang = code
})

i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: startLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  initAsync: false, // translations are already here: ready before the first render
  interpolation: { escapeValue: false }, // React already escapes
})

export default i18n
