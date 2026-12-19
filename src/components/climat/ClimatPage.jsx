import { useState } from 'react'
import { useTranslation, Trans } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { getSetting } from '../../db/database'
import {
  arrondirPosition, periodeParDefaut, requeteOpenMeteo, requeteMeteoFrance, analyserClimat,
  enregistrerAnalyse, derniereAnalyse, gelPropose, lireClimatActive, activerClimat,
  lireChoixClimat, enregistrerChoixClimat, ATTRIBUTIONS, ANNEES_GEL_MIN, DEPARTEMENTS_METEO_FRANCE,
  ANNEES_POSSIBLES, ANNEES_PAR_DEFAUT, solPourTemperature,
} from '../../climat'
import Projections from './Projections'
import { db } from '../../db/database'
import { formaterJourMois, lireGelEnregistre, enregistrerGel, dateGelRetenue, RISQUES } from '../../gel'
import { compareText, formatLongDate, formatNumber, formatTyped, monthName } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'
import Credit from '../Credit'

// ─── Climat du terrain : gelées d'après 30 ans d'historique (F2.5) ────────────
// 1 : Open-Meteo (#26) ; 2 : station Météo-France la plus proche (#27) ;
// 3 : eau, sol, chaleur, tendance, période de 10 ou 20 ans (#28).

const majuscule = t => t.charAt(0).toUpperCase() + t.slice(1)
const nombre = v => (v === null || v === undefined ? '—' : formatTyped(v))
// écart signé : « +51,6 », « −22,8 » (vrai signe moins)
const signe = v => (v > 0 ? `+${formatTyped(v)}` : v < 0 ? `−${formatTyped(-v)}` : nombre(v))
const deuxDecimales = { minimumFractionDigits: 2, maximumFractionDigits: 2 }
const texteRiche = { strong: <strong />, code: <code /> }
const periodeEnTexte = (t, p) => t('climate.seasons', { start: formatLongDate(p.debut), end: formatLongDate(p.fin), seasons: p.saisons })

/** Avertissement de fiabilité pour 10 ou 20 ans (CDC §11). */
function AvertissementPeriode({ annees }) {
  const { t } = useTranslation()
  if (annees >= ANNEES_PAR_DEFAUT) return null
  return <p className="warn-text small">{t('climate.shortPeriod', { years: annees, min: ANNEES_GEL_MIN })}</p>
}

/** Écran d'information : ce qui part, vers qui, avant tout envoi. */
function Envoi({ position, periode, choix }) {
  const { t } = useTranslation()
  const arrondie = arrondirPosition(position)
  if (!arrondie) return <p className="info-badge small">{t('climate.sent.noPosition')}</p>
  if (choix.source === 'meteo-france') {
    if (!choix.departement) return <p className="info-badge small">{t('climate.sent.noDepartment')}</p>
    const { hote } = requeteMeteoFrance(choix.departement)
    return (
      <div className="info-badge small">
        <p><Trans i18nKey="climate.sent.titleFiles" components={texteRiche} /></p>
        <ul>
          <li><Trans i18nKey="network.recipient" values={{ service: t('climate.sent.meteoFrance'), host: hote }} components={texteRiche} /></li>
          <li>{t('climate.sent.department', { department: choix.departement })}</li>
          <li>{t('climate.sent.files')}</li>
          <li>{t('network.browser')}</li>
        </ul>
        <p>{t('network.nothingElse')}</p>
      </div>
    )
  }
  const { hote } = requeteOpenMeteo(arrondie, periode)
  return (
    <div className="info-badge small">
      <p><Trans i18nKey="climate.sent.title" components={texteRiche} /></p>
      <ul>
        <li><Trans i18nKey="network.recipient" values={{ service: 'Open-Meteo', host: hote }} components={texteRiche} /></li>
        <li>{t('climate.sent.position', { lat: nombre(arrondie.lat), lon: nombre(arrondie.lon) })}</li>
        <li>{t('climate.sent.period', { period: periodeEnTexte(t, periode) })}</li>
        <li>{t('network.browser')}</li>
      </ul>
      <p>{t('network.nothingElse')}</p>
    </div>
  )
}

