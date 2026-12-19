import { useTranslation } from 'react-i18next'
import { Languages } from 'lucide-react'
import { LANGUAGES, changeLanguage } from './index'

export default function LanguageSelector() {
  const { t, i18n } = useTranslation()
  return (
    <div className="language-selector">
      <Languages size={16} aria-hidden="true" />
      <select
        aria-label={t('language.label')} title={t('language.label')}
        value={i18n.language} onChange={e => changeLanguage(e.target.value)}
      >
        {LANGUAGES.map(l => <option key={l.code} value={l.code} lang={l.code}>{l.label}</option>)}
      </select>
    </div>
  )
}
