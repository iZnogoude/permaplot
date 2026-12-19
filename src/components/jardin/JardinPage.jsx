import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { db, getSetting, setSetting } from '../../db/database'
import { TYPES, UNITES, aujourdhui, lireEntree, titreEntree } from '../../journal'
import { compareText, formatDay } from '../../i18n/format'
import { plantName } from '../../i18n/sheets'

// ─── Au jardin : saisie rapide au journal, pensée pour le téléphone (CDC F2.4, #34) ───
// Même règles de saisie que l'onglet « journal » d'une planche (lireEntree), sans passer par
// le plan : une planche, une action, une plante, Noter.

const parNom = (a, b) => compareText(a.nom, b.nom)
const DERNIERES = 8

export default function JardinPage() {
  const { t } = useTranslation()
  const donnees = useLiveQuery(async () => ({
    planches: await db.planches.toArray(),
    plantes: await db.plantes.toArray(),
    cultures: await db.cultures.toArray(),
    entrees: await db.journal.toArray(),
    derniere: await getSetting('jardinPlanche'),
  }), [])
  const [choix, setChoix] = useState(null) // planche choisie (id) ; null = la dernière utilisée
  const [saisie, setSaisie] = useState(() => ({
    type: 'semis', date: aujourdhui(), planteId: '', quantite: '', unite: 'kg', note: '',
  }))
  const [erreur, setErreur] = useState('')
  const [confirmation, setConfirmation] = useState('')

  if (!donnees) return <p className="muted">{t('common.loading')}</p>
  const { planches, plantes, cultures, entrees } = donnees
  const nomPlante = id => plantName(plantes.find(p => p.id === id) ?? { nom: '' })
  const nomPlanche = id => planches.find(p => p.id === id)?.nom ?? t('garden.removedBed')

  if (planches.length === 0) {
    return (
      <div className="page-jardin">
        <h2>{t('garden.title')}</h2>
        <p className="panel-empty">{t('garden.noBeds')}</p>
      </div>
    )
  }

  const trier = [...planches].sort(parNom)
  const plancheId = [choix, donnees.derniere].find(id => planches.some(p => p.id === id)) ?? trier[0].id
  const cultivees = new Set(cultures.filter(c => c.plancheId === plancheId).map(c => c.planteId))
  const options = liste => [...liste].sort((a, b) => compareText(plantName(a), plantName(b)))
    .map(p => <option key={p.id} value={p.id}>{plantName(p)}</option>)
  const ici = plantes.filter(p => cultivees.has(p.id))
  const autres = plantes.filter(p => !cultivees.has(p.id) && !p.retiree)
  const recentes = [...entrees].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, DERNIERES)

  const champ = nom => ({ value: saisie[nom], onChange: e => setSaisie(s => ({ ...s, [nom]: e.target.value })) })

  async function choisirPlanche(id) {
    setChoix(id)
    await setSetting('jardinPlanche', id)
  }

  async function noter(ev) {
    ev.preventDefault()
    setConfirmation('')
    const r = lireEntree(saisie)
    if (!r.ok) { setErreur(r.message); return }
    await db.journal.add({ ...r.valeur, plancheId })
    setConfirmation(t('garden.recorded', { title: titreEntree(r.valeur, nomPlante), bed: nomPlanche(plancheId) }))
    // l'action, la date et la plante restent pour la note suivante
    setSaisie(s => ({ ...s, quantite: '', note: '' }))
    setErreur('')
  }

  return (
    <div className="page-jardin">
      <h2>{t('garden.title')}</h2>
      <form className="jardin-form" onSubmit={noter} noValidate>
        <label>{t('garden.bed')}
          <select value={plancheId} onChange={e => choisirPlanche(Number(e.target.value))}>
            {trier.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}
          </select>
        </label>
        <div role="group" aria-label={t('journal.action')} className="jardin-actions">
          {Object.entries(TYPES).map(([cle, nom]) => (
            <button key={cle} type="button" className="jardin-action" aria-pressed={saisie.type === cle}
              onClick={() => setSaisie(s => ({ ...s, type: cle }))}>{nom}</button>
          ))}
        </div>
        <label>{t('journal.plant')}
          <select {...champ('planteId')}>
            <option value="">{t('journal.noPlant')}</option>
            {ici.length > 0 && <optgroup label={t('journal.grownHere')}>{options(ici)}</optgroup>}
            <optgroup label={t('journal.otherPlants')}>{options(autres)}</optgroup>
          </select>
        </label>
        {saisie.type === 'recolte' && (
          <div className="jardin-quantite">
            <label>{t('journal.quantity')}<input inputMode="decimal" {...champ('quantite')} /></label>
            <label>{t('journal.unit')}
              <select {...champ('unite')}>
                {Object.entries(UNITES).map(([cle, nom]) => <option key={cle} value={cle}>{nom}</option>)}
              </select>
            </label>
          </div>
        )}
        <label>{t('journal.date')}<input type="date" max={aujourdhui()} {...champ('date')} /></label>
        <label>{t('journal.note')}<input {...champ('note')} /></label>
        {erreur && <p className="field-error" role="alert">{erreur}</p>}
        <button type="submit" className="btn-primary large"><Plus size={16} aria-hidden="true" /> {t('journal.add')}</button>
        {confirmation && <p className="jardin-confirmation" role="status">{confirmation}</p>}
      </form>

      <section aria-labelledby="jardin-recentes">
        <h3 id="jardin-recentes">{t('garden.latest')}</h3>
        {recentes.length === 0 ? <p className="panel-empty">{t('garden.empty')}</p> : (
          <ul aria-label={t('garden.latest')} className="jardin-recentes">
            {recentes.map(e => (
              <li key={e.id}>
                <strong>{formatDay(e.date)}</strong> — {titreEntree(e, nomPlante)}
                <span className="muted"> · {nomPlanche(e.plancheId)}</span>
                {e.note && <p className="muted">{e.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
