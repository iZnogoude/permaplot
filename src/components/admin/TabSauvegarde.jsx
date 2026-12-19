import { useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Download, Upload, AlertTriangle } from 'lucide-react'
import {
  exporterDonnees, importerDonnees, lireFichierSauvegarde, validerSauvegarde,
  nomFichierSauvegarde, resumeSauvegarde, ErreurSauvegarde,
} from '../../db/sauvegarde'
import { formatDateTime } from '../../i18n/format'
import AutoBackup from './AutoBackup'
import StorageProtection from './StorageProtection'

/** Propose au navigateur de télécharger toutes les données dans un fichier JSON. */
async function telechargerSauvegarde() {
  const fichier = await exporterDonnees()
  const blob = new Blob([JSON.stringify(fichier, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomFichierSauvegarde()
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

const total = compte => Object.values(compte).reduce((s, n) => s + n, 0)

// ─── Onglet Sauvegarde (CDC F0.1) ────────────────────────────────────────────
export default function TabSauvegarde({ onImport }) {
  const { t } = useTranslation()
  const inputRef = useRef(null)
  const [fichier, setFichier] = useState(null) // { nomFichier, contenu }
  const [mode, setMode] = useState('fusionner')
  const [confirmer, setConfirmer] = useState(false)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const [bilan, setBilan] = useState('')

  async function exporter() {
    setErreur('')
    try {
      await telechargerSauvegarde()
    } catch (e) {
      setErreur(t('backup.errors.export', { reason: e.message }))
    }
  }

  async function choisirFichier(e) {
    const f = e.target.files?.[0]
    e.target.value = '' // pouvoir rechoisir le même fichier
    setErreur(''); setBilan(''); setConfirmer(false); setFichier(null)
    if (!f) return
    try {
      const contenu = lireFichierSauvegarde(await f.text())
      validerSauvegarde(contenu)
      setFichier({ nomFichier: f.name, contenu })
    } catch (err) {
      setErreur(err instanceof ErreurSauvegarde ? err.message : t('backup.errors.read', { reason: err.message }))
    }
  }

  async function importer() {
    setEnCours(true); setErreur('')
    try {
      const r = await importerDonnees(fichier.contenu, mode)
      const n = total(r.ajoutes), ign = total(r.ignores)
      const added = t('backup.added', { count: n })
      if (mode === 'remplacer') setBilan(t('backup.replaced', { count: n }))
      else if (ign) setBilan(t('backup.mergedSkipped', { added, skipped: t('backup.skipped', { count: ign }) }))
      else setBilan(t('backup.merged', { added }))
      setFichier(null); setConfirmer(false)
      await onImport()
    } catch (err) {
      setErreur(err instanceof ErreurSauvegarde
        ? err.message
        : t('backup.errors.import', { reason: err.message }))
    } finally {
      setEnCours(false)
    }
  }

  const exporteLe = fichier?.contenu.exporteLe ? new Date(fichier.contenu.exporteLe) : null

  return (
    <div className="admin-tab-content">
      <h3>{t('backup.title')}</h3>
      <p className="muted small">
        {t('backup.intro')}
      </p>

      <h4>{t('backup.export')}</h4>
      <div className="admin-actions">
        <button className="btn-primary" onClick={exporter}>
          <Download size={14}/> {t('backup.download')}
        </button>
      </div>

      <h4>{t('backup.import')}</h4>
      <div className="admin-actions">
        <button className="btn-secondary" onClick={() => inputRef.current?.click()} disabled={enCours}>
          <Upload size={14}/> {t('backup.choose')}
        </button>
        <input
          ref={inputRef} type="file" accept=".json,application/json"
          onChange={choisirFichier} hidden aria-label={t('backup.file')}
        />
      </div>

      {fichier && (
        <div className="sauvegarde-import">
          <p>
            <strong>{fichier.nomFichier}</strong>
            {exporteLe && !isNaN(exporteLe) && <> {t('backup.exportedOn', { date: formatDateTime(exporteLe) })}</>}
            <br/><span className="muted small">{resumeSauvegarde(fichier.contenu)}</span>
          </p>

          <fieldset className="sauvegarde-modes">
            <legend>{t('backup.question')}</legend>
            <label>
              <input type="radio" name="mode" value="fusionner" checked={mode === 'fusionner'}
                onChange={() => { setMode('fusionner'); setConfirmer(false) }} />
              <span><Trans i18nKey="backup.merge" components={{ strong: <strong /> }} /></span>
            </label>
            <label>
              <input type="radio" name="mode" value="remplacer" checked={mode === 'remplacer'}
                onChange={() => { setMode('remplacer'); setConfirmer(false) }} />
              <span><Trans i18nKey="backup.replace" components={{ strong: <strong /> }} /></span>
            </label>
          </fieldset>

          {mode === 'fusionner' && (
            <div className="admin-actions">
              <button className="btn-primary" onClick={importer} disabled={enCours}>{t('backup.mergeButton')}</button>
              <button className="btn-ghost" onClick={() => setFichier(null)} disabled={enCours}>{t('common.cancel')}</button>
            </div>
          )}

          {mode === 'remplacer' && !confirmer && (
            <div className="admin-actions">
              <button className="btn-primary" onClick={() => setConfirmer(true)} disabled={enCours}>{t('backup.replaceButton')}</button>
              <button className="btn-ghost" onClick={() => setFichier(null)} disabled={enCours}>{t('common.cancel')}</button>
            </div>
          )}

          {mode === 'remplacer' && confirmer && (
            <div className="sauvegarde-confirmation" role="alertdialog" aria-labelledby="confirmer-remplacement"
              onKeyDown={e => { if (e.key === 'Escape' && !enCours) setConfirmer(false) }}>
              <p id="confirmer-remplacement" className="warn-text">
                <AlertTriangle size={14}/> {t('backup.warning')}
              </p>
              <div className="admin-actions">
                <button className="btn-secondary" onClick={exporter} disabled={enCours}>
                  <Download size={14}/> {t('backup.downloadFirst')}
                </button>
              </div>
              <div className="admin-actions">
                <button className="btn-primary danger" onClick={importer} disabled={enCours}>{t('backup.confirm')}</button>
                <button className="btn-ghost" onClick={() => setConfirmer(false)} disabled={enCours} autoFocus>{t('common.cancel')}</button>
              </div>
            </div>
          )}
        </div>
      )}

      {erreur && <p className="field-error" role="alert">{erreur}</p>}
      {bilan && <p className="info-badge" role="status">{bilan}</p>}

      <AutoBackup />
      <StorageProtection />
    </div>
  )
}
