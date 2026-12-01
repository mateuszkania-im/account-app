import type { HttpLink } from '@apollo/client'

import type { SessionData } from './session'

declare module '@apollo/client' {
  interface DefaultContext extends HttpLink.ContextOptions {
    session?: SessionData
  }
}
