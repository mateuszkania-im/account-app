import { useId, useLayoutEffect, useRef } from 'react'

import { Button } from '@/components/button'
import { useText } from '@/lib/i18n/use-text'

import styles from './logout-dialog.module.scss'

type LogoutDialogProps = { onStay: () => void; onLogOut: () => void }

export function LogoutDialog({ onStay, onLogOut }: LogoutDialogProps) {
  const t = useText()
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={(event) => {
        event.preventDefault()
        onStay()
      }}
    >
      <h2 id={`${id}-title`}>{t('logoutDialog.title')}</h2>
      <p id={`${id}-text`}>{t('logoutDialog.text')}</p>
      <div className={styles.actions}>
        <Button onClick={onStay}>{t('logoutDialog.stay')}</Button>
        <Button variant="secondary" onClick={onLogOut}>
          {t('account.logout')}
        </Button>
      </div>
    </dialog>
  )
}
