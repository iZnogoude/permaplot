import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { RISQUES, dateGelRetenue, formaterJourMois, lireGelEnregistre } from '../../gel'

// À placer sur tout écran qui dépend de la date de gel (CDC F1.7) : il la rappelle, ou
// invite à la saisir quand elle manque. Rien n'est supposé.
export default function RappelGel({ onSaisir }) {
  const { t } = useTranslation()
  const gel = useLiveQuery(lireGelEnregistre, [], false)
  if (gel === false) return null
  const date = dateGelRetenue(gel)
  if (date) {
    return <p className="muted small">{t('frost.reminder', { date: formaterJourMois(date), risk: RISQUES[gel.risque] })}</p>
  }
  return (
    <div className="info-badge rappel-gel">
      <p className="small">{t('frost.missing')}</p>
      <button type="button" className="btn-secondary small" onClick={onSaisir}>{t('frost.enter')}</button>
    </div>
  )
}
