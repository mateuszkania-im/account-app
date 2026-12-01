import { skipToken, useQuery } from '@apollo/client/react'

import { Alert } from '@/components/alert'
import { Button } from '@/components/button'
import { ReadOnlyField } from '@/components/read-only-field'
import { Status } from '@/components/status'
import { toAppError } from '@/lib/app-error'
import { UserDocument } from '@/lib/graphql.generated'
import { useText } from '@/lib/i18n/use-text'
import { useSessionData } from '@/lib/session-context'

import styles from './profile.module.scss'

export function Profile({ onRetry }: { onRetry: () => void }) {
  const t = useText()
  const session = useSessionData()
  const { data, error, loading, refetch } = useQuery(
    UserDocument,
    session ? { variables: { id: session.userId } } : skipToken,
  )
  const user = data?.user

  function retry() {
    onRetry()
    void refetch()
  }

  function problem() {
    if (loading || !session) return null
    if (error) return t(`errors.${toAppError(error)}`)
    return user ? null : t('account.missing')
  }

  function progress() {
    if (loading) return t('account.loading')
    return user ? t('account.loaded') : null
  }

  const message = problem()

  return (
    <>
      <Status>{progress()}</Status>
      <Alert>{message}</Alert>
      {message ? (
        <div className={styles.retry}>
          <Button onClick={retry}>{t('account.retry')}</Button>
        </div>
      ) : (
        <>
          <ReadOnlyField
            loading={loading || !session}
            label={t('account.firstName')}
            value={user?.firstName?.trim() ?? ''}
            empty={t('account.notProvided')}
          />
          <ReadOnlyField
            loading={loading || !session}
            label={t('account.lastName')}
            value={user?.lastName?.trim() ?? ''}
            empty={t('account.notProvided')}
          />
          <p className={styles.hint}>{t('account.hint')}</p>
        </>
      )}
    </>
  )
}
