import { useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, FolderSync, X } from 'lucide-react'
import {
  autoBackupState, canAutoBackup, chooseBackupFolder, onAutoBackup, resumeAutoBackup, stopAutoBackup,
} from '../../autoBackup'
import { formatDateTime } from '../../i18n/format'

/** State of the automatic backup, and a way to run its actions and show their failures. */
function useAutoBackup() {
  const state = useSyncExternalStore(onAutoBackup, autoBackupState)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const run = action => async () => {
    setBusy(true); setFailure('')
    try { await action() } catch (e) { setFailure(e.message) } finally { setBusy(false) }
  }
  return { state, busy, failure, run }
}

function Repair({ state, busy, run }) {
  const { t } = useTranslation()
  const paused = state.status === 'paused'
  return (
    <button className="btn-primary" disabled={busy} onClick={run(paused ? resumeAutoBackup : chooseBackupFolder)}>
      <FolderSync size={14}/> {t(paused ? 'autoBackup.resume' : 'autoBackup.chooseAgain')}
    </button>
  )
}

/** Section of the Backup tab. */
export default function AutoBackup() {
  const { t } = useTranslation()
  const { state, busy, failure, run } = useAutoBackup()
  const { status, folder, savedAt, reason } = state
  const broken = status !== 'off' && status !== 'active'
  return (
    <>
      <h4>{t('autoBackup.title')}</h4>
      {!canAutoBackup() ? <p className="muted small">{t('autoBackup.unsupported')}</p> : (
        <>
          <p className="muted small">{t('autoBackup.intro')}</p>
          <p className="muted small">{t('autoBackup.cloud')}</p>
          <div role="status" className="small">
            {status !== 'off' && (
              <p className={broken ? 'warn-text' : undefined}>
                {t(`autoBackup.${status}`, { folder, reason })}
                {savedAt && <> {t('autoBackup.savedAt', { date: formatDateTime(new Date(savedAt)) })}</>}
              </p>
            )}
          </div>
          <div className="admin-actions auto-backup-actions">
            {status === 'off' && (
              <button className="btn-secondary" disabled={busy} onClick={run(chooseBackupFolder)}>
                <FolderSync size={14}/> {t('autoBackup.choose')}
              </button>
            )}
            {broken && <Repair state={state} busy={busy} run={run} />}
            {status === 'active' && (
              <button className="btn-secondary" disabled={busy} onClick={run(chooseBackupFolder)}>{t('autoBackup.change')}</button>
            )}
            {status !== 'off' && (
              <button className="btn-ghost" disabled={busy} onClick={run(stopAutoBackup)}>{t('autoBackup.stop')}</button>
            )}
          </div>
          {failure && <p className="field-error" role="alert">{t('autoBackup.failure', { reason: failure })}</p>}
        </>
      )}
    </>
  )
}

/** On every page: an automatic backup that has stopped working must not go unnoticed. */
export function AutoBackupNotice() {
  const { t } = useTranslation()
  const { state, busy, failure, run } = useAutoBackup()
  const [hidden, setHidden] = useState('')
  const { status, folder, reason } = state
  if (status === 'off' || status === 'active' || hidden === status) return null
  return (
    <section className="auto-backup-notice" aria-label={t('autoBackup.title')}>
      <p role="status" className="warn-text small">
        <AlertTriangle size={14} aria-hidden="true"/> {failure ? t('autoBackup.failure', { reason: failure }) : t(`autoBackup.${status}`, { folder, reason })}
      </p>
      <Repair state={state} busy={busy} run={run} />
      <button className="btn-ghost" aria-label={t('autoBackup.later')} title={t('autoBackup.later')} onClick={() => setHidden(status)}>
        <X size={14}/>
      </button>
    </section>
  )
}
