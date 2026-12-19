import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { Trash2, Plus } from 'lucide-react'
import { db } from '../../db/database'
import { UNITES_SEMENCE, SOURCE_CONSERVATION, dureeConservation, etatSemence, lireSemence, texteDuree } from '../../semences'
import { sourceDe } from '../../catalogue/catalogue'
import { compareText, formatNumber } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'

// ─── Grainothèque : stock de semences et péremption (CDC F2.7, #35) ──────────

const VIDE = { planteId: '', variete: '', provenance: '', annee: '', quantite: '', unite: 'graines' }

export default function SemencesPage() {
  const { t } = useTranslation()
  const donnees = useLiveQuery(async () => ({
    semences: await db.semences.toArray(),
    plantes: await db.plantes.toArray(),
  }), [])
  const [saisie, setSaisie] = useState(VIDE)
  const [erreur, setErreur] = useState('')

  if (!donnees) return <p className="muted">{t('common.loading')}</p>
  const parId = new Map(donnees.plantes.map(p => [p.id, p]))
  const nom = id => plantName(parId.get(id) ?? { nom: t('crops.deletedPlant') })
  const champ = cle => ({ value: saisie[cle], onChange: e => setSaisie(s => ({ ...s, [cle]: e.target.value })) })

  async function ajouter(e) {
    e.preventDefault()
    const r = lireSemence(saisie)
    if (!r.ok) { setErreur(r.message); return }
    setErreur('')
    await db.semences.add(r.valeur)
    setSaisie(VIDE)
  }

  const lots = [...donnees.semences].sort((a, b) =>
    compareText(nom(a.planteId), nom(b.planteId)) || (a.annee ?? 0) - (b.annee ?? 0))
  const choix = donnees.plantes.filter(p => !p.retiree).sort((a, b) => compareText(plantName(a), plantName(b)))
  const source = sourceDe(SOURCE_CONSERVATION)

  return (
    <div className="page-calendrier">
      <h2>{t('seeds.title')}</h2>

      <form className="form-semence" onSubmit={ajouter} aria-label={t('seeds.form')}>
        <label>{t('seeds.plant')}
          <select {...champ('planteId')}>
            <option value="">{t('seeds.choose')}</option>
            {choix.map(p => <option key={p.id} value={p.id}>{plantName(p)}</option>)}
          </select>
        </label>
        <label>{t('seeds.variety')}<input {...champ('variete')} /></label>
        <label>{t('seeds.origin')}<input {...champ('provenance')} placeholder={t('seeds.originExample')} /></label>
        <label>{t('seeds.seedYear')}<input type="number" {...champ('annee')} /></label>
        <label>{t('seeds.quantity')}<input type="number" {...champ('quantite')} /></label>
        <label>{t('seeds.unit')}
          <select {...champ('unite')}>
            {Object.entries(UNITES_SEMENCE).map(([cle, libelle]) => <option key={cle} value={cle}>{libelle}</option>)}
          </select>
        </label>
        <button type="submit" className="btn-primary small"><Plus size={13} aria-hidden="true"/> {t('seeds.add')}</button>
      </form>
      {erreur && <p className="field-error">{erreur}</p>}

      {lots.length === 0
        ? <p className="panel-empty">{t('seeds.empty')}</p>
        : (
          <table className="table-recoltes">
            <thead>
              <tr>
                <th scope="col">{t('seeds.plant')}</th><th scope="col">{t('seeds.variety')}</th><th scope="col">{t('seeds.origin')}</th>
                <th scope="col">{t('seeds.year')}</th><th scope="col">{t('seeds.quantity')}</th><th scope="col">{t('seeds.storage')}</th><th scope="col">{t('common.remove')}</th>
              </tr>
            </thead>
            <tbody>
              {lots.map(lot => {
                const plante = parId.get(lot.planteId)
                const etat = etatSemence(lot, plante)
                const duree = dureeConservation(plante)
                const libelle = `${nom(lot.planteId)}${lot.variete ? ` ${lot.variete}` : ''}`
                return (
                  <tr key={lot.id}>
                    <th scope="row">{nom(lot.planteId)}</th>
                    <td>{lot.variete || '—'}</td>
                    <td>{lot.provenance || '—'}</td>
                    <td>{lot.annee ?? '—'}</td>
                    <td>{lot.quantite === null ? '—' : `${formatNumber(lot.quantite)} ${UNITES_SEMENCE[lot.unite]}`}</td>
                    <td>
                      {etat
                        ? <span className={`semence-${etat.niveau}`}>{etat.message}</span>
                        : <span className="muted">{!duree ? t('seeds.lifeUnknown') : !lot.annee ? t('seeds.yearUnknown') : texteDuree(duree)}</span>}
                    </td>
                    <td>
                      <button className="btn-icon danger" aria-label={t('seeds.removeNamed', { name: libelle })} title={t('common.remove')}
                        onClick={() => db.semences.delete(lot.id)}><Trash2 size={13} aria-hidden="true"/></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

      <p className="small muted">
        {t('seeds.note', { source: source.court })}
      </p>
    </div>
  )
}
