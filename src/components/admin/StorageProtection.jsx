import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ShieldCheck } from 'lucide-react'
import { isStorageProtected, protectStorage } from '../../storage'

/** Whether the browser keeps the garden when space runs out, with a button to ask for it. */
export default function StorageProtection() {
  const { t } = useTranslation()
  const [state, setState] = useState(null) // null (unknown) | 'protected' | 'unprotected' | 'refused'
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    let shown = true
    isStorageProtected().then(kept => {
      if (shown && kept !== null) setState(kept ? 'protected' : 'unprotected')
    })
    return () => { shown = false }
  }, [])

  async function ask() {
    setAsking(true)
    setState(await protectStorage() ? 'protected' : 'refused')
    setAsking(false)
  }

  if (!state) return null
  return (
    <>
      <h4>{t('backup.storage.title')}</h4>
      <p className="small" role="status">{t(`backup.storage.${state}`)}</p>
      {state !== 'protected' && (
        <div className="admin-actions">
          <button className="btn-secondary" onClick={ask} disabled={asking}>
            <ShieldCheck size={14}/> {t('backup.storage.ask')}
          </button>
        </div>
      )}
    </>
  )
}
