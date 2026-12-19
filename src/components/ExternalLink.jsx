import { ExternalLink as Icon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** Link to another site. Its text comes from the caller, or from <Trans>. */
export default function ExternalLink({ href, children }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
}

/** Same link, with an icon and a warning that it opens in a new tab. */
export function NewTabLink({ href, children }) {
  const { t } = useTranslation()
  return (
    <ExternalLink href={href}>
      {children}<Icon size={11} aria-hidden="true"/><span className="sr-only"> {t('common.newTab')}</span>
    </ExternalLink>
  )
}
