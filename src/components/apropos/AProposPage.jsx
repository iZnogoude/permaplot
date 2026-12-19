import { useTranslation } from 'react-i18next'
import { dependances, depot, version, texteLicence } from 'virtual:licences'
import SOURCES from '../../data/sources.json'
import { NewTabLink } from '../ExternalLink'
import TabSources from './TabSources'

// ─── À propos : licences et crédits (CDC §5 Licences, #39) ───────────────────
// Tout est embarqué dans l'application (lisible hors ligne) ; les liens ne s'ouvrent qu'au clic.
export default function AProposPage() {
  const { t } = useTranslation()
  return (
    <div className="page-calendrier page-apropos">
      <h2>{t('about.title')}</h2>

      <section>
        <h3>Permaplot {version}</h3>
        <p className="small">
          {t('about.licence')}
        </p>
        <p className="small">
          {t('about.code')} <NewTabLink href={depot}>{depot}</NewTabLink>
        </p>
        <details>
          <summary>{t('about.fullLicence')}</summary>
          <pre className="texte-licence">{texteLicence}</pre>
        </details>
      </section>

      <section>
        <h3>{t('about.libraries')}</h3>
        <ul className="liste-licences">
          {dependances.map(d => (
            <li key={d.nom}>
              <details>
                <summary>{d.nom}{d.version && ` ${d.version}`} — {d.licence}</summary>
                <pre className="texte-licence">{d.texte}</pre>
              </details>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3>{t('about.dataLicence')}</h3>
        <p className="small">
          {SOURCES.licenceDonnees ?? t('about.dataLicencePending')}
        </p>
      </section>

      <TabSources />
    </div>
  )
}
