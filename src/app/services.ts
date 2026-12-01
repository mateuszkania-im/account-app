import { createApiClient } from '@/lib/api-client'
import { createSession } from '@/lib/session'

import { createRouter } from './router'

export type Services = ReturnType<typeof createServices>

export function createServices() {
  const session = createSession()
  return {
    session,
    client: createApiClient(session),
    router: createRouter(session),
  }
}
