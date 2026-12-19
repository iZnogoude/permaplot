import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/database'
import { THEMES_CHALEUR, CONSEILS_CHALEUR, lacunesChaleur, toleranceDe } from '../../chaleur'
import { sourceDe, NIVEAUX } from '../../catalogue/catalogue'
import { compareText, formatTyped } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'

// ─── Chaleur et sécheresse : conseils sourcés et tolérance par plante (F1.13, #25) ───

/** Niveau de preuve de l'affirmation elle-même (un mythe peut s'appuyer sur une étude). */
function Niveau({ niveau }) {
  const n = NIVEAUX[niveau]
  return <span className={`niveau-badge niveau-${niveau}`} title={n?.sens}>{n?.libelle}</span>
}

function Sources({ ids }) {
  return ids.map((id, i) => {
    const s = sourceDe(id)
    return s && <span key={id}>{i > 0 && ' · '}<a href={s.url} target="_blank" rel="noreferrer">{s.court}</a></span>
  })
}

function Conseil({ c }) {
  const { t } = useTranslation()
  return (
    <li>
      <Niveau niveau={c.niveau} /> {c.texte}
      {c.nuance && <span className="muted"> {c.nuance}</span>}
      <br /><span className="small">{t('heat.sources')} <Sources ids={c.sources} /></span>
    </li>
  )
}

function Tolerance({ donnees }) {
  const { t } = useTranslation()
  if (!donnees) return <td><span className="muted">{t('heat.noData')}</span></td>
  return (
    <td>
      {donnees.seuilC
        ? <p className="small"><strong>{t('heat.threshold', { temperature: formatTyped(donnees.seuilC.valeur) })}</strong> <Sources ids={[donnees.seuilC.source]} /></p>
        : <p className="small muted">{t('heat.noThreshold')}</p>}
      <ul className="small">
        {donnees.valeurs.map(v => <li key={v.cle}><Niveau niveau={v.niveau} /> {v.texte} <Sources ids={[v.source]} /></li>)}
      </ul>
      {donnees.nuance && <p className="small muted">{donnees.nuance}</p>}
    </td>
  )
}

export default function ChaleurPage() {
  const { t } = useTranslation()
  const plantes = useLiveQuery(() => db.plantes.toArray(), [], [])
  const visibles = plantes.filter(p => !p.retiree).sort((a, b) => compareText(plantName(a), plantName(b)))
  return (
    <div className="calendrier-page page-chaleur">
      <h2>{t('heat.title')}</h2>
      <p className="muted small">{t('heat.intro')}</p>

      {THEMES_CHALEUR.map(theme => (
        <section key={theme.cle} aria-labelledby={`chaleur-${theme.cle}`}>
          <h3 id={`chaleur-${theme.cle}`}>{theme.titre}</h3>
          <ul className="conseils-chaleur">
            {CONSEILS_CHALEUR.filter(c => c.theme === theme.cle).map(c => <Conseil key={c.cle} c={c} />)}
          </ul>
        </section>
      ))}

      <section aria-labelledby="chaleur-tolerance">
        <h3 id="chaleur-tolerance">{t('heat.toleranceTitle')}</h3>
        <p className="muted small">{t('heat.toleranceHint')}</p>
        {visibles.length === 0
          ? <p className="panel-empty">{t('heat.noPlants')}</p>
          : (
            <table className="table-chaleur" aria-label={t('heat.toleranceTitle')}>
              <thead><tr><th scope="col">{t('heat.plant')}</th><th scope="col">{t('heat.tolerance')}</th></tr></thead>
              <tbody>
                {visibles.map(p => (
                  <tr key={p.id}>
                    <th scope="row">{plantName(p)}</th>
                    <Tolerance donnees={p.cle && p.origine !== 'jardinier' ? toleranceDe(p.cle) : null} />
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </section>

      <section aria-labelledby="chaleur-lacunes">
        <h3 id="chaleur-lacunes">{t('heat.gapsTitle')}</h3>
        <ul className="small">{lacunesChaleur().map(l => <li key={l}>{l}</li>)}</ul>
      </section>
    </div>
  )
}
