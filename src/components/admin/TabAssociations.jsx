import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Trans, useTranslation } from 'react-i18next'
import { db } from '../../db/database'
import { sourceDe, NIVEAUX, NIVEAU_NON_SOURCE } from '../../catalogue/catalogue'
import { compareText } from '../../i18n/format'
import { NewTabLink } from '../ExternalLink'
import { MECANISMES, RELATIONS, formulation, trierAssociations } from '../../catalogue/associations'

// ─── Onglet Associations : consultation filtrable par plante (CDC F1.4, #10) ───
// Chaque association montre sa relation, son niveau de preuve, son mécanisme et sa
// source. Une tradition est toujours formulée comme telle (voir `formulation`).

const parNom = (a, b) => compareText(a.nom, b.nom)
const RELATIONS_ANCIENNES = { bonne: 'favorable', mauvaise: 'defavorable' }

function noms(ids, parId, ancien, t) {
  const liste = (ids ?? []).map(id => parId.get(id)?.nom).filter(Boolean)
  if (!liste.length && ancien) liste.push(ancien)
  return liste.join(', ') || t('associations.deletedPlant')
}

function FicheAssociation({ a, parId }) {
  const { t } = useTranslation()
  const relation = a.relation ?? RELATIONS_ANCIENNES[a.type]
  const niveau = a.niveau ? NIVEAUX[a.niveau] : NIVEAU_NON_SOURCE
  const source = a.source ? sourceDe(a.source) : null
  return (
    <article className="fiche-association">
      <h4>{noms(a.plantes1Ids, parId, a.plante1, t)} <span aria-hidden="true">×</span><span className="sr-only">{t('associations.with')}</span> {noms(a.plantes2Ids, parId, a.plante2, t)}</h4>
      <p className="badges-association">
        {relation && <span className={`relation-badge relation-${relation}`}>{RELATIONS[relation]}</span>}
        <span data-testid="niveau" className={`niveau-badge niveau-${a.niveau ?? 'non-source'}`} title={niveau.sens}>{niveau.libelle}</span>
      </p>
      {/* what the sheets say is still in French */}
      <p lang="fr">{formulation(a)}</p>
      {a.constat && <p className="small"><Trans i18nKey="associations.finding" values={{ text: a.constat }} components={{ text: <span lang="fr" /> }} /></p>}
      {a.mythe && <p className="small warn-text"><Trans i18nKey="associations.myth" values={{ text: a.mythe.charAt(0).toLowerCase() + a.mythe.slice(1) }} components={{ text: <span lang="fr" /> }} /></p>}
      {a.niveau && (
        <p className="small muted">{t('associations.mechanism', { mechanism: a.mecanisme ? MECANISMES[a.mecanisme] : t('associations.mechanismUnknown') })}</p>
      )}
      {a.note && <p className="small muted" lang="fr">{a.note}</p>}
      {source && (
        <p className="small muted">
          {t('common.source', { name: source.court + (source.annee && !source.court.includes(source.annee) ? `, ${source.annee}` : '') })} —{' '}
          <NewTabLink href={source.url}>{source.titre}</NewTabLink>
        </p>
      )}
    </article>
  )
}

export default function TabAssociations() {
  const { t } = useTranslation()
  const associations = useLiveQuery(() => db.associations.toArray(), [])
  const plantes = useLiveQuery(() => db.plantes.toArray(), [])
  const [planteId, setPlanteId] = useState('')

  if (!associations || !plantes) return <div className="admin-tab-content"><p className="muted">{t('common.loading')}</p></div>

  const parId = new Map(plantes.map(p => [p.id, p]))
  const citees = new Set(associations.flatMap(a => a.planteIds ?? []))
  const options = plantes.filter(p => citees.has(p.id)).sort(parNom)
  const choisie = planteId ? parId.get(Number(planteId)) : null
  const visibles = trierAssociations(choisie ? associations.filter(a => a.planteIds?.includes(choisie.id)) : associations)
  const n = visibles.length

  return (
    <div className="admin-tab-content">
      <h3>{t('associations.title')}</h3>
      <p className="muted small">
        {t('associations.intro')}
      </p>
      <div className="field-row">
        <label>{t('associations.filter')}
          <select value={planteId} onChange={e => setPlanteId(e.target.value)}>
            <option value="">{t('associations.all')}</option>
            {options.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}
          </select>
        </label>
      </div>
      <p className="small" role="status">
        {choisie ? t('associations.countFor', { count: n, plant: choisie.nom }) : t('associations.count', { count: n })}
      </p>
      <div className="liste-associations">
        {visibles.map(a => <FicheAssociation key={a.id} a={a} parId={parId} />)}
      </div>
      {n === 0 && <p className="panel-empty">{t('associations.none')}</p>}
    </div>
  )
}
