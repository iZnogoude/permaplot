// Numbers and dates in the current interface language.
import i18n, { LANGUAGES } from './index'

const locale = () => LANGUAGES.find(l => l.code === i18n.language)?.locale

export const formatNumber = (value, options) => value.toLocaleString(locale(), options)

export const formatDate = (date, options) => new Date(date).toLocaleDateString(locale(), options)
