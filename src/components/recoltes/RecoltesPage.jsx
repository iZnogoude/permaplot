import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/database'
import { UNITES, bilanRecoltes } from '../../journal'
import { compareText, formatList, formatTyped } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'

// ─── Bilan des récoltes par culture et par saison (CDC F1.10, #14) ───────────

const totaux = parUnite => formatList(Object.keys(UNITES).filter(u => parUnite[u])
  .map(u => `${formatTyped(parUnite[u])} ${UNITES[u]}`))

export default function RecoltesPage() {
  const { t } = useTranslation()
  const donnees = useLiveQuery(async () => ({
    journal: await db.journal.toArray(),
    plantes: await db.plantes.toArray(),
  }), [])

  if (!donnees) return <p className="muted">{t('common.loading')}</p>
  const nom = id => plantName(donnees.plantes.find(p => p.id === id) ?? { nom: t('crops.deletedPlant') })
  const bilan = bilanRecoltes(donnees.journal)

  return (
    <div className="page-calendrier">
      <h2>{t('harvests.title')}</h2>
      {bilan.length === 0 && (
        <p className="panel-empty">{t('harvests.empty')}</p>
      )}
      {bilan.map(({ saison, cultures }) => (
        <section key={saison}>
          <h3>{t('harvests.season', { year: saison })}</h3>
          <table className="table-recoltes">
            <thead>
              <tr><th scope="col">{t('harvests.crop')}</th><th scope="col">{t('harvests.total')}</th><th scope="col">{t('harvests.count')}</th></tr>
            </thead>
            <tbody>
              {cultures.map(c => ({ ...c, nom: nom(c.planteId) })).sort((a, b) => compareText(a.nom, b.nom)).map(c => (
                <tr key={c.planteId}>
                  <th scope="row">{c.nom}</th><td>{totaux(c.totaux)}</td><td>{c.recoltes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  )
}
