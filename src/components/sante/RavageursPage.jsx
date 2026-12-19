import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/database'
import { compareText } from '../../i18n/format'
import { pestSheet, plantName } from '../../i18n/sheets'
import SantePlante, { Groupe } from './FichesSante'

// ─── Page Ravageurs et auxiliaires (CDC F1.9, #19) ────────────────────────────

const parNom = (a, b) => compareText(a.nom, b.nom)
const GROUPES = ['ravageur', 'maladie', 'auxiliaire']

export default function RavageursPage() {
  const { t } = useTranslation()
  const fiches = useLiveQuery(() => db.ravageurs.toArray(), [])?.map(pestSheet)
  const plantes = useLiveQuery(() => db.plantes.toArray(), [])
  const [planteId, setPlanteId] = useState('')

  if (!fiches || !plantes) return <div className="page-calendrier"><p className="muted">{t('common.loading')}</p></div>

  const parId = new Map(plantes.map(p => [p.id, p]))
  const choix = plantes.filter(p => !p.retiree).sort((a, b) => compareText(plantName(a), plantName(b)))

  return (
    <div className="page-calendrier page-sante">
      <h2>{t('pests.title')}</h2>
      <p className="muted small">{t('pests.intro')}</p>
      <div className="field-row">
        <label>{t('pests.forPlant')}
          <select value={planteId} onChange={e => setPlanteId(e.target.value)}>
            <option value="">{t('pests.all')}</option>
            {choix.map(p => <option key={p.id} value={p.id}>{plantName(p)}</option>)}
          </select>
        </label>
      </div>
      {planteId
        ? <SantePlante planteId={Number(planteId)} />
        : GROUPES.map(categorie => (
          <Groupe key={categorie} titre={t(`pests.groups.${categorie}`)} fiches={fiches} plantes={parId}
            entrees={fiches.filter(f => f.categorie === categorie).sort(parNom).map(fiche => ({ fiche }))} />
        ))}
    </div>
  )
}
