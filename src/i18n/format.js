// Numbers, dates and sorting in the current interface language.
import i18n, { LANGUAGES } from './index'

const locale = () => LANGUAGES.find(l => l.code === i18n.language)?.locale

export const formatNumber = (value, options) => value.toLocaleString(locale(), options)

/** A number as it was typed, with the decimal mark of the language: no rounding, no grouping. */
export const formatTyped = value => formatNumber(value, { useGrouping: false, maximumFractionDigits: 20 })

export const formatDate = (date, options) => new Date(date).toLocaleDateString(locale(), options)

/** "2 to 5", or "2" when both ends read the same */
export function formatRange({ min, max }, options) {
  const [a, b] = [formatNumber(min, options), formatNumber(max, options)]
  return a === b ? a : i18n.t('common.range', { min: a, max: b })
}

export const formatDateTime = date => new Date(date).toLocaleString(locale())

export const monthName = month => formatDate(new Date(2001, month - 1, 15), { month: 'long' })

/** "7 December 2026", from a stored day or a date and time */
export function formatLongDate(iso) {
  const date = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)
  return date.getDate() === 1
    ? i18n.t('frost.firstOfMonth', { month: formatDate(date, { month: 'long', year: 'numeric' }) })
    : formatDate(date, { day: 'numeric', month: 'long', year: 'numeric' })
}

/** A stored day ('YYYY-MM-DD'), with no time zone shift. */
export const formatDay = iso => formatDate(`${iso}T12:00:00`)

export const compareText = (a, b) => a.localeCompare(b, locale())

/** "a, b and c" */
export const formatList = items => new Intl.ListFormat(locale()).format(items)
