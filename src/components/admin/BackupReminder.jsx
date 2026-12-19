import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Download, X } from 'lucide-react'
import { backupReminder, downloadBackup, onBackupReminder, snoozeReminder } from '../../backupReminder'
import { onAutoBackup } from '../../autoBackup'

/** On every page: the garden has changed and has not been backed up for a week. */
export default function BackupReminder() {
  const { t } = useTranslation()
  const [reminder, setReminder] = useState(null)
  const [failure, setFailure] = useState('')

  useEffect(() => {
    let shown = true
    const check = () => backupReminder().then(r => { if (shown) setReminder(r) }, () => {})
    // An installed app can stay open for days: check again when it comes back on screen
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    check()
    const stop = [onBackupReminder(check), onAutoBackup(check)]
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      shown = false
      stop.forEach(f => f())
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  async function download() {
    setFailure('')
    try { await downloadBackup() } catch (e) { setFailure(e.message) }
  }

  if (!reminder) return null
  const { days } = reminder
  return (
    <section className="app-notice" aria-label={t('backupReminder.title')}>
      <p role="status" className="warn-text small">
        <AlertTriangle size={14} aria-hidden="true"/>{' '}
        {failure ? t('backup.errors.export', { reason: failure })
          : days === null ? t('backupReminder.never') : t('backupReminder.last', { count: days })}
      </p>
      <button className="btn-primary" onClick={download}>
        <Download size={14}/> {t('backup.download')}
      </button>
      <button className="btn-ghost" aria-label={t('backupReminder.later')} title={t('backupReminder.later')} onClick={() => snoozeReminder()}>
        <X size={14}/>
      </button>
    </section>
  )
}
