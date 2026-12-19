import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { Trash2, Plus } from 'lucide-react'
import { db } from '../../db/database'
import { TYPES, UNITES, aujourdhui, lireEntree, titreEntree } from '../../journal'
import { formatDay as date, compareText } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'

// ─── Onglet Journal d'une planche : saisie rapide (CDC F1.10, #14) ───────────

const parNom = (a, b) => compareText(plantName(a), plantName(b))

export default function JournalPlanche({ planche }) {
  const { t } = useTranslation()
  const donnees = useLiveQuery(async () => ({
    entrees: await db.journal.where('plancheId').equals(planche.id).toArray(),
    cultures: await db.cultures.where('plancheId').equals(planche.id).toArray(),
    plantes: await db.plantes.toArray(),
  }), [planche.id])
  const [saisie, setSaisie] = useState(() => ({
    type: 'semis', date: aujourdhui(), planteId: '', quantite: '', unite: 'kg', note: '',
  }))
  const [erreur, setErreur] = useState('')

  if (!donnees) return <p className="editor-hint">{t('common.loading')}</p>
  const { entrees, cultures, plantes } = donnees
  const nomPlante = id => plantName(plantes.find(p => p.id === id) ?? { nom: '' })
  const cultivees = new Set(cultures.map(c => c.planteId))
  const options = liste => liste.sort(parNom).map(p => <option key={p.id} value={p.id}>{plantName(p)}</option>)
  const ici = plantes.filter(p => cultivees.has(p.id))
  const autres = plantes.filter(p => !cultivees.has(p.id) && !p.retiree)
  const triees = [...entrees].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)

  const champ = nom => ({ value: saisie[nom], onChange: e => setSaisie(s => ({ ...s, [nom]: e.target.value })) })

  async function noter(ev) {
    ev.preventDefault()
    const r = lireEntree(saisie)
    if (!r.ok) { setErreur(r.message); return }
    await db.journal.add({ ...r.valeur, plancheId: planche.id })
    // Saisie rapide : l'action, la date et la plante restent pour la ligne suivante
    setSaisie(s => ({ ...s, quantite: '', note: '' }))
    setErreur('')
  }

  return (
    <div className="editor-fields cultures-planche">
      <form className="editor-fields" onSubmit={noter} noValidate>
        <label>{t('journal.action')}
          <select {...champ('type')}>
            {Object.entries(TYPES).map(([cle, nom]) => <option key={cle} value={cle}>{nom}</option>)}
          </select>
        </label>
        <label>{t('journal.date')}<input type="date" max={aujourdhui()} {...champ('date')} /></label>
        <label>{t('journal.plant')}
          <select {...champ('planteId')}>
            <option value="">{t('journal.noPlant')}</option>
            {ici.length > 0 && <optgroup label={t('journal.grownHere')}>{options(ici)}</optgroup>}
            <optgroup label={t('journal.otherPlants')}>{options(autres)}</optgroup>
          </select>
        </label>
        {saisie.type === 'recolte' && (
          <>
            <label>{t('journal.quantity')}<input inputMode="decimal" {...champ('quantite')} /></label>
            <label>{t('journal.unit')}
              <select {...champ('unite')}>
                {Object.entries(UNITES).map(([cle, nom]) => <option key={cle} value={cle}>{nom}</option>)}
              </select>
            </label>
          </>
        )}
        <label>{t('journal.note')}<input {...champ('note')} /></label>
        {erreur && <p className="field-error" role="alert">{erreur}</p>}
        <button type="submit" className="btn-primary small"><Plus size={13} aria-hidden="true"/> {t('journal.add')}</button>
      </form>
      {triees.length === 0
        ? <p className="editor-hint">{t('journal.empty')}</p>
        : (
          <ul className="liste-cultures">
            {triees.map(e => {
              const titre = titreEntree(e, nomPlante)
              return (
                <li key={e.id}>
                  <div className="culture-ligne">
                    <span><strong>{date(e.date)}</strong> — {titre}</span>
                    <button type="button" className="btn-icon danger" aria-label={t('journal.removeNamed', { title: titre, date: date(e.date) })} title={t('common.remove')}
                      onClick={() => db.journal.delete(e.id)}>
                      <Trash2 size={12} aria-hidden="true"/>
                    </button>
                  </div>
                  {e.note && <p className="muted">{e.note}</p>}
                </li>
              )
            })}
          </ul>
        )}
    </div>
  )
}
