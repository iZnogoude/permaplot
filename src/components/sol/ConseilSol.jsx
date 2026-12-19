import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { conseilsSol, diagnosticPourZone } from '../../sol'
import { TYPES_PLANCHE } from '../../planches'
import { sourceDe, niveauDe } from '../../catalogue/catalogue'
import { formatDay } from '../../i18n/format'

/** Lien vers une source, précédé de son niveau de preuve. */
export function Cite({ id }) {
  const s = sourceDe(id)
  const niveau = niveauDe(id)
  if (!s) return null
  return (
    <span className="cite">
      <span className={`niveau-badge niveau-${s.niveau}`} title={niveau?.sens}>{niveau?.libelle}</span>{' '}
      <a href={s.url} target="_blank" rel="noreferrer">{s.court}</a>
    </span>
  )
}

const libelleType = cle => TYPES_PLANCHE.find(t => t.cle === cle)?.libelle.toLowerCase()

// Ce que le diagnostic du sol dit du choix de planche (F1.12 → F1.8), dans l'éditeur de
// planche : diagnostic le plus récent de la zone de la planche, sinon du terrain entier.
export default function ConseilSol({ zone, type }) {
  const { t } = useTranslation()
  const diag = useLiveQuery(() => diagnosticPourZone(zone ?? null).then(d => d ?? false), [zone])
  if (diag === undefined) return null
  if (!diag) {
    return <p className="editor-hint">{t('soil.none')}</p>
  }
  const conseils = conseilsSol(diag)
  const bac = conseils.find(c => c.typePlanche === 'bac')
  return (
    <div className="conseil-sol">
      <span className="editor-sublabel">
        {t('soil.title', {
          date: formatDay(diag.date),
          where: diag.zone === null || diag.zone === undefined ? t('soil.wholePlot') : t('soil.zone', { number: diag.zone }),
        })}
      </span>
      {conseils.length === 0 && <p className="editor-hint">{t('soil.noAdvice')}</p>}
      {bac && type && type !== 'bac' && (
        <p className="field-error" role="status">{t('soil.preferRaisedBed', { type: libelleType(type) })}</p>
      )}
      <ul>
        {conseils.map(c => <li key={c.cle} className="small"><span lang="fr">{c.texte}</span> <Cite id={c.source} /></li>)}
      </ul>
    </div>
  )
}
