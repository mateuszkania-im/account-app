import { useRef } from 'react'
import { NavigationType, matchPath, useBlocker } from 'react-router'

import { PageHeading } from '@/components/page-heading'
import { Profile } from '@/features/account/components/profile'
import { LogoutButton } from '@/features/auth/components/logout-button'
import { LogoutDialog } from '@/features/auth/components/logout-dialog'
import { useText } from '@/lib/i18n/use-text'
import { useSession } from '@/lib/session-context'

export function AccountRoute() {
  const t = useText()
  const session = useSession()
  const heading = useRef<HTMLHeadingElement>(null)
  const goingBack = useBlocker(
    ({ historyAction, nextLocation }) =>
      historyAction === NavigationType.Pop && matchPath('/login', nextLocation.pathname) !== null,
  )

  return (
    <>
      <PageHeading ref={heading}>{t('account.title')}</PageHeading>
      <Profile onRetry={() => heading.current?.focus()} />
      <LogoutButton />
      {goingBack.state === 'blocked' ? (
        <LogoutDialog onStay={goingBack.reset} onLogOut={session.end} />
      ) : null}
    </>
  )
}
