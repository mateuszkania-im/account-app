type SessionEnding = 'loggedOut' | 'expired'
export type SessionData = { userId: string }
export type Session = ReturnType<typeof createSession>

const logOutOnServer = async () => {
  await fetch('/logout', { method: 'POST', keepalive: true, signal: AbortSignal.timeout(15_000) })
}

const reloadPage = () => window.location.reload()

export function createSession(logOut = logOutOnServer, reload = reloadPage) {
  const listeners = new Set<() => void>()
  let current = read()
  let ending: SessionEnding | null = null
  let loggedOut = Promise.resolve()

  function change(next: SessionData | null, nextEnding: SessionEnding | null = null) {
    const previous = current
    current = next
    ending = nextEnding
    if (!next && previous && read()?.userId === previous.userId) {
      document.cookie = 'account_user=; Path=/; SameSite=Strict; Max-Age=0'
      loggedOut = logOut().catch(() => {})
    }
    for (const listener of listeners) listener()
  }

  return {
    get: () => current,
    ending: () => ending,
    start: (data: SessionData) => {
      if (current?.userId !== data.userId) change(data)
    },
    end: () => change(null, 'loggedOut'),
    expire: (session: SessionData) => {
      if (current === session) change(null, 'expired')
    },
    revalidate: () => {
      const stored = read()
      if (stored?.userId === current?.userId) return
      if (!current) {
        change(stored)
        return
      }
      change(null, 'expired')
      if (stored) reload()
    },
    settled: () => loggedOut,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

function read(): SessionData | null {
  const [, userId] = /(?:^|; )account_user=([\w-]+)/.exec(document.cookie) ?? []
  return userId ? { userId } : null
}
