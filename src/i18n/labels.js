// Labels of a fixed list (evidence levels, mechanisms…), read in the current language each
// time they are displayed: labels('evidence', ['prouve']).prouve → t('evidence.prouve').
import i18n from './index'

export function labels(prefix, keys) {
  const list = {}
  for (const key of keys) {
    Object.defineProperty(list, key, { enumerable: true, get: () => i18n.t(`${prefix}.${key}`) })
  }
  return list
}
