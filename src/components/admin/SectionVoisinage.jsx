import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Save } from 'lucide-react'
import { lireDistanceVoisinage, enregistrerDistanceVoisinage } from '../../cultures'
import { BORNES, lireNombre } from '../../saisie'

// Distance à partir de laquelle deux planches sont « voisines » (alerte d'association, #12)
function Formulaire({ distance }) {
  const { t } = useTranslation()
  const [texte, setTexte] = useState(String(distance))
  const [erreur, setErreur] = useState('')
  const [message, setMessage] = useState('')

  async function enregistrer(ev) {
    ev.preventDefault()
    const r = lireNombre(texte, BORNES.voisinageCm)
    if (!r.ok) { setErreur(r.message); setMessage(''); return }
    setErreur('')
    await enregistrerDistanceVoisinage(r.valeur)
    setMessage(t('admin.neighbours.saved'))
  }

  return (
    <form className="admin-fields" onSubmit={enregistrer} noValidate>
      <p className="muted small">
        {t('admin.neighbours.intro')}
      </p>
      <label>{t('admin.neighbours.distance')}
        <input inputMode="numeric" value={texte} onChange={e => { setTexte(e.target.value); setMessage('') }} />
      </label>
      {erreur && <p className="field-error" role="alert">{erreur}</p>}
      {message && <p className="small" role="status">{message}</p>}
      <div className="admin-actions">
        <button type="submit" className="btn-primary"><Save size={14} aria-hidden="true"/> {t('admin.neighbours.save')}</button>
      </div>
    </form>
  )
}

export default function SectionVoisinage() {
  const { t } = useTranslation()
  const distance = useLiveQuery(lireDistanceVoisinage)
  if (distance === undefined) return null
  return (
    <section className="section-gel" aria-labelledby="titre-voisinage">
      <h3 id="titre-voisinage">{t('admin.neighbours.title')}</h3>
      <Formulaire distance={distance} />
    </section>
  )
}
