// Besoin en eau, autonomie des cuves et remplissage par les toitures (CDC F1.5).
// ET0 et pluie : saisies à la main, ou reprises d'un mois du climat du terrain (F2.5, #28).
import { useState } from 'react'
import { useTranslation, Trans } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from '../../AppContext'
import { db, getSetting, setSetting } from '../../db/database'
import { besoinPlanche, autonomieCuves, remplissageToiture, STADES } from '../../hydraulique'
import { sourceDe, niveauDe } from '../../catalogue/catalogue'
import { BORNES, lireChamps, texteSaisie } from '../../saisie'
import { derniereAnalyse, eauProposee } from '../../climat'
import { formatNumber, formatRange, monthName } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'

const decimales = maximumFractionDigits => ({ maximumFractionDigits })
const MOIS = Array.from({ length: 12 }, (_, i) => i + 1)

/** Champ numérique enregistré à la demande, avec son message d'erreur. */
function ChampEnregistre({ libelle, borne, valeur, onEnregistrer, nomBouton }) {
  const { t } = useTranslation()
  const [texte, setTexte] = useState(texteSaisie(valeur))
  const [erreur, setErreur] = useState('')

  async function enregistrer(e) {
    e.preventDefault()
    const r = lireChamps({ v: { texte, borne, optionnel: true } })
    if (!r.ok) return setErreur(r.message)
    setErreur('')
    await onEnregistrer(r.valeurs.v)
  }

  return (
    <form className="eau-champ" onSubmit={enregistrer} noValidate>
      <label>{libelle}<input inputMode="decimal" value={texte} onChange={e => setTexte(e.target.value)} /></label>
      <button type="submit" className="btn-secondary small" aria-label={nomBouton}>{t('water.ok')}</button>
      {erreur && <p className="field-error" role="alert">{erreur}</p>}
    </form>
  )
}

