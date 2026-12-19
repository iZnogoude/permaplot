import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CYCLES, lireCycle, enregistrerCycle } from '../../rotation'
import { sourceDe } from '../../catalogue/catalogue'

// Durée du cycle utilisée par l'alerte de rotation (#16)
export default function SectionRotation() {
  const { t } = useTranslation()
  const cycle = useLiveQuery(lireCycle)
  if (cycle === undefined) return null
  return (
    <section className="section-gel" aria-labelledby="titre-rotation">
      <h3 id="titre-rotation">{t('admin.rotation.title')}</h3>
      <div className="admin-fields">
        <p className="muted small">
          {t('admin.rotation.intro', { source: sourceDe('rhs-rotation').court.split(',')[0] })}
        </p>
        <label>{t('admin.rotation.cycle')}
          <select value={cycle} onChange={e => enregistrerCycle(Number(e.target.value))}>
            {CYCLES.map(n => <option key={n} value={n}>{t('rotation.years', { years: n })}</option>)}
          </select>
        </label>
      </div>
    </section>
  )
}
