import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  clearCookies,
  cookies,
  gate,
  jane,
  john,
  requests,
  respondWith,
  server,
  storeSession,
} from '@/testing/backend'
import { email, logIn, logoutButton, password, renderApp } from '@/testing/render-app'

const loginHeading = () => screen.findByRole('heading', { name: 'Log in' })

describe('routes', () => {
  it.each(['/', '/login'])('opens the account from %s when logged in', async (path) => {
    // when
    renderApp({ path, as: jane })
    // then
    expect(await screen.findByDisplayValue('Jane')).toBeVisible()
    expect(window.location.pathname).toBe('/account')
  })

  it.each(['/', '/account'])('asks to log in at %s without a session', async (path) => {
    // when
    renderApp({ path })
    // then
    expect(await loginHeading()).toBeVisible()
    expect(window.location.pathname).toBe('/login')
    expect(requests).toEqual([])
  })

  it('has a way back from an unknown address', async () => {
    // when
    const { user } = renderApp({ path: '/nope' })
    // then
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible()
    // when
    await user.click(screen.getByRole('link', { name: 'Go to the start page' }))
    // then
    expect(await loginHeading()).toBeVisible()
  })
})

describe('titles and focus', () => {
  it('names the account and moves focus to it after logging in', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    // when
    await logIn(user, jane)
    // then
    const heading = await screen.findByRole('heading', { name: 'Your account' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(document.title).toBe('Your account | Account')
  })
})

describe('logging out', () => {
  it('forgets the session and everything loaded with it', async () => {
    // given
    const { user, services } = renderApp({ path: '/login' })
    await logIn(user, jane)
    await screen.findByDisplayValue('Jane')
    // when
    await user.click(await logoutButton())
    // then
    expect(await loginHeading()).toHaveFocus()
    await waitFor(() => expect(services.client.extract()).toEqual({}))
    expect(requests.map(({ operation }) => operation)).toEqual(['Login', 'User'])
    expect(cookies).toEqual(new Map())
    expect(await email()).toHaveValue('')
    expect(await password()).toHaveValue('')
  })

  it('says that it worked until the next attempt to log in', async () => {
    // given
    const { user } = renderApp({ path: '/account', as: jane })
    // when
    await user.click(await logoutButton())
    // then
    expect(await screen.findByText('You have logged out.')).toBeVisible()
    expect(await loginHeading()).toHaveAccessibleDescription('You have logged out.')
    // when
    await logIn(user, { ...jane, password: 'wrong' })
    await screen.findByText('Email or password is incorrect.')
    // then
    expect(screen.queryByText('You have logged out.')).not.toBeInTheDocument()
  })

  it('never shows the previous user to the next one', async () => {
    // given
    const slowJane = gate()
    const slowJohn = gate()
    server.use(
      respondWith({
        async user({ id }: { id: string }) {
          await (id === jane.user.id ? slowJane.opened : slowJohn.opened)
          return id === jane.user.id ? jane.user : john.user
        },
      }),
    )
    const { user } = renderApp({ path: '/account', as: jane })
    await user.click(await logoutButton())
    await logIn(user, john)
    await screen.findByRole('heading', { name: 'Your account' })
    // when
    slowJane.open()
    // then
    await waitFor(() => expect(screen.getByLabelText('First name')).toHaveValue(''))
    // when
    slowJohn.open()
    // then
    expect(await screen.findByDisplayValue('John')).toBeVisible()
    expect(screen.queryByDisplayValue('Jane')).not.toBeInTheDocument()
  })
})

describe('going back from the account', () => {
  async function goBack() {
    const app = renderApp({ path: '/login' })
    await logIn(app.user, jane)
    await screen.findByDisplayValue('Jane')
    act(() => window.history.back())
    const dialog = await screen.findByRole('dialog', { name: 'Do you want to log out?' })
    return { ...app, dialog: within(dialog) }
  }

  it('ends the session once that is confirmed', async () => {
    // given
    const { user, services, dialog } = await goBack()
    // when
    await user.click(dialog.getByRole('button', { name: 'Log out' }))
    // then
    expect(await screen.findByText('You have logged out.')).toBeVisible()
    expect(window.location.pathname).toBe('/login')
    expect(services.session.get()).toBeNull()
    expect(cookies).toEqual(new Map())
  })

  it('changes nothing when it was a mistake', async () => {
    // given
    const { user, services, dialog } = await goBack()
    // when
    await user.click(dialog.getByRole('button', { name: 'Stay logged in' }))
    // then
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByDisplayValue('Jane')).toBeVisible()
    expect(window.location.pathname).toBe('/account')
    expect(services.session.get()).toEqual({ userId: '1' })
  })
})

describe('another tab', () => {
  it.each(['focus', 'pageshow', 'visibilitychange'])(
    'logging out is noticed on %s',
    async (event) => {
      // given
      renderApp({ path: '/account', as: jane })
      await screen.findByDisplayValue('Jane')
      clearCookies()
      // when
      act(() => void document.dispatchEvent(new Event(event, { bubbles: true })))
      // then
      expect(await screen.findByText(/session has ended/)).toBeVisible()
      expect(screen.queryByDisplayValue('Jane')).not.toBeInTheDocument()
    },
  )

  it('logging in is noticed on the login screen', async () => {
    // given
    renderApp({ path: '/login' })
    await loginHeading()
    storeSession(jane)
    // when
    act(() => void window.dispatchEvent(new Event('focus')))
    // then
    expect(await screen.findByDisplayValue('Jane')).toBeVisible()
  })
})

describe('an expired session', () => {
  const expired = { path: '/account', as: { ...jane, token: 'token-expired' } }

  it('leads back to the login with an explanation', async () => {
    // when
    renderApp(expired)
    // then
    expect(await screen.findByText('Your session has ended. Log in to continue.')).toBeVisible()
    expect(await loginHeading()).toHaveAccessibleDescription(
      'Your session has ended. Log in to continue.',
    )
    expect(cookies).toEqual(new Map())
  })

  it('is no longer explained next to a failed login', async () => {
    // given
    const { user } = renderApp(expired)
    await screen.findByText(/session has ended/)
    // when
    await logIn(user, { ...jane, password: 'wrong' })
    await screen.findByText('Email or password is incorrect.')
    // then
    expect(screen.queryByText(/session has ended/)).not.toBeInTheDocument()
  })
})
