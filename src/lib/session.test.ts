import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createSession as create } from './session'

const jane = { userId: '1' }
const cookie = (userId: string) => {
  document.cookie = `account_user=${userId}; Path=/`
}
const logOut = vi.fn<() => Promise<void>>()
const reload = vi.fn<() => void>()
const createSession = () => create(logOut, reload)

beforeEach(() => {
  logOut.mockReset().mockResolvedValue()
  reload.mockReset()
})

describe('session', () => {
  it('survives a reload', () => {
    // given
    cookie('1')
    // when
    const reloaded = createSession()
    // then
    expect(reloaded.get()).toEqual(jane)
  })

  it('is gone here and on the server after it ends', () => {
    // given
    cookie('1')
    const session = createSession()
    // when
    session.end()
    // then
    expect(session.get()).toBeNull()
    expect(createSession().get()).toBeNull()
    expect(logOut).toHaveBeenCalledOnce()
  })

  it('ends here even when the server cannot be told', async () => {
    // given
    logOut.mockRejectedValue(new TypeError('Failed to fetch'))
    cookie('1')
    const session = createSession()
    // when
    session.end()
    // then
    await expect(session.settled()).resolves.toBeUndefined()
    expect(createSession().get()).toBeNull()
  })

  it('gives up telling a server that does not answer', async () => {
    // given
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(new Response()))
    cookie('1')
    // when
    create().end()
    vi.unstubAllGlobals()
    // then
    expect(timeout).toHaveBeenCalledWith(15_000)
  })

  it('ends on expiry and remembers why until the next sign in', () => {
    // given
    const session = createSession()
    session.start(jane)
    // when
    session.expire(jane)
    // then
    expect(session.get()).toBeNull()
    expect(session.ending()).toBe('expired')
    // when
    session.start(jane)
    // then
    expect(session.ending()).toBeNull()
  })

  it.each([
    ['1', { userId: '1' }, 0],
    ['2', null, 1],
    ['', null, 0],
  ])('is checked against the cookie %j when the user comes back', (stored, expected, reloads) => {
    // given
    cookie('1')
    const session = createSession()
    cookie(stored)
    // when
    session.revalidate()
    // then
    expect(session.get()).toEqual(expected)
    expect(reload).toHaveBeenCalledTimes(reloads)
    expect(logOut).not.toHaveBeenCalled()
  })

  it('notices a login from another tab when the user comes back', () => {
    // given
    const session = createSession()
    cookie('1')
    // when
    session.revalidate()
    // then
    expect(session.get()).toEqual(jane)
  })

  it('starts once when the cookie is noticed before the answer to the login', () => {
    // given
    const session = createSession()
    const listener = vi.fn<() => void>()
    session.subscribe(listener)
    cookie('1')
    session.revalidate()
    // when
    session.start(jane)
    // then
    expect(session.get()).toEqual(jane)
    expect(listener).toHaveBeenCalledOnce()
  })

  it('leaves alone whoever logged in in another tab since', () => {
    // given
    cookie('1')
    const session = createSession()
    cookie('2')
    // when
    session.end()
    // then
    expect(session.get()).toBeNull()
    expect(createSession().get()).toEqual({ userId: '2' })
    expect(logOut).not.toHaveBeenCalled()
  })
})
