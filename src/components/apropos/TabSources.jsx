import { Trans, useTranslation } from 'react-i18next'
import SOURCES from '../../data/sources.json'
import RESEAU from '../../data/destinations-reseau.json'
import { catalogue, NIVEAUX } from '../../catalogue/catalogue'
import { formatDate } from '../../i18n/format'
import { NewTabLink } from '../ExternalLink'

// Crédits traduits ; celui d'OpenStreetMap est imposé tel quel
const CREDITS = {
  'climat-open-meteo': 'climate.credit.open-meteo',
  'climat-meteo-france': 'climate.credit.meteo-france',
  'meteo-open-meteo': 'weather.credit',
  'projections-climadiag': 'projections.credit',
  'restrictions-eau': 'about.waterCredit',
}
const FICHE = { text: <span lang="fr" /> } // texte des données, encore en français

// ─── Sources et crédits, partie de l'écran « À propos » (CDC §5 ; #9, #39) ─────
// Les liens s'ouvrent seulement au clic, dans un nouvel onglet, sans transmettre la page
// d'origine (docs/reseau.md, « Liens vers les sources »).
export default function TabSources() {
  const { t } = useTranslation()
  const { refusees } = catalogue()
  return (
    <div className="admin-tab-content">
      <h3>{t('about.sources')}</h3>
      <p className="muted small">
        <Trans i18nKey="about.sourcesIntro" components={{ plants: <code />, sources: <code /> }} />
      </p>

      <h4>{t('about.evidence')}</h4>
      <dl className="niveaux-preuve">
        {Object.entries(NIVEAUX).map(([id, n]) => (
          <div key={id}>
            <dt><span className={`niveau-badge niveau-${id}`}>{n.libelle}</span></dt>
            <dd className="small">{n.sens}</dd>
          </div>
        ))}
      </dl>

      <h4>{t('about.gardeningSources')}</h4>
      <ul className="liste-sources">
        {SOURCES.sources.map(s => (
          <li key={s.id}>
            <h5>{s.titre}</h5>
            <p className="small">
              <span lang="fr">{s.auteur}{s.annee ? `, ${s.annee}` : ''}</span>.{' '}
              <span className={`niveau-badge niveau-${s.niveau}`}>{NIVEAUX[s.niveau].libelle}</span>
            </p>
            <p className="small muted"><Trans i18nKey="about.usedFor" values={{ text: s.utiliseePour }} components={FICHE} /></p>
            <p className="small muted"><Trans i18nKey="about.rights" values={{ text: s.droits }} components={FICHE} /></p>
            <p className="small">
              <NewTabLink href={s.url}>{s.url}</NewTabLink>
              <span className="muted"> {t('about.readOn', { date: formatDate(s.consulteLe) })}</span>
            </p>
          </li>
        ))}
      </ul>

      <h4>{t('about.online')}</h4>
      <p className="muted small">
        {t('about.onlineIntro')}
      </p>
      <ul className="liste-sources">
        {RESEAU.destinations.filter(d => d.statut === 'actif' && d.credit).map(d => (
          <li key={d.id}>
            <h5>{t(`about.services.${d.id}`)}</h5>
            <p className="small">
              <NewTabLink href={d.credit.url}>{CREDITS[d.id] ? t(CREDITS[d.id]) : d.credit.texte}</NewTabLink>
              {' '}{t('about.licenceOf')}{' '}
              <NewTabLink href={d.credit.licenceUrl}>{d.credit.licence}</NewTabLink>
            </p>
          </li>
        ))}
      </ul>

      {refusees.length > 0 && (
        <div className="sauvegarde-confirmation" role="status">
          <p className="warn-text small">
            {t('about.refused', { count: refusees.length })}
            {' '}{refusees.map(r => `${r.cle ?? '?'} (${r.raisons.join(', ')})`).join(' ; ')}
          </p>
        </div>
      )}
    </div>
  )
}
