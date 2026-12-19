// Numbers, dates and sorting in the current interface language.
import i18n, { LANGUAGES } from './index'

const locale = () => LANGUAGES.find(l => l.code === i18n.language)?.locale

export const formatNumber = (value, options) => value.toLocaleString(locale(), options)

/** A number as it was typed, with the decimal mark of the language: no rounding, no grouping. */
export const formatTyped = value => formatNumber(value, { useGrouping: false, maximumFractionDigits: 20 })

export const formatDate = (date, options) => new Date(date).toLocaleDateString(locale(), options)

/** A stored day ('YYYY-MM-DD'), with no time zone shift. */
export const formatDay = iso => formatDate(`${iso}T12:00:00`)

export const compareText = (a, b) => a.localeCompare(b, locale())

/** "a, b and c" */
export const formatList = items => new Intl.ListFormat(locale()).format(items)
