export class NetworkError extends Error {
  override name = 'NetworkError'
}

export function createFetch(timeoutMs: number): typeof fetch {
  return async (input, init) => {
    const timeout = AbortSignal.timeout(timeoutMs)
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
    try {
      const response = await fetch(input, { ...init, signal })
      const body = await response.text()
      const { status, statusText, headers } = response
      return new Response(body || null, { status, statusText, headers })
    } catch (cause) {
      if (init?.signal?.aborted) throw cause
      throw new NetworkError('The request did not reach the server', { cause })
    }
  }
}
