import { Trans, useTranslation } from 'react-i18next'
import { conseilPlanche } from '../../planches'
import { sourceDe } from '../../catalogue/catalogue'
import { formatNumber as n } from '../../i18n/format'

// Repères, quantités et alerte de largeur d'une planche (F1.8), calculés à la saisie
export default function ConseilPlanche(saisie) {
  const { t } = useTranslation()
  const c = conseilPlanche(saisie)
  const volume = q => (q.minL === q.maxL
    ? t('beds.litres', { litres: n(q.minL) })
    : t('beds.litresRange', { min: n(q.minL), max: n(q.maxL) }))
  const sources = [...new Set([...c.sources, ...c.quantites.map(q => q.source)])]
  return (
    <div className="conseil-planche">
      {c.alerteLargeur && <p className="field-error" role="status">{c.alerteLargeur}</p>}
      {c.reperes.map(texte => <p key={texte} className="editor-hint">{texte}</p>)}
      <p className="editor-hint">{c.allees}</p>
      {c.quantites.length > 0 && (
        <>
          <span className="editor-sublabel">{t('beds.quantities')}</span>
          <ul>
            {c.quantites.map(q => (
              <li key={q.cle}>
                <Trans i18nKey="beds.quantity" values={{ label: q.libelle, volume: volume(q) }} components={{ strong: <strong/> }} />
                {q.parts && <> ({q.parts.map(p => t('beds.mixPart', { litres: n(p.litres), name: p.libelle })).join(', ')})</>}
              </li>
            ))}
          </ul>
        </>
      )}
      {c.manque && <p className="editor-hint">{c.manque}</p>}
      <p className="editor-hint">{t('common.sources', { names: sources.map(id => sourceDe(id).court).join(t('common.separator')) })}</p>
    </div>
  )
}
