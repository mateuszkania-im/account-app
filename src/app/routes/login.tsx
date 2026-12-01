import { useId, useState } from 'react'

import { PageHeading } from '@/components/page-heading'
import { LoginForm } from '@/features/auth/components/login-form'
import { useText } from '@/lib/i18n/use-text'
import { useSession } from '@/lib/session-context'

import styles from './login.module.scss'

export function LoginRoute() {
  const t = useText()
  const session = useSession()
  const noticeId = useId()
  const [ending, setEnding] = useState(session.ending)

  return (
    <>
      <PageHeading
        description={ending === 'expired' ? t('errors.sessionExpired') : undefined}
        describedBy={ending === 'loggedOut' ? noticeId : undefined}
      >
        {t('login.title')}
      </PageHeading>
      <LoginForm onSend={() => setEnding(null)} />
      {ending === 'loggedOut' ? (
        <div className={styles.below}>
          <p id={noticeId} className={styles.notice}>
            {t('login.loggedOut')}
          </p>
        </div>
      ) : null}
    </>
  )
}
