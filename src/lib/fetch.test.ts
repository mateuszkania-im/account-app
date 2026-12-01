import { afterEach, describe, expect, it, vi } from 'vitest'

import { NetworkError, createFetch } from './fetch'

const hangUntilAborted = (_: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
  })

afterEach(() => vi.unstubAllGlobals())

describe('createFetch', () => {
  it('wraps a failed connection', async () => {
    // given
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })
    // when
    const request = createFetch(1000)('https://api.test')
    // then
    await expect(request).rejects.toBeInstanceOf(NetworkError)
  })

  it('treats a connection lost halfway through the answer the same way', async () => {
    // given
    const body = new ReadableStream({
      start: (controller) => controller.error(new TypeError('terminated')),
    })
    vi.stubGlobal('fetch', async () => new Response(body))
    // when
    const request = createFetch(1000)('https://api.test')
    // then
    await expect(request).rejects.toBeInstanceOf(NetworkError)
  })

  it('gives up after the timeout', async () => {
    // given
    vi.stubGlobal('fetch', hangUntilAborted)
    const { signal } = new AbortController()
    // when
    const request = createFetch(10)('https://api.test', { signal })
    // then
    await expect(request).rejects.toBeInstanceOf(NetworkError)
  })

  it('lets the caller cancel without reporting a network problem', async () => {
    // given
    vi.stubGlobal('fetch', hangUntilAborted)
    const controller = new AbortController()
    const request = createFetch(1000)('https://api.test', { signal: controller.signal })
    // when
    controller.abort()
    // then
    await expect(request).rejects.toMatchObject({ name: 'AbortError' })
  })
})
