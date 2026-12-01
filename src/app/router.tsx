import { createBrowserRouter, replace } from 'react-router'
import type { MiddlewareFunction } from 'react-router'

import type { Session } from '@/lib/session'

import { LastResort } from './last-resort'
import { Layout } from './layout'
import { AccountRoute } from './routes/account'
import { CrashRoute } from './routes/crash'
import { LoginRoute } from './routes/login'
import { NotFoundRoute } from './routes/not-found'

export function createRouter(session: Session) {
  const requireSession: MiddlewareFunction = () => {
    if (!session.get()) throw replace('/login')
  }
  const requireGuest: MiddlewareFunction = () => {
    if (session.get()) throw replace('/account')
  }

  return createBrowserRouter([
    {
      Component: Layout,
      HydrateFallback: () => null,
      ErrorBoundary: LastResort,
      children: [
        {
          ErrorBoundary: CrashRoute,
          children: [
            { index: true, loader: () => replace('/account'), Component: () => null },
            { path: 'login', middleware: [requireGuest], Component: LoginRoute },
            { path: 'account', middleware: [requireSession], Component: AccountRoute },
            { path: '*', Component: NotFoundRoute },
          ],
        },
      ],
    },
  ])
}
