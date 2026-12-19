import { useState } from 'react'
import { useTranslation, Trans } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Circle } from 'lucide-react'
import { useApp } from '../../AppContext'
import { db } from '../../db/database'
import { etapesCreation, plantsDePlanche, listeCourses } from '../../creation'
import { TYPES_SECTEUR } from '../../zones'
import { formaterPlage } from '../../catalogue/materiel'
import { Cite } from '../sol/ConseilSol'
import { formatNumber, formatRange } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'

// ─── Assistant de création d'un potager (CDC F1.12, #24) ─────────────────────
// Un parcours dans l'ordre de la conception permacole. Chaque étape lit son état dans les
// données du jardin et renvoie vers l'outil qui la fait : rien n'est refait.

const bar = v => formatNumber(Math.round(v * 1000) / 1000)
const libelleSecteur = cle => TYPES_SECTEUR.find(t => t.cle === cle)?.libelle.toLowerCase() ?? cle

function Etat({ fait }) {
  const { t } = useTranslation()
  if (fait === null) return null
  return fait
    ? <span className="etape-etat fait"><Check size={14} aria-hidden="true" /> {t('creation.done')}</span>
    : <span className="etape-etat"><Circle size={14} aria-hidden="true" /> {t('creation.toDo')}</span>
}

function Planches({ noms, planches, ouvrir }) {
  return (
    <ul className="etape-planches">
      {noms.map(nom => {
        const p = planches.find(x => x.nom === nom)
        return <li key={nom}><button type="button" className="btn-lien" onClick={() => ouvrir(p)}>{nom}</button></li>
      })}
    </ul>
  )
}

