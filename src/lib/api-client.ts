import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client'
import { SetContextLink } from '@apollo/client/link/context'
import { ErrorLink } from '@apollo/client/link/error'

import { toAppError } from './app-error'
import { createFetch } from './fetch'
import { reportError } from './report-error'
import type { Session } from './session'

const TIMEOUT_MS = 15_000

export function createApiClient(session: Session) {
  const context = new SetContextLink(() => {
    const current = session.get()
    return current ? { session: current } : {}
  })

  const errors = new ErrorLink(({ error, operation }) => {
    const { session: usedSession } = operation.getContext()
    const kind = toAppError(error)
    if (usedSession && kind === 'sessionExpired') session.expire(usedSession)
    if (kind === 'unknown') reportError(new Error(`Unexpected ${operation.operationName} error`))
  })

  const fetchWithTimeout = createFetch(TIMEOUT_MS)
  const http = new HttpLink({
    uri: '/graphql',
    fetch: async (...request) => {
      await session.settled()
      return fetchWithTimeout(...request)
    },
  })

  return new ApolloClient({
    link: ApolloLink.from([context, errors, http]),
    cache: new InMemoryCache(),
  })
}
