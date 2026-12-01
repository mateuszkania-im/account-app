import { useApolloClient } from '@apollo/client/react'
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { Button } from '@/components/button'
import { PageHeading } from '@/components/page-heading'
import { LogoutButton } from '@/features/auth/components/logout-button'
import { useText } from '@/lib/i18n/use-text'
import { useSessionData } from '@/lib/session-context'

import styles from './crash.module.scss'

export function CrashRoute() {
  const t = useText()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const client = useApolloClient()
  const session = useSessionData()
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => heading.current?.focus(), [])

  async function retry() {
    await client.clearStore()
    await navigate(pathname, { replace: true })
  }

  return (
    <>
      <PageHeading ref={heading} description={t('crash.hint')}>
        {t('crash.title')}
      </PageHeading>
      <div className={styles.actions}>
        <Button onClick={() => void retry()}>{t('crash.retry')}</Button>
        {session ? <LogoutButton /> : null}
      </div>
    </>
  )
}
