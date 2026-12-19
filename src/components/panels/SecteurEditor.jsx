import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Wind, Trash2, Save } from 'lucide-react'
import { db } from '../../db/database'
import { BORNES, lireChamps } from '../../saisie'
import { DIRECTIONS, RAYON_DEFAUT_M, nomSecteur, decrireSecteur } from '../../zones'

// Champ et clé de son libellé
const CHAMPS = {
  vent: [['direction', 'sectors.windFrom']],
  ruissellement: [['direction', 'sectors.waterTo']],
  soleil: [['lever', 'sectors.sunrise'], ['coucher', 'sectors.sunset']],
  gel: [],
}

// Éditeur d'un secteur observé sur le terrain (F2.6)
export default function SecteurEditor({ obj, onSave, onDelete }) {
  const { t } = useTranslation()
  const [caps, setCaps] = useState({ direction: obj.direction ?? '', lever: obj.lever ?? '', coucher: obj.coucher ?? '' })
  const [rayon, setRayon] = useState(obj.rayonM ?? RAYON_DEFAUT_M)
  const [erreur, setErreur] = useState('')
  const champs = CHAMPS[obj.type] ?? []

  async function save() {
    const r = lireChamps({ rayonM: { texte: rayon, borne: BORNES.rayonSecteurM } })
    if (!r.ok) { setErreur(r.message); return }
    setErreur('')
    const choisis = Object.fromEntries(champs.map(([nom]) => [nom, caps[nom] === '' ? null : Number(caps[nom])]))
    await db.secteurs.update(obj.id, { ...choisis, ...r.valeurs })
    onSave()
  }

  return (
    <div className="obj-editor">
      <div className="obj-editor-header">
        <Wind size={14} aria-hidden="true"/>
        <span className="obj-name-input-static">{nomSecteur(obj)}</span>
        <button className="btn-icon danger" onClick={onDelete} aria-label={t('panel.delete')} title={t('panel.delete')}><Trash2 size={13} aria-hidden="true"/></button>
      </div>
      <div className="editor-fields">
        <p className="editor-hint">{t('sectors.hint', { description: decrireSecteur(obj) })}</p>
        {champs.map(([nom, libelle]) => (
          <label key={nom}>{t(libelle)}
            <select value={caps[nom]} onChange={e => setCaps(c => ({ ...c, [nom]: e.target.value }))}>
              <option value="">{t('sectors.notSet')}</option>
              {DIRECTIONS.map(d => <option key={d.cap} value={d.cap}>{d.libelle}</option>)}
            </select>
          </label>
        ))}
        <label>{obj.type === 'gel' ? t('sectors.frostRadius') : t('sectors.size')}
          <input type="number" step="0.5" value={rayon} onChange={e => setRayon(e.target.value)}/>
        </label>
      </div>
      {erreur && <p className="field-error">{erreur}</p>}
      <button className="btn-primary small" onClick={save}><Save size={13}/> {t('common.save')}</button>
    </div>
  )
}