function Plants({ planches, cultures, plantes, saison, ouvrir }) {
  const { t } = useTranslation()
  const lignes = planches.flatMap(planche => plantsDePlanche({ planche, cultures, plantes, saison }).map(l => ({ planche, ...l })))
  if (!lignes.length) return <p className="small muted">{t('creation.noCrops', { season: saison })}</p>
  return (
    <table className="table-creation">
      <caption>{t('creation.plantsCaption', { season: saison })}</caption>
      <thead><tr>{['bed', 'plant', 'plants', 'calculation'].map(c => <th key={c} scope="col">{t(`creation.${c}`)}</th>)}</tr></thead>
      <tbody>
        {lignes.map(({ planche, culture, plante, plants, manque }) => (
          <tr key={culture.id}>
            <th scope="row"><button type="button" className="btn-lien" onClick={() => ouvrir(planche)}>{planche.nom}</button></th>
            <td>{plante ? plantName(plante) : t('common.removedPlant')}</td>
            <td>{plants ? <strong>{formatRange(plants)}</strong> : t('common.notProvided')}</td>
            <td className="small">
              {plants
                ? <>{plants.base === 'planche'
                  ? t('creation.gridBed', { spacing: formatRange(plante.espacementCm) })
                  : t('creation.gridArea', { area: formatNumber(culture.surfaceM2), spacing: formatRange(plante.espacementCm) })} · <Cite id={plants.source} /></>
                : t(`creation.plantGaps.${manque}`)}
              {culture.quantite ? <> · {t('creation.entered', { count: culture.quantite })}</> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Materiaux({ courses }) {
  const { t } = useTranslation()
  const { materiaux, sansQuantite } = courses
  return (
    <>
      <h4>{t('creation.materials')}</h4>
      {materiaux.length === 0 && <p className="small muted">{t('creation.noMaterials')}</p>}
      <ul className="liste-courses">
        {materiaux.map(m => {
          if (m.cle === 'carton') return (
            <li key="carton"><Trans i18nKey="creation.cardboard" values={{ area: formatNumber(m.m2), beds: m.planches.join(', ') }} components={{ strong: <strong /> }} /> <Cite id={m.source} /></li>
          )
          if (m.cle === 'bois') return (
            <li key="bois"><Trans i18nKey="creation.timber" values={{ area: formatNumber(m.m2), beds: m.planches.join(', ') }} components={{ strong: <strong /> }} /></li>
          )
          return (
            <li key={m.cle}>
              <Trans i18nKey="beds.quantity" values={{ label: m.libelle, volume: t('beds.litres', { litres: formatRange({ min: m.minL, max: m.maxL }) }) }} components={{ strong: <strong /> }} />
              {m.parts && <> ({m.parts.map(p => t('beds.mixPart', { litres: formatNumber(p.litres), name: p.libelle })).join(', ')})</>}{' '}
              <Cite id={m.source} />
            </li>
          )
        })}
      </ul>
      {sansQuantite.length > 0 && (
        <p className="small">{t('creation.noQuantity', { beds: sansQuantite.map(s => `${s.planche.nom} (${t(`creation.noQuantityReasons.${s.raison}`)})`).join(t('common.separator')) })}</p>
      )}
    </>
  )
}

function Arrosage({ courses }) {
  const { t } = useTranslation()
  return (
    <>
      <h4>{t('creation.equipment')}</h4>
      <p className="small">
        <Trans i18nKey="creation.equipmentHint" components={{ strong: <strong /> }} />
      </p>
      {courses.arrosage.length === 0 && <p className="small muted">{t('creation.noBeds')}</p>}
      {courses.arrosage.map(({ planche, pression, raison, types, filtre }) => (
        <div key={planche.id} className="courses-planche">
          <h5>{planche.nom}</h5>
          {!pression && <p className="small">{t(`creation.pressureUnknown.${raison}`)}</p>}
          {pression && (
            <>
              <p className="small">
                {pression.pleineBar !== null
                  ? t('creation.pressureRange', { empty: bar(pression.videBar), full: bar(pression.pleineBar) })
                  : t('creation.pressureEmpty', { empty: bar(pression.videBar) })}
              </p>
              <ul className="liste-courses">
                {types.map(({ type, statut, plage }) => (
                  <li key={type.cle} className={`materiel-${statut}`}>
                    <Trans i18nKey="creation.typeStatus" values={{ type: type.nom, status: t(`creation.status.${statut}`) }} components={{ strong: <strong /> }} />
                    {plage && <> ({plage.modele}, {formaterPlage(plage)} · <Cite id={plage.source} />)</>}
                  </li>
                ))}
              </ul>
              {filtre && <p className="small">{t('creation.filter')}</p>}
            </>
          )}
        </div>
      ))}
    </>
  )
}

export default function CreationPage() {
  const { t } = useTranslation()
  const { terrain, niveaux, cuves, connexions, secteurs, planches, setPage, selectObject } = useApp()
  const [saison, setSaison] = useState(new Date().getFullYear())
  const donnees = useLiveQuery(async () => ({
    diagnostics: await db.sol.toArray(),
    cultures: await db.cultures.toArray(),
    plantes: await db.plantes.toArray(),
  }), [])

  if (!donnees) return null
  const { diagnostics, cultures, plantes } = donnees
  const etapes = etapesCreation({ terrain, niveaux, secteurs, planches, diagnostics, cultures, saison })
  const courses = listeCourses({ planches, cuves, connexions, niveaux })
  const saisons = [...new Set([saison, ...cultures.map(c => c.saison)])].sort((a, b) => a - b)

  const ouvrirPlanche = p => { if (p) selectObject('planche', p.id); setPage('canvas') }
  const BOUTONS = {
    terrain: [t('creation.buttons.admin'), () => setPage('admin')],
    observer: [t('common.openPlan'), () => setPage('canvas')],
    zones: [t('common.openPlan'), () => setPage('canvas')],
    sol: [t('creation.buttons.soil'), () => setPage('sol')],
    planches: [t('common.openPlan'), () => setPage('canvas')],
    plantes: [t('common.openPlan'), () => setPage('canvas')],
  }

  return (
    <div className="calendrier-page page-creation">
      <h2 className="page-title">{t('creation.title')}</h2>
      <p className="small">
        {t('creation.intro')}
      </p>
      <ol className="etapes-creation">
        {etapes.map(e => {
          const bouton = BOUTONS[e.cle]
          return (
            <li key={e.cle} className={`etape-creation ${e.fait ? 'fait' : ''}`}>
              <section aria-labelledby={`etape-${e.cle}`}>
                <h3 id={`etape-${e.cle}`}>{t(`creation.steps.${e.cle}.title`)} <Etat fait={e.fait} /></h3>
                <p className="small">{t(`creation.steps.${e.cle}.text`)}</p>

                {e.cle === 'terrain' && <p className="small">{t('creation.levels', { count: niveaux.length })} · {t('creation.tanks', { count: cuves.length })}</p>}
                {e.cle === 'observer' && e.manquants.length > 0 && (
                  <p className="small">{t('creation.notRecorded', { sectors: e.manquants.map(libelleSecteur).join(', ') })}</p>
                )}
                {e.cle === 'zones' && !planches.length && <p className="small muted">{t('creation.zonesLater')}</p>}
                {e.cle === 'zones' && e.manquants.length > 0 && <><p className="small">{t('creation.noZone')}</p><Planches noms={e.manquants} planches={planches} ouvrir={ouvrirPlanche} /></>}
                {e.cle === 'sol' && <p className="small">{t('creation.soilTests', { count: diagnostics.length })}</p>}
                {e.cle === 'planches' && <p className="small">{t('creation.beds', { count: planches.length })}</p>}
                {e.cle === 'planches' && e.manquants.length > 0 && <><p className="small">{t('creation.noType')}</p><Planches noms={e.manquants} planches={planches} ouvrir={ouvrirPlanche} /></>}
                {e.cle === 'plantes' && (
                  <>
                    <label className="small">{t('creation.season')}{' '}
                      <select value={saison} onChange={ev => setSaison(Number(ev.target.value))}>
                        {saisons.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </label>
                    {e.manquants.length > 0 && <><p className="small">{t('creation.noCrop', { season: saison })}</p><Planches noms={e.manquants} planches={planches} ouvrir={ouvrirPlanche} /></>}
                    <Plants planches={planches} cultures={cultures} plantes={plantes} saison={saison} ouvrir={ouvrirPlanche} />
                  </>
                )}
                {e.cle === 'courses' && <><Materiaux courses={courses} /><Arrosage courses={courses} /></>}

                {bouton && <button type="button" className="btn-secondary small" onClick={bouton[1]}>{bouton[0]}</button>}
              </section>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
