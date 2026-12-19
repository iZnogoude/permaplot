import { useState } from 'react'
import { useTranslation, Trans } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { getSetting } from '../../db/database'
import { chercherCommunes, lireProjections, arrondirPosition, HOTE_PROJECTIONS, LETTRES_MIN_COMMUNE } from '../../climat'
import {
  obtenirRestrictions, enregistrerRestrictions, lireRestrictions, lireEauActive, activerEau,
  HOTE, ATTRIBUTION, NIVEAUX_GRAVITE, TYPES_EAU,
} from '../../eau/restrictions'
import { formatDay, formatDateTime } from '../../i18n/format'

// ─── Restrictions d'eau de la commune, d'après VigiEau (F2.8, #31) ────────────

const departement = code => code.slice(0, /^9[78]/.test(code) ? 3 : 2)
const Lien = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>

// Noms de zone et mesures : textes officiels, en français
function Zone({ zone }) {
  const { t } = useTranslation()
  const { arrete } = zone
  const periode = arrete?.debut ? (arrete.fin ? 'zoneRange' : 'zoneFrom') : 'zone'
  return (
    <li className="info-badge small">
      <h4>{t('waterLimits.zoneTitle', { type: TYPES_EAU[zone.type] ?? zone.type, level: NIVEAUX_GRAVITE[zone.niveau] ?? zone.niveau ?? t('waterLimits.noLevel') })}</h4>
      <p>
        <Trans i18nKey={`waterLimits.${periode}`} components={{ name: <span lang="fr" /> }}
          values={{ name: zone.nom, start: arrete?.debut && formatDay(arrete.debut), end: arrete?.fin && formatDay(arrete.fin) }} />
      </p>
      <p>
        {arrete?.url ? <Lien href={arrete.url}>{t('waterLimits.order')}</Lien> : t('waterLimits.noOrder')}
        {arrete?.cadre && <>{' · '}<Lien href={arrete.cadre}>{t('waterLimits.frameworkOrder')}</Lien></>}
      </p>
      {zone.usages.length > 0 && (
        <details>
          <summary>{t('waterLimits.measures', { count: zone.usages.length })}</summary>
          <ul lang="fr">
            {zone.usages.map((u, i) => <li key={i}><strong>{u.nom}</strong>{u.description && ` : ${u.description}`}</li>)}
          </ul>
        </details>
      )}
    </li>
  )
}

function Resultats({ restrictions }) {
  const { t } = useTranslation()
  const { commune, zones, obtenuLe } = restrictions
  return (
    <>
      <h4>{t('waterLimits.result', { town: commune.nom, department: departement(commune.code), date: formatDateTime(obtenuLe) })}</h4>
      {zones.length === 0
        ? <p className="small"><Trans i18nKey="waterLimits.noZones" components={{ site: <Lien href={ATTRIBUTION.url} /> }} /></p>
        : <ul className="liste-sources">{zones.map((z, i) => <Zone key={i} zone={z} />)}</ul>}
    </>
  )
}

export default function RestrictionsEau({ telecharger }) {
  const { t } = useTranslation()
  const active = useLiveQuery(lireEauActive, [], null)
  const gardees = useLiveQuery(lireRestrictions, [], null)
  const terrain = useLiveQuery(() => getSetting('terrain'), [], null)
  // la commune déjà consultée, ici ou pour les projections du climat
  const connue = useLiveQuery(async () => (await lireRestrictions())?.commune ?? (await lireProjections())?.commune ?? null, [], null)
  const [nom, setNom] = useState('')
  const [communes, setCommunes] = useState(null)
  const [partagee, setPartagee] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')

  async function executer(action) {
    setErreur('')
    setEnCours(true)
    try {
      await action()
    } catch (e) {
      setErreur(t('waterLimits.unavailable', { reason: e.message }))
    } finally {
      setEnCours(false)
    }
  }

  const chercher = e => {
    e.preventDefault()
    setPartagee(null)
    executer(async () => setCommunes(await chercherCommunes(nom, { telecharger })))
  }

  const consulter = (commune, position) => executer(async () => {
    setPartagee(null)
    try {
      await enregistrerRestrictions(await obtenirRestrictions({ commune, position, telecharger }))
      setCommunes(null)
    } catch (e) {
      if (e.plusieursZones) setPartagee(commune)
      throw e
    }
  })

  const position = terrain && arrondirPosition(terrain) ? terrain : null
  const libre = active && !enCours

  return (
    <section aria-labelledby="restrictions-eau" className="arrosage-pression page-climat">
      <h3 id="restrictions-eau">{t('waterLimits.title')}</h3>
      <label className="toggle-label">
        <input type="checkbox" checked={active === true} onChange={e => activerEau(e.target.checked)} />
        {t('waterLimits.allow')}
      </label>
      <p className="small muted">{t('waterLimits.offByDefault')}</p>
      <div className="info-badge small">
        <p><Trans i18nKey="waterLimits.sent.title" components={{ strong: <strong /> }} /></p>
        <ul>
          <li><Trans i18nKey="waterLimits.sent.name" values={{ host: HOTE_PROJECTIONS }} components={{ code: <code /> }} /></li>
          <li><Trans i18nKey="waterLimits.sent.code" values={{ host: HOTE }} components={{ code: <code /> }} /></li>
          <li>{t('waterLimits.sent.browser')}</li>
        </ul>
      </div>
      <form onSubmit={chercher} className="admin-actions">
        <label className="small">{t('waterLimits.townName')}{' '}<input type="text" value={nom} onChange={e => setNom(e.target.value)} /></label>
        <button type="submit" className="btn-secondary small" disabled={!libre || nom.trim().length < LETTRES_MIN_COMMUNE}>{t('waterLimits.search')}</button>
        {connue && (
          <button type="button" className="btn-primary small" disabled={!libre} onClick={() => consulter(connue)}>
            {t('waterLimits.show', { town: connue.nom })}
          </button>
        )}
      </form>
      {enCours && <p className="small" role="status">{t('waterLimits.loading')}</p>}
      {erreur && <p className="field-error" role="alert">{erreur}</p>}
      {partagee && (position
        ? (
          <p className="small">
            <button type="button" className="btn-secondary small" disabled={!libre} onClick={() => consulter(partagee, position)}>
              {t('waterLimits.sendPosition')}
            </button>
          </p>
        )
        : <p className="small">{t('waterLimits.noPosition')}</p>)}
      {communes?.length === 0 && <p className="small" role="status">{t('waterLimits.noTown')}</p>}
      {communes?.length > 0 && (
        <ul className="admin-actions" aria-label={t('waterLimits.towns')}>
          {communes.map(c => (
            <li key={c.code}>
              <button type="button" className="btn-secondary small" disabled={!libre} onClick={() => consulter(c)}>{c.nom} ({departement(c.code)})</button>
            </li>
          ))}
        </ul>
      )}
      {gardees && <Resultats restrictions={gardees} />}
      <p className="small muted">
        {t('waterLimits.rainwater')}
      </p>
      <p className="small muted">
        <Trans i18nKey="waterLimits.attribution" values={{ licence: ATTRIBUTION.licence }}
          components={{ site: <Lien href={ATTRIBUTION.url} />, licence: <Lien href={ATTRIBUTION.licenceUrl} /> }} />
      </p>
    </section>
  )
}
