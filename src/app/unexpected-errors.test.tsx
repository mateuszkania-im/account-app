import { act, fireEvent, screen } from '@testing-library/react'
import { HttpResponse, http } from 'msw/http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { API, jane, respondWith, server, strapiError } from '@/testing/backend'
import { logIn, renderApp } from '@/testing/render-app'

const UNEXPECTED = 'An unexpected error occurred. If something doesn’t work, reload the page.'

let failure: Error
const boom = (): never => {
  throw failure
}

const rejectUnhandled = (reason: unknown) =>
  act(() => fireEvent(window, Object.assign(new Event('unhandledrejection'), { reason })))

beforeEach(() => {
  failure = new Error('boom')
  vi.mocked(console.error).mockImplementation(() => {})
})
afterEach(() => {
  vi.mocked(console.error).mockClear()
})

describe('a screen that crashes', () => {
  it('shows an error page without technical details', async () => {
    // when
    renderApp({
      path: '/account',
      as: jane,
      prepare: ({ client }) => vi.spyOn(client, 'watchQuery').mockImplementation(boom),
    })
    // then
    expect(
      await screen.findByRole('heading', { name: 'This page couldn’t be displayed' }),
    ).toBeVisible()
    expect(screen.queryByText(/boom/)).not.toBeInTheDocument()
    expect(console.error).toHaveBeenCalledWith(failure)
    expect(screen.getByRole('button', { name: 'Deutsch' })).toBeVisible()
  })

  it('can be tried again', async () => {
    // given
    let broken = true
    const { user } = renderApp({
      path: '/account',
      as: jane,
      prepare: ({ client }) => {
        const original = client.watchQuery.bind(client)
        vi.spyOn(client, 'watchQuery').mockImplementation((options) =>
          broken ? boom() : original(options),
        )
      },
    })
    const retry = await screen.findByRole('button', { name: 'Try again' })
    broken = false
    // when
    await user.click(retry)
    // then
    expect(await screen.findByDisplayValue('Jane')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Your account' })).toHaveFocus()
  })

  it('has a last resort when the app itself cannot start', async () => {
    // when
    renderApp({ prepare: ({ router }) => Reflect.set(router, 'subscribe', boom) })
    // then
    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Reload / Neu laden' })).toBeVisible()
    expect(console.error).toHaveBeenCalledWith(failure)
  })
})

it('marks the language of everything in the last resort, whichever one the page is in', async () => {
  // given
  localStorage.setItem('language', 'de')
  // when
  renderApp({ prepare: ({ router }) => Reflect.set(router, 'subscribe', boom) })
  // then
  const heading = await screen.findByRole('heading', { name: 'Something went wrong' })
  const languageOf = (text: RegExp) => screen.getByText(text).closest('[lang]')
  expect(heading.closest('[lang]')).toHaveAttribute('lang', 'en')
  expect(languageOf(/^Reload/)).toHaveAttribute('lang', 'en')
  expect(languageOf(/Neu laden$/)).toHaveAttribute('lang', 'de')
})

describe('an error nobody handled', () => {
  it.each([
    [
      'in an event handler',
      () => fireEvent(window, new ErrorEvent('error', { error: new Error('x') })),
    ],
    ['in a promise', () => rejectUnhandled(new Error('x'))],
  ])('%s shows a message that can be closed', async (_, fail) => {
    // given
    const { user } = renderApp({ path: '/login' })
    await screen.findByRole('heading', { name: 'Log in' })
    // when
    act(() => void fail())
    // then
    expect(await screen.findByText(UNEXPECTED)).toBeVisible()
    expect(console.error).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeVisible()
    // when
    await user.click(screen.getByRole('button', { name: 'Close' }))
    // then
    expect(screen.queryByText(UNEXPECTED)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Log in' })).toHaveFocus()
  })

  it('is announced again when it happens again', async () => {
    // given
    renderApp({ path: '/login' })
    await screen.findByRole('heading', { name: 'Log in' })
    await rejectUnhandled(new Error('first'))
    const first = await screen.findByText(UNEXPECTED)
    const close = screen.getByRole('button', { name: 'Close' })
    close.focus()
    // when
    await rejectUnhandled(new Error('second'))
    // then
    expect(await screen.findByText(UNEXPECTED)).not.toBe(first)
    expect(close).toHaveFocus()
  })

  it('ignores cancelled requests', async () => {
    // given
    renderApp({ path: '/login' })
    await screen.findByRole('heading', { name: 'Log in' })
    // when
    void rejectUnhandled(new DOMException('cancelled', 'AbortError'))
    // then
    expect(screen.queryByText(UNEXPECTED)).not.toBeInTheDocument()
    expect(console.error).not.toHaveBeenCalled()
  })
})

it('reports an API error it does not know without any personal data', async () => {
  // given
  server.use(
    respondWith({
      login() {
        throw strapiError.messageId('Auth.form.error.new')
      },
    }),
  )
  const { user } = renderApp({ path: '/login' })
  // when
  await logIn(user, jane)
  await screen.findByText('Something went wrong on our side. Try again.')
  // then
  expect(console.error).toHaveBeenCalledOnce()
  const logged = vi.mocked(console.error).mock.calls.flat().map(String).join(' ')
  expect(logged).toContain('Login')
  expect(logged).not.toContain(jane.email)
  expect(logged).not.toContain(jane.password)
})

it('reports a login answer without a user', async () => {
  // given
  server.use(http.post(API, () => HttpResponse.json({ data: { login: null } })))
  const { user, services } = renderApp({ path: '/login' })
  // when
  await logIn(user, jane)
  await screen.findByText('Something went wrong on our side. Try again.')
  // then
  expect(services.session.get()).toBeNull()
  expect(console.error).toHaveBeenCalledWith(new Error('The login answer is incomplete'))
})
