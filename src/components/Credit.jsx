import { Trans } from 'react-i18next'
import ExternalLink from './ExternalLink'

/** Credit of a data service: its name and its licence, both linked. */
export default function Credit({ name, url, licence, licenceUrl }) {
  return (
    <Trans i18nKey="common.credit" values={{ name, licence }}
      components={{ site: <ExternalLink href={url} />, licence: <ExternalLink href={licenceUrl} /> }} />
  )
}
