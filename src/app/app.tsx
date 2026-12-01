import { ApolloProvider } from '@apollo/client/react'
import { useEffect } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { RouterProvider } from 'react-router/dom'

import { LanguageProvider } from '@/lib/i18n/language-provider'
import { reportError } from '@/lib/report-error'
import { SessionContext } from '@/lib/session-context'

import { LastResort } from './last-resort'
import type { Services } from './services'

export function App({ services }: { services: Services }) {
  const { session, client, router } = services

  useEffect(() => {
    async function followSession() {
      if (session.get()) {
        await router.navigate('/account')
        return
      }
      await router.navigate('/login', { replace: true })
      await client.clearStore()
    }
    return session.subscribe(() => void followSession())
  }, [session, client, router])

  useEffect(() => {
    const events = ['focus', 'pageshow', 'visibilitychange']
    for (const event of events) window.addEventListener(event, session.revalidate)
    return () => {
      for (const event of events) window.removeEventListener(event, session.revalidate)
    }
  }, [session])

  return (
    <ErrorBoundary FallbackComponent={LastResort} onError={reportError}>
      <SessionContext value={session}>
        <LanguageProvider>
          <ApolloProvider client={client}>
            <RouterProvider router={router} onError={reportError} />
          </ApolloProvider>
        </LanguageProvider>
      </SessionContext>
    </ErrorBoundary>
  )
}