function Attribution({ source }) {
  const { t } = useTranslation()
  const cle = ATTRIBUTIONS[source] ? source : 'open-meteo'
  return (
    <p className="small muted">
      <Credit name={t(`climate.credit.${cle}`)} {...ATTRIBUTIONS[cle]} /> {t(`climate.changes.${cle}`)}
    </p>
  )
}

const valeur = d => (d ? formaterJourMois(d) : '—')

function ecartAltitude(t, m) {
  if (m === null || m === undefined) return t('climate.altitude.unknown')
  if (m === 0) return t('climate.altitude.same')
  return t(m > 0 ? 'climate.altitude.higher' : 'climate.altitude.lower', { metres: Math.abs(m) })
}

/** Station Météo-France retenue : distance et écart d'altitude avec le terrain. */
function Station({ analyse }) {
  const { t } = useTranslation()
  const { station, stationsEcartees = [] } = analyse
  const { altitude } = station
  return (
    <div className="info-badge small">
      <p>
        <Trans i18nKey="climate.station" components={texteRiche} values={{
          name: station.nom, number: station.num, distance: nombre(station.distanceKm),
          altitude: altitude === null || altitude === undefined ? t('climate.notPublished') : t('climate.metres', { metres: altitude }),
          gap: ecartAltitude(t, station.ecartAltitudeM),
        }} />
      </p>
      {stationsEcartees.length > 0 && <p>{t('climate.stationsLeftOut', { names: stationsEcartees.join(', ') })}</p>}
      <p><Trans i18nKey="climate.stationCaution" components={texteRiche} /></p>
    </div>
  )
}

