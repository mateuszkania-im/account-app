import { createContext, useContext, useSyncExternalStore } from 'react'

import type { Session } from './session'

export const SessionContext = createContext<Session | null>(null)

export function useSession() {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession needs a SessionContext above it')
  return session
}

export function useSessionData() {
  const session = useSession()
  return useSyncExternalStore(session.subscribe, session.get)
}
