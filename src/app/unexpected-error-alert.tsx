import { useEffect, useState } from 'react'

import { Button } from '@/components/button'
import { toAppError } from '@/lib/app-error'
import { useText } from '@/lib/i18n/use-text'
import { reportError } from '@/lib/report-error'
import { scrollIntoView } from '@/lib/scroll-into-view'

import styles from './unexpected-error-alert.module.scss'

export function UnexpectedErrorAlert({ onClose }: { onClose: () => void }) {
  const t = useText()
  const [count, setCount] = useState(0)

  useEffect(() => {
    function show(error: unknown) {
      if (toAppError(error) === 'aborted') return
      reportError(error)
      setCount((previous) => previous + 1)
    }
    const onError = (event: ErrorEvent) => {
      if (event.error) show(event.error)
    }
    const onRejection = (event: PromiseRejectionEvent) => show(event.reason)

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [])

  function close() {
    setCount(0)
    onClose()
  }

  return (
    <div role="alert">
      {count > 0 ? (
        <div className={styles.box}>
          <p key={count} ref={scrollIntoView}>
            {t('unexpected.message')}
          </p>
          <div className={styles.actions}>
            <Button onClick={() => window.location.reload()}>{t('unexpected.reload')}</Button>
            <Button variant="secondary" onClick={close}>
              {t('unexpected.close')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