/** Reprise de l'ET0 et de la pluie d'un mois du climat du terrain : le jardinier choisit et valide. */
function RepriseClimat({ meteo, onReprendre }) {
  const { t } = useTranslation()
  const analyse = useLiveQuery(derniereAnalyse, [], null)
  const [mois, setMois] = useState(() => new Date().getMonth() + 1)
  if (!analyse?.eau) {
    return <p className="muted small">{t('water.climate.missing')}</p>
  }
  const o = meteo.origine
  return (
    <div className="eau-champ">
      <label>{t('water.climate.month')}
        <select value={mois} onChange={e => setMois(Number(e.target.value))}>
          {MOIS.map(m => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
      </label>
      <button type="button" className="btn-secondary small" onClick={() => onReprendre(eauProposee(analyse, mois), analyse)}>
        {t('water.climate.use')}
      </button>
      {o && (
        <p className="muted small">
          {t(o.sansEt0 ? 'water.climate.usedNoEt0' : 'water.climate.used', {
            month: monthName(o.mois), source: t(`water.climate.sources.${o.source}`, { defaultValue: o.source }), years: o.saisons,
          })}
        </p>
      )}
    </div>
  )
}

export default function BesoinEau() {
  const { t } = useTranslation()
  const { planches, cuves, connexions, reloadTerrain } = useApp()
  const saison = new Date().getFullYear()
  const cultures = useLiveQuery(() => db.cultures.where('saison').equals(saison).toArray(), [saison], [])
  const plantes = useLiveQuery(() => db.plantes.toArray(), [], [])
  const meteo = useLiveQuery(() => getSetting('besoinEau'), []) ?? { et0MmJour: null, pluieMm: null }

  // une valeur corrigée à la main n'est plus celle du climat
  const enregistrerMeteo = (champ, valeur) => setSetting('besoinEau', { ...meteo, [champ]: valeur, origine: null })
  function reprendreClimat(propose, analyse) {
    if (!propose) return
    return setSetting('besoinEau', {
      et0MmJour: propose.et0MmJour ?? meteo.et0MmJour,
      pluieMm: propose.pluieMm ?? meteo.pluieMm,
      origine: { mois: propose.mois, source: analyse.source, saisons: analyse.periode?.saisons ?? null, sansEt0: propose.et0MmJour === null },
    })
  }
  const choisirStade = (id, stade) => db.cultures.update(id, { stade: stade || null })
  async function enregistrerToiture(id, surfaceToitureM2) {
    await db.cuves.update(id, { surfaceToitureM2 })
    await reloadTerrain()
  }

  const cultivees = planches
    .map(planche => {
      const siennes = cultures.filter(c => c.plancheId === planche.id)
      return { planche, cultures: siennes, besoin: besoinPlanche({ planche, cultures: siennes, plantes, et0MmJour: meteo.et0MmJour }) }
    })
  const besoins = new Map(cultivees.filter(l => l.cultures.length).map(l => [l.planche.id, l.besoin]))
  const reseaux = autonomieCuves({ cuves, planches, connexions, besoins })
  const avecCultures = cultivees.filter(l => l.cultures.length)
  const fao = sourceDe('fao-56')
  const niveau = niveauDe('fao-56')

  return (
    <>
      <section className="eau-section" aria-labelledby="titre-besoin">
        <h3 id="titre-besoin">{t('water.need.title')}</h3>
        <RepriseClimat meteo={meteo} onReprendre={reprendreClimat} />
        <ChampEnregistre key={`et0-${meteo.et0MmJour}`} libelle={t('water.need.et0')} borne={BORNES.et0MmJour}
          valeur={meteo.et0MmJour} onEnregistrer={v => enregistrerMeteo('et0MmJour', v)} nomBouton={t('water.need.saveEt0')} />
        <p className="muted small">
          {t('water.need.hint')}{' '}
          <span className={`niveau-badge niveau-${fao.niveau}`} title={niveau.sens}>{niveau.libelle}</span>{' '}
          <Trans i18nKey="water.need.conditions" values={{ source: fao.court }}
            components={{ site: <a href={fao.url} target="_blank" rel="noreferrer" /> }} />
        </p>
        {avecCultures.length === 0
          ? <p className="panel-empty">{t('water.need.empty', { season: saison })}</p>
          : (
            <table className="admin-table">
              <thead><tr><th>{t('water.bed')}</th><th>{t('water.need.cropAndStage')}</th><th>{t('water.need.withoutRain')}</th></tr></thead>
              <tbody>
                {avecCultures.map(({ planche, cultures: siennes, besoin }) => (
                  <tr key={planche.id}>
                    <td>{planche.nom}</td>
                    <td>
                      {siennes.map(c => {
                        const nom = plantName(plantes.find(p => p.id === c.planteId) ?? { nom: t('common.removedPlant') })
                        const detail = besoin.details.find(d => d.culture.id === c.id)
                        const manque = besoin.manques.find(m => m.culture.id === c.id)
                        return (
                          <div key={c.id} className="eau-culture">
                            <label>{nom}
                              <select value={c.stade ?? ''} onChange={e => choisirStade(c.id, e.target.value)}
                                aria-label={t('water.need.stageOf', { plant: nom, bed: planche.nom })}>
                                <option value="">{t('water.need.stageMissing')}</option>
                                {Object.entries(STADES).map(([cle, libelle]) => <option key={cle} value={cle}>{libelle}</option>)}
                              </select>
                            </label>
                            <span className="muted small">
                              {detail && t('water.need.detail', { kc: formatRange(detail.kc, decimales(2)), area: formatNumber(detail.surfaceM2, decimales(2)) })}
                              {detail?.touteLaPlanche && ` ${t('water.need.wholeBed')}`}
                              {manque && t(`water.gaps.${manque.raison}`)}
                            </span>
                          </div>
                        )
                      })}
                    </td>
                    <td>
                      {besoin.litresJour ? t('water.need.perDay', { litres: formatRange(besoin.litresJour, decimales(1)) }) : t('water.need.notCalculated')}
                      {besoin.litresJour && besoin.manques.length > 0 && <small className="warn-text"> {t('water.need.partial')}</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </section>

      <section className="eau-section" aria-labelledby="titre-autonomie">
        <h3 id="titre-autonomie">{t('water.autonomy.title')}</h3>
        {reseaux.length === 0
          ? <p className="panel-empty">{t('water.autonomy.empty')}</p>
          : (
            <table className="admin-table">
              <thead><tr>{['tanks', 'beds', 'stock', 'duration'].map(c => <th key={c}>{t(`water.autonomy.${c}`)}</th>)}</tr></thead>
              <tbody>
                {reseaux.map(r => (
                  <tr key={r.cuves.map(c => c.id).join('-')}>
                    <td>{r.cuves.map(c => c.nom).join(', ')}</td>
                    <td>{r.planches.map(p => p.nom).join(', ')}</td>
                    <td>{t('water.litres', { litres: formatNumber(r.stockL, decimales(0)) })}</td>
                    <td>
                      {r.jours ? t('water.autonomy.days', { days: formatRange(r.jours, decimales(0)) }) : t('water.autonomy.unknown')}
                      {r.jours && r.incomplet && <p className="warn-text small">{t('water.autonomy.incomplete')}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        <p className="muted small">{t('water.autonomy.note')}</p>
      </section>

      <section className="eau-section" aria-labelledby="titre-toitures">
        <h3 id="titre-toitures">{t('water.roofs.title')}</h3>
        <ChampEnregistre key={`pluie-${meteo.pluieMm}`} libelle={t('water.roofs.rain')} borne={BORNES.pluieMm} valeur={meteo.pluieMm}
          onEnregistrer={v => enregistrerMeteo('pluieMm', v)} nomBouton={t('water.roofs.saveRain')} />
        {cuves.length === 0 && <p className="panel-empty">{t('water.noTanks')}</p>}
        {cuves.map(c => {
          const litres = remplissageToiture(c.surfaceToitureM2, meteo.pluieMm)
          return (
            <div key={c.id} className="eau-toiture">
              <ChampEnregistre key={`toit-${c.surfaceToitureM2}`} libelle={t('water.roofs.roof', { tank: c.nom })} borne={BORNES.surfaceToitureM2}
                valeur={c.surfaceToitureM2} onEnregistrer={v => enregistrerToiture(c.id, v)}
                nomBouton={t('water.roofs.saveRoof', { tank: c.nom })} />
              {litres !== null && (
                <p>
                  <Trans i18nKey={litres > c.capaciteL ? 'water.roofs.overflow' : 'water.roofs.volume'} components={{ strong: <strong /> }}
                    values={{ litres: formatNumber(litres, decimales(0)), rain: formatNumber(meteo.pluieMm, decimales(1)), capacity: formatNumber(c.capaciteL ?? 0, decimales(0)) }} />
                </p>
              )}
            </div>
          )
        })}
        <p className="warn-text small">
          {t('water.roofs.gap')}
        </p>
      </section>
    </>
  )
}
