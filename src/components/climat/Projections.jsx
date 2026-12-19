import { useState } from 'react'
import { useTranslation, Trans } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  chercherCommunes, obtenirProjections, enregistrerProjections, lireProjections,
  ATTRIBUTION_PROJECTIONS as A, HOTE_PROJECTIONS, LETTRES_MIN_COMMUNE,
} from '../../climat'
import { formatDate, formatTyped } from '../../i18n/format'
import Credit from '../Credit'

// ─── Projections de jours très chauds, à part de l'historique (F2.5, #29) ─────

// Département tiré du code INSEE : 3 chiffres outre-mer, 2 caractères sinon.
const departement = code => code.slice(0, /^9[78]/.test(code) ? 3 : 2)

// Seuils du « jour très chaud » selon le territoire (fiche du jeu, lue le 2026-12-11).
function cleSeuil(code) {
  const d = departement(code)
  if (['971', '972', '977', '978'].includes(d)) return 'over33'
  return d === '987' || d === '988' ? 'from32' : 'from35'
}

const jours = v => (v === null ? '—' : formatTyped(v))

function Resultats({ projections }) {
  const { t } = useTranslation()
  const { commune, reference, horizons, obtenuLe } = projections
  const hexagone = !/^9[78]/.test(commune.code)
  return (
    <>
      <table className="table-creation table-climat">
        <caption>{t(`projections.${cleSeuil(commune.code)}`, { town: commune.nom, department: departement(commune.code) })}</caption>
        <thead>
          <tr>
            {['period', 'low', 'median', 'high'].map(c => <th key={c} scope="col">{t(`projections.${c}`)}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t(hexagone ? 'projections.reference' : 'projections.referenceRecent')}</th>
            <td>—</td><td>{jours(reference)}</td><td>—</td>
          </tr>
          {horizons.map(h => (
            <tr key={h.annee}>
              <th scope="row">{t('projections.horizon', { year: h.annee })}</th>
              <td>{jours(h.basse)}</td><td>{jours(h.mediane)}</td><td>{jours(h.haute)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted">{t('projections.note', { date: formatDate(obtenuLe) })}</p>
      <p className="small muted"><Credit name={t('projections.credit')} {...A} /></p>
    </>
  )
}

export default function Projections({ active, telecharger }) {
  const { t } = useTranslation()
  const gardees = useLiveQuery(lireProjections, [], null)
  const [nom, setNom] = useState('')
  const [communes, setCommunes] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')

  async function executer(action) {
    setErreur('')
    setEnCours(true)
    try {
      await action()
    } catch (e) {
      setErreur(t('projections.unavailable', { reason: e.message }))
    } finally {
      setEnCours(false)
    }
  }

  const chercher = e => {
    e.preventDefault()
    executer(async () => setCommunes(await chercherCommunes(nom, { telecharger })))
  }
  const choisir = commune => executer(async () => {
    await enregistrerProjections(await obtenirProjections(commune, { telecharger }))
    setCommunes(null)
  })

  const possible = active && !enCours && nom.trim().length >= LETTRES_MIN_COMMUNE

  return (
    <section aria-labelledby="climat-projections">
      <h3 id="climat-projections">{t('projections.title')}</h3>
      <div className="info-badge small">
        <p><Trans i18nKey="projections.sentTitle" components={{ strong: <strong /> }} /></p>
        <ul>
          <li><Trans i18nKey="network.recipient" values={{ service: 'data.gouv.fr', host: HOTE_PROJECTIONS }} components={{ code: <code /> }} /></li>
          <li>{t('projections.sentName')}</li>
          <li>{t('network.browser')}</li>
        </ul>
      </div>
      <form onSubmit={chercher} className="admin-actions">
        <label className="small">
          {t('network.town.name')}{' '}
          <input type="text" value={nom} onChange={e => setNom(e.target.value)} />
        </label>
        <button type="submit" className="btn-secondary small" disabled={!possible}>{t('network.town.search')}</button>
      </form>
      {enCours && <p className="small" role="status">{t('projections.loading')}</p>}
      {erreur && <p className="field-error" role="alert">{erreur}</p>}
      {communes?.length === 0 && <p className="small" role="status">{t('network.town.none')}</p>}
      {communes?.length > 0 && (
        <ul className="admin-actions" aria-label={t('network.town.list')}>
          {communes.map(c => (
            <li key={c.code}>
              <button type="button" className="btn-secondary small" onClick={() => choisir(c)} disabled={!active || enCours}>
                {c.nom} ({departement(c.code)})
              </button>
            </li>
          ))}
        </ul>
      )}
      {communes?.length === 20 && <p className="small muted">{t('projections.limit')}</p>}
      {gardees && <Resultats projections={gardees} />}
    </section>
  )
}