function Resultats({ analyse }) {
  const { t } = useTranslation()
  const { gel, cellule, station, periode, calculeLe, source } = analyse
  const peu = gel.derniere.anneesAvecGel < ANNEES_GEL_MIN || gel.premiere.anneesAvecGel < ANNEES_GEL_MIN
  const { medianeJours, annees } = gel.saisonSansGel
  return (
    <section aria-labelledby="climat-resultats">
      <h3 id="climat-resultats">{t('climate.results')}</h3>
      {station ? <Station analyse={analyse} /> : (
        <p className="info-badge small"><Trans i18nKey="climate.gridCaution" components={texteRiche} /></p>
      )}
      <h4>{t('climate.frost.title')}</h4>
      <table className="table-creation table-climat">
        <caption>{t('climate.frost.caption')}</caption>
        <thead>
          <tr>
            {['frost', 'median', 'quintile', 'extreme', 'years'].map(c => <th key={c} scope="col">{t(`climate.frost.columns.${c}`)}</th>)}
          </tr>
        </thead>
        <tbody>
          {[['climate.frost.last', gel.derniere, 'climate.frost.stillAfter'], ['climate.frost.first', gel.premiere, 'climate.frost.alreadyBefore']].map(([nom, g, quintile]) => (
            <tr key={nom}>
              <th scope="row">{t(nom)}</th>
              <td>{valeur(g.mediane)}</td>
              <td>{g.quintile ? t(quintile, { date: valeur(g.quintile) }) : '—'}</td>
              <td>{valeur(g.extreme)}</td>
              <td>{t('climate.frost.outOf', { years: g.anneesAvecGel, total: gel.saisons })}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {peu && <p className="small">{t('climate.frost.tooFew')}</p>}
      <ul className="small">
        <li>
          {t('climate.frost.season', { length: medianeJours === null
            ? t('climate.notCalculable')
            : t('climate.frost.seasonLength', { days: medianeJours, years: annees }) })}
        </li>
        <li>
          {t('climate.frost.perYear', { days: gel.joursDeGelParAn === null
            ? t('climate.notCalculable')
            : t('climate.frost.average', { days: nombre(gel.joursDeGelParAn) }) })}
        </li>
      </ul>
      {analyse.eau ? <Eau analyse={analyse} /> : <p className="small">{t('climate.old')}</p>}
      {analyse.eau && <Sol analyse={analyse} />}
      {analyse.chaleur && <Chaleur chaleur={analyse.chaleur} />}
      {analyse.comparaison && <Tendance comparaison={analyse.comparaison} />}
      <AvertissementPeriode annees={periode.saisons} />
      <p className="small muted">
        {t(gel.saisonsIncompletes > 0 ? 'climate.summary.periodIncomplete' : 'climate.summary.period', { period: periodeEnTexte(t, periode), incomplete: gel.saisonsIncompletes })}
        {cellule && ` ${t('climate.summary.grid', { lat: formatNumber(cellule.lat, deuxDecimales), lon: formatNumber(cellule.lon, deuxDecimales), altitude: nombre(cellule.altitude) })}`}
        {' '}{t('climate.summary.date', { date: formatLongDate(calculeLe) })}
      </p>
      <Attribution source={source} />
    </section>
  )
}

function Eau({ analyse }) {
  const { t } = useTranslation()
  const { parMois } = analyse.eau
  const sansEt0 = parMois.every(l => l.et0Mm === null)
  return (
    <>
      <h4>{t('climate.water.title')}</h4>
      <table className="table-creation table-climat">
        <caption>{t('climate.water.caption')}</caption>
        <thead>
          <tr>{['month', 'rain', 'et0', 'difference'].map(c => <th key={c} scope="col">{t(`climate.water.${c}`)}</th>)}</tr>
        </thead>
        <tbody>
          {parMois.map(l => (
            <tr key={l.mois}>
              <th scope="row">{majuscule(monthName(l.mois))}</th>
              <td>{nombre(l.pluieMm)}</td>
              <td>{nombre(l.et0Mm)}</td>
              <td>{signe(l.ecartMm)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted">{t(sansEt0 ? 'climate.water.noEt0' : 'climate.water.reading')} {t('climate.water.use')}</p>
    </>
  )
}

/** Date moyenne où le sol atteint `temperature` °C, avec les années comptées à part. */
function dateSol(t, analyse, temperature) {
  const r = solPourTemperature(analyse, temperature)
  if (!r) return '—'
  const total = r.annees + r.desJanvier + r.jamais
  const notes = []
  if (r.desJanvier) notes.push(t('climate.soil.already', { count: r.desJanvier }))
  if (r.jamais) notes.push(t('climate.soil.never', { count: r.jamais }))
  const date = r.moyenne ? t('climate.soil.years', { date: formaterJourMois(r.moyenne), years: r.annees, total }) : t('climate.notCalculable')
  return notes.length ? date + t('common.separator') + notes.join(', ') : date
}

function Sol({ analyse }) {
  const { t } = useTranslation()
  const plantes = useLiveQuery(() => db.plantes.toArray(), [], [])
  if (!analyse.sol) return <p className="small">{t('climate.soil.notAvailable')}</p>
  const avecGermination = plantes
    .filter(p => !p.retiree && typeof p.germination?.min === 'number')
    .sort((a, b) => compareText(a.nom, b.nom))
  const atteint = temperature => t('climate.soil.reached', { temperature: nombre(temperature), date: dateSol(t, analyse, temperature) })
  return (
    <>
      <h4>{t('climate.soil.title')}</h4>
      {avecGermination.length === 0 ? <p className="small">{t('climate.soil.empty')}</p> : (
        <table className="table-creation table-climat">
          <caption>{t('climate.soil.caption')}</caption>
          <thead>
            <tr>{['plant', 'from', 'best'].map(c => <th key={c} scope="col">{t(`climate.soil.${c}`)}</th>)}</tr>
          </thead>
          <tbody>
            {avecGermination.map(p => {
              const opt = p.germination.plageOptimale?.min
              return (
                <tr key={p.id}>
                  <th scope="row">{plantName(p)}</th>
                  <td>{atteint(p.germination.min)}</td>
                  <td>{typeof opt === 'number' ? atteint(opt) : t('frost.notSet')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      <p className="small muted">{t('climate.soil.note')}</p>
    </>
  )
}

function Chaleur({ chaleur }) {
  const { t } = useTranslation()
  if (chaleur.jours30ParAn === null) return <p className="small">{t('climate.hot.unknown')}</p>
  return (
    <>
      <h4>{t('climate.hot.title')}</h4>
      <p className="small">
        {t('climate.hot.average', { days30: nombre(chaleur.jours30ParAn), days35: nombre(chaleur.jours35ParAn), years: chaleur.saisons })}
      </p>
    </>
  )
}

function decalage(t, jours) {
  if (jours === null || jours === undefined) return '—'
  if (jours === 0) return t('climate.trend.same')
  return t(jours < 0 ? 'climate.trend.earlier' : 'climate.trend.later', { count: Math.abs(jours) })
}

function Tendance({ comparaison }) {
  const { t } = useTranslation()
  const { premieres: p, dernieres: d, decalage: e } = comparaison
  const saisons = r => t('climate.trend.seasons', { range: t('common.range', { min: `${r.de}-${r.de + 1}`, max: `${r.a}-${r.a + 1}` }) })
  return (
    <>
      <h4>{t('climate.trend.title')}</h4>
      <table className="table-creation table-climat">
        <caption>{t('climate.trend.caption', { years: p.a - p.de + 1 })}</caption>
        <thead>
          <tr>
            <th scope="col">{t('climate.trend.indicator')}</th>
            <th scope="col">{saisons(p)}</th>
            <th scope="col">{saisons(d)}</th>
            <th scope="col">{t('climate.trend.gap')}</th>
          </tr>
        </thead>
        <tbody>
          {[['last', 'derniereGelee', e.derniereGeleeJours], ['first', 'premiereGelee', e.premiereGeleeJours]].map(([c, champ, jours]) => (
            <tr key={c}>
              <th scope="row">{t(`climate.trend.${c}`)}</th>
              <td>{valeur(p[champ])}</td><td>{valeur(d[champ])}</td><td>{decalage(t, jours)}</td>
            </tr>
          ))}
          {[['frostDays', 'joursDeGel'], ['days30', 'jours30'], ['days35', 'jours35']].map(([c, champ]) => (
            <tr key={c}>
              <th scope="row">{t(`climate.trend.${c}`)}</th>
              <td>{nombre(p[champ])}</td><td>{nombre(d[champ])}</td><td />
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted">{t('climate.trend.note', { first: p.anneesAvecGel, last: d.anneesAvecGel })}</p>
    </>
  )
}

function Reprise({ analyse, onCorriger }) {
  const { t } = useTranslation()
  const gel = useLiveQuery(lireGelEnregistre, [], false)
  const [fait, setFait] = useState(false)
  if (gel === false) return null
  const propose = gelPropose(analyse, gel)
  async function reprendre() {
    await enregistrerGel(propose)
    setFait(true)
  }
  const dates = g => ({ median: formaterJourMois(g?.derniere?.mediane), quintile: formaterJourMois(g?.derniere?.quintile), first: formaterJourMois(g?.premiere) })
  return (
    <section aria-labelledby="climat-reprise">
      <h3 id="climat-reprise">{t('climate.use.title')}</h3>
      {propose ? (
        <>
          <p className="small">{t('climate.use.proposal', { ...dates(propose), risk: RISQUES[propose.risque] })}</p>
          <p className="small muted">{t('climate.use.current', dates(gel))}</p>
          <div className="admin-actions">
            <button type="button" className="btn-primary small" onClick={reprendre}>{t('climate.use.accept')}</button>
            {onCorriger && <button type="button" className="btn-secondary small" onClick={onCorriger}>{t('climate.use.correct')}</button>}
          </div>
          {fait && <p className="small" role="status">{t('climate.use.done', { date: formaterJourMois(dateGelRetenue(propose)), risk: RISQUES[propose.risque] })}</p>}
        </>
      ) : <p className="small">{t('climate.use.none')}</p>}
    </section>
  )
}

export default function ClimatPage({ onCorrigerGel, telecharger = url => fetch(url), periode: periodeImposee }) {
  const { t } = useTranslation()
  const terrain = useLiveQuery(() => getSetting('terrain'), [], false)
  const active = useLiveQuery(lireClimatActive, [], null)
  const analyse = useLiveQuery(derniereAnalyse, [], false)
  const choix = useLiveQuery(lireChoixClimat, [], null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const [maintenant] = useState(() => new Date())

  if (terrain === false || active === null || analyse === false || choix === null) return <p className="muted">{t('common.loading')}</p>
  const annees = ANNEES_POSSIBLES.includes(Number(choix.annees)) ? Number(choix.annees) : ANNEES_PAR_DEFAUT
  const periode = periodeImposee ?? periodeParDefaut(maintenant, annees)
  const position = { lat: terrain?.lat, lon: terrain?.lon }
  const possible = active && arrondirPosition(position) && !enCours && (choix.source !== 'meteo-france' || choix.departement)
  const choisir = modif => enregistrerChoixClimat({ ...choix, ...modif })

  async function lancer() {
    setErreur('')
    setEnCours(true)
    try {
      await enregistrerAnalyse(await analyserClimat({
        source: choix.source, departement: choix.departement, altitude: terrain?.altitude ?? null, position, periode, telecharger,
      }))
    } catch (e) {
      setErreur(t('climate.failed', { reason: e.message }))
    } finally {
      setEnCours(false)
    }
  }

  return (
    <div className="calendrier-page page-climat">
      <h2>{t('climate.title')}</h2>
      <p className="muted small">{t('climate.intro')}</p>

      <section aria-labelledby="climat-analyse">
        <h3 id="climat-analyse">{t('climate.online')}</h3>
        <label className="toggle-label">
          <input type="checkbox" checked={active} onChange={e => activerClimat(e.target.checked)} />
          {t('climate.allow')}
        </label>
        <p className="small muted">{t('climate.offByDefault')}</p>
        <fieldset className="champ-gel">
          <legend>{t('climate.source')}</legend>
          <label className="toggle-label">
            <input type="radio" name="source-climat" checked={choix.source !== 'meteo-france'} onChange={() => choisir({ source: 'open-meteo' })} />
            {t('climate.openMeteo')}
          </label>
          <label className="toggle-label">
            <input type="radio" name="source-climat" checked={choix.source === 'meteo-france'} onChange={() => choisir({ source: 'meteo-france' })} />
            {t('climate.meteoFrance')}
          </label>
          {choix.source === 'meteo-france' && (
            <label className="small">
              {t('climate.department')}{' '}
              <select value={choix.departement} onChange={e => choisir({ departement: e.target.value })}>
                <option value="">{t('climate.choose')}</option>
                {DEPARTEMENTS_METEO_FRANCE.map(d => <option key={d.code} value={d.code}>{d.code} · {d.nom}</option>)}
              </select>
            </label>
          )}
        </fieldset>
        <label className="small">
          {t('climate.period')}{' '}
          <select value={annees} onChange={e => choisir({ annees: Number(e.target.value) })}>
            {ANNEES_POSSIBLES.map(a => (
              <option key={a} value={a}>{t(`climate.years.${a}`)}</option>
            ))}
          </select>
        </label>
        <AvertissementPeriode annees={annees} />
        <Envoi position={position} periode={periode} choix={choix} />
        <div className="admin-actions">
          <button type="button" className="btn-primary small" onClick={lancer} disabled={!possible}>
            {t(enCours ? 'climate.running' : analyse ? 'climate.runAgain' : 'climate.run')}
          </button>
        </div>
        {enCours && <p className="small" role="status">{t('climate.downloading', { years: periode.saisons })}</p>}
        {erreur && <p className="field-error" role="alert">{erreur}</p>}
      </section>

      {analyse
        ? <><Resultats analyse={analyse} /><Reprise analyse={analyse} onCorriger={onCorrigerGel} /></>
        : <p className="panel-empty">{t('climate.none')}</p>}

      <Projections active={active} telecharger={telecharger} />
    </div>
  )
}
