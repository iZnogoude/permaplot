import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { Save } from 'lucide-react'
import {
  RISQUES, lireGel, dateGelRetenue, formaterJourMois, enregistrerGel, lireGelEnregistre,
} from '../../gel'
import { monthName } from '../../i18n/format'

// ─── Saisie des dates de gel du terrain (CDC F1.7, #11) ──────────────────────

const enSaisie = date => {
  if (!date) return { jour: '', mois: '' }
  const [mois, jour] = date.split('-').map(Number)
  return { jour: String(jour), mois: String(mois) }
}

function ChampDate({ libelle, valeur, onChange }) {
  const { t } = useTranslation()
  return (
    <fieldset className="champ-gel">
      <legend>{libelle}</legend>
      <select aria-label={t('frost.dayOf', { field: libelle })} value={valeur.jour} onChange={e => onChange({ ...valeur, jour: e.target.value })}>
        <option value="">{t('frost.day')}</option>
        {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
      </select>
      <select aria-label={t('frost.monthOf', { field: libelle })} value={valeur.mois} onChange={e => onChange({ ...valeur, mois: e.target.value })}>
        <option value="">{t('frost.month')}</option>
        {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{monthName(i + 1)}</option>)}
      </select>
    </fieldset>
  )
}

function Formulaire({ gel }) {
  const { t } = useTranslation()
  const [saisie, setSaisie] = useState(() => ({
    mediane: enSaisie(gel?.derniere?.mediane),
    quintile: enSaisie(gel?.derniere?.quintile),
    premiere: enSaisie(gel?.premiere),
    risque: gel?.risque ?? 'mediane',
  }))
  const [erreur, setErreur] = useState('')
  const [message, setMessage] = useState('')
  const maj = champ => valeur => { setSaisie(s => ({ ...s, [champ]: valeur })); setMessage('') }

  async function enregistrer(ev) {
    ev.preventDefault()
    const r = lireGel(saisie)
    if (!r.ok) { setErreur(r.message); setMessage(''); return }
    setErreur('')
    await enregistrerGel(r.valeur)
    setMessage(t('frost.saved', { date: formaterJourMois(dateGelRetenue(r.valeur)) }))
  }

  return (
    <form className="admin-fields" onSubmit={enregistrer} noValidate>
      <p className="muted small">{t('frost.intro')}</p>
      <ChampDate libelle={t('frost.fields.mediane')} valeur={saisie.mediane} onChange={maj('mediane')} />
      <ChampDate libelle={t('frost.fields.quintile')} valeur={saisie.quintile} onChange={maj('quintile')} />
      <fieldset className="champ-gel champ-gel-risque">
        <legend>{t('frost.accepted')}</legend>
        {Object.keys(RISQUES).map(cle => (
          <label key={cle} className="toggle-label">
            <input type="radio" name="risque-gel" checked={saisie.risque === cle} onChange={() => maj('risque')(cle)} />
            {t(`frost.keep.${cle}`)}
          </label>
        ))}
      </fieldset>
      <ChampDate libelle={t('frost.fields.premiere')} valeur={saisie.premiere} onChange={maj('premiere')} />
      {erreur && <p className="field-error" role="alert">{erreur}</p>}
      {message && <p className="small" role="status">{message}</p>}
      <div className="admin-actions">
        <button type="submit" className="btn-primary"><Save size={14} aria-hidden="true"/> {t('frost.save')}</button>
      </div>
    </form>
  )
}

export default function SectionGel() {
  const { t, i18n } = useTranslation()
  // `false` : lecture en cours (différent de « rien d'enregistré »)
  const gel = useLiveQuery(lireGelEnregistre, [], false)
  if (gel === false) return null
  return (
    // Language set here: the administration page around it is still in French
    <section className="section-gel" lang={i18n.language} aria-labelledby="titre-gel">
      <h3 id="titre-gel">{t('frost.title')}</h3>
      <Formulaire gel={gel} />
    </section>
  )
}
