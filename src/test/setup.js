// Base IndexedDB simulée en mémoire : permet de tester le code qui utilise Dexie
// (sauvegarde, migrations, export/import) sans navigateur.
import 'fake-indexeddb/auto'
// Textes de l'interface : en français dans les tests, quelle que soit la langue de la machine
import i18n, { DEFAULT_LANGUAGE } from '../i18n'

await i18n.changeLanguage(DEFAULT_LANGUAGE)
