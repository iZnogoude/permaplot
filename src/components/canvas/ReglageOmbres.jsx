// Réglage de la date et de l'heure des ombres portées (CDC F2.2, #33), posé sur le plan
// quand le calque « Ombres portées » est affiché.
import { useTranslation } from 'react-i18next'
import { useApp } from '../../AppContext'
import { ombresPortees } from '../../ombres'
import { DIRECTIONS } from '../../zones'

const deux = n => String(n).padStart(2, '0')
const texteDate = d => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`
const minutesDuJour = d => d.getHours() * 60 + d.getMinutes()
const texteHeure = m => `${deux(Math.floor(m / 60))}:${deux(m % 60)}`

// Date et heure lues sur l'horloge de l'appareil (son fuseau)
function moment(jour, minutes) {
  const [a, mo, j] = jour.split('-').map(Number)
  return new Date(a, mo - 1, j, Math.floor(minutes / 60), minutes % 60)
}

function resume({ raison, soleil }, t) {
  if (raison === 'position') return t('plan.shadows.noPosition')
  if (raison === 'nuit') return t('plan.shadows.night')
  const azimuth = Math.round(soleil.azimutDeg) % 360
  const direction = DIRECTIONS[Math.round(azimuth / 45) % 8].a
  return t('plan.shadows.sun', { height: Math.round(soleil.hauteurDeg), direction, azimuth })
}

export default function ReglageOmbres() {
  const { t } = useTranslation()
  const { terrain, arbres, momentOmbres, setMomentOmbres } = useApp()
  const jour = texteDate(momentOmbres)
  const minutes = minutesDuJour(momentOmbres)
  const resultat = ombresPortees({ terrain, arbres, date: momentOmbres })

  return (
    <section className="reglage-ombres" aria-label={t('plan.shadows.title')}>
      <div className="reglage-ombres-ligne">
        <label>{t('plan.shadows.date')}
          <input
            type="date" value={jour} required
            onChange={e => { if (e.target.value) setMomentOmbres(moment(e.target.value, minutes)) }}
          />
        </label>
        <label className="reglage-ombres-heure">{t('plan.shadows.time')}
          <input
            type="range" min="0" max="1425" step="15" value={minutes - (minutes % 15)}
            aria-valuetext={texteHeure(minutes)}
            onChange={e => setMomentOmbres(moment(jour, Number(e.target.value)))}
          />
          <output>{texteHeure(minutes)}</output>
        </label>
        <button type="button" className="btn-secondary small" onClick={() => setMomentOmbres(new Date())}>
          {t('plan.shadows.now')}
        </button>
      </div>
      <p className="reglage-ombres-resume" aria-live="polite">{resume(resultat, t)}</p>
      <p className="reglage-ombres-note">
        {t('plan.shadows.note')}
      </p>
    </section>
  )
}
