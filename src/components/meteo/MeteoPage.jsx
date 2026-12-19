import { useEffect, useRef, useState } from 'react'
import { useTranslation, Trans } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getSetting } from '../../db/database'
import { arrondirPosition } from '../../climat'
import { conseilsChaleur } from '../../chaleur'
import { formaterJourMois } from '../../gel'
import {
  obtenirPrevisions, enregistrerPrevisions, lirePrevisions, lireMeteoActive, activerMeteo,
  alertesMeteo, SEUILS, HOTE, JOURS, ATTRIBUTION,
} from '../../meteo'
import { formatDateTime, formatTyped } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'
import Credit from '../Credit'

// ─── Météo à venir : alertes de gel, de chaleur et de fortes pluies (F2.3, #30) ───

const nombre = n => (Number.isFinite(n) ? formatTyped(n) : '—')
const jourMois = date => formaterJourMois(date.slice(5))
const aujourdhui = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')

/** Plantes cultivées cette saison dont le seuil de chaleur sourcé est atteint. */
function PlantesTouchees({ tmaxC, saison }) {
  const { t } = useTranslation()
  const cultivees = useLiveQuery(async () => {
    const ids = new Set((await db.cultures.toArray()).filter(c => c.saison === saison).map(c => c.planteId))
    const plantes = (await db.plantes.toArray()).filter(p => ids.has(p.id) && p.cle && p.origine !== 'jardinier')
    return Object.fromEntries(plantes.map(p => [p.cle, p]))
  }, [saison], {})
  const touchees = conseilsChaleur({ tmaxC, plantes: Object.keys(cultivees) }).plantes.filter(p => p.depasse)
  if (!touchees.length) return null
  return (
    <ul className="small">
      {touchees.map(p => <li key={p.cle}>{t('weather.threshold', { plant: plantName(cultivees[p.cle]), temperature: nombre(p.seuilC) })}</li>)}
    </ul>
  )
}

function Previsions({ previsions, maintenant, onConseils }) {
  const { t } = useTranslation()
  const jours = previsions.jours.filter(j => j.date >= aujourdhui(maintenant))
  const alertes = alertesMeteo(jours)
  const chaleurs = alertes.filter(a => a.type === 'chaleur')
  return (
    <section aria-labelledby="meteo-alertes">
      <h3 id="meteo-alertes">{t('weather.alertsTitle')}</h3>
      <p className="small muted">{t('weather.obtained', { date: formatDateTime(previsions.obtenuLe) })}</p>
      {jours.length === 0 ? <p className="panel-empty">{t('weather.outdated')}</p> : (
        <>
          {alertes.length === 0
            ? <p className="small">{t('weather.noAlert')}</p>
            : (
              <ul>
                {alertes.map(a => (
                  <li key={a.type + a.date} className="warn-text">
                    {t(`weather.alerts.${a.type}`, { day: jourMois(a.date), value: nombre(a.valeur) })}
                  </li>
                ))}
              </ul>
            )}
          {chaleurs.length > 0 && (
            <>
              <PlantesTouchees tmaxC={Math.max(...chaleurs.map(a => a.valeur))} saison={maintenant.getFullYear()} />
              {onConseils && <button type="button" className="btn-secondary small" onClick={onConseils}>{t('weather.advice')}</button>}
            </>
          )}
          <table className="table-creation table-climat">
            <caption>{t('weather.days')}</caption>
            <thead><tr>{['day', 'min', 'max', 'rain'].map(c => <th key={c} scope="col">{t(`weather.${c}`)}</th>)}</tr></thead>
            <tbody>
              {jours.map(j => (
                <tr key={j.date}>
                  <th scope="row">{jourMois(j.date)}</th>
                  <td>{nombre(j.tmin)}</td><td>{nombre(j.tmax)}</td><td>{nombre(j.pluie)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p className="small muted"><Credit name={t('weather.credit')} {...ATTRIBUTION} /></p>
    </section>
  )
}

export default function MeteoPage({ telecharger, onConseils, maintenant: impose }) {
  const { t } = useTranslation()
  const terrain = useLiveQuery(() => getSetting('terrain'), [], false)
  const active = useLiveQuery(lireMeteoActive, [], null)
  const previsions = useLiveQuery(lirePrevisions, [], false)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const [maintenant] = useState(() => impose ?? new Date())
  const demande = useRef(false)

  const arrondie = terrain ? arrondirPosition(terrain) : null
  const pret = Boolean(active && arrondie)

  async function actualiser() {
    setErreur('')
    setEnCours(true)
    try {
      await enregistrerPrevisions(await obtenirPrevisions({ position: terrain, telecharger, maintenant: impose ?? new Date() }))
    } catch (e) {
      setErreur(t('weather.unavailable', { reason: e.message }))
    } finally {
      setEnCours(false)
    }
  }

  // une demande à l'ouverture de la page, ou dès l'activation
  useEffect(() => {
    if (!pret) { demande.current = false; return }
    if (demande.current) return
    demande.current = true
    actualiser()
    // actualiser lit le terrain du moment : seul le passage à « prêt » déclenche la demande
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret])

  if (terrain === false || active === null || previsions === false) return <p className="muted">{t('common.loading')}</p>

  return (
    <div className="calendrier-page page-climat">
      <h2>{t('weather.title')}</h2>
      <p className="muted small">{t('weather.intro', { days: JOURS })}</p>

      <section aria-labelledby="meteo-activation">
        <h3 id="meteo-activation">{t('weather.online')}</h3>
        <label className="toggle-label">
          <input type="checkbox" checked={active} onChange={e => activerMeteo(e.target.checked)} />
          {t('weather.allow')}
        </label>
        <p className="small muted">{t('weather.offByDefault')}</p>
        {arrondie ? (
          <div className="info-badge small">
            <p><Trans i18nKey="weather.sentTitle" components={{ strong: <strong /> }} /></p>
            <ul>
              <li><Trans i18nKey="network.recipient" values={{ service: 'Open-Meteo', host: HOTE }} components={{ code: <code /> }} /></li>
              <li>{t('weather.sentPosition', { lat: nombre(arrondie.lat), lon: nombre(arrondie.lon) })}</li>
              <li>{t('network.browser')}</li>
            </ul>
            <p>{t('network.nothingElse')}</p>
          </div>
        ) : (
          <p className="info-badge small">{t('weather.noPosition')}</p>
        )}
        <div className="admin-actions">
          <button type="button" className="btn-primary small" onClick={actualiser} disabled={!pret || enCours}>
            {t(enCours ? 'weather.refreshing' : 'weather.refresh')}
          </button>
        </div>
        {erreur && <p className="field-error" role="alert">{erreur}</p>}
      </section>

      {previsions && <Previsions previsions={previsions} maintenant={maintenant} onConseils={onConseils} />}

      <p className="small muted">
        {t('weather.thresholds', {
          frost: nombre(SEUILS.gel.valeur), heat: nombre(SEUILS.chaleur.valeur), rain: nombre(SEUILS.pluie.valeur),
        })}
      </p>
    </div>
  )
}
