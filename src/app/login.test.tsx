import { act, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import {
  cookies,
  gate,
  jane,
  loseConnection,
  requests,
  respondWith,
  server,
  strapiError,
} from '@/testing/backend'
import {
  alerts,
  email,
  lastName,
  logIn,
  loginButton,
  password,
  renderApp,
} from '@/testing/render-app'

const wrongPassword = { email: jane.email, password: 'wrong' }
const logins = () => requests.filter(({ operation }) => operation === 'Login')

it('tells browsers and screen readers what the fields are for', async () => {
  // when
  renderApp({ path: '/login' })
  // then
  expect(await screen.findByRole('form', { name: 'Log in' })).toContainElement(await email())
  expect(await email()).toBeRequired()
  expect(await email()).toHaveAttribute('type', 'email')
  expect(await email()).toHaveAttribute('autocomplete', 'username')
  expect(await email()).toHaveAttribute('autocapitalize', 'none')
  expect(await email()).toHaveAttribute('spellcheck', 'false')
  expect(await password()).toBeRequired()
  expect(await password()).toHaveAttribute('type', 'password')
  expect(await password()).toHaveAttribute('autocomplete', 'current-password')
})

it('shows the password on request and hides it again', async () => {
  // given
  const { user } = renderApp({ path: '/login' })
  await user.type(await password(), 'secret')
  const toggle = screen.getByRole('button', { name: 'Show password' })
  // when
  await user.click(toggle)
  // then
  expect(await password()).toHaveAttribute('type', 'text')
  expect(await password()).toHaveValue('secret')
  expect(toggle).toHaveAttribute('aria-pressed', 'true')
  // when
  await user.click(toggle)
  // then
  expect(await password()).toHaveAttribute('type', 'password')
  expect(toggle).toHaveAttribute('aria-pressed', 'false')
})

describe('validation', () => {
  it('stays quiet until the button is clicked', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    // when
    await user.type(await email(), 'nope')
    await user.clear(await email())
    await user.click(await password())
    await user.tab()
    // then
    expect(await email()).not.toHaveAccessibleDescription()
    expect(await password()).not.toHaveAccessibleDescription()
  })

  it('asks for both fields and sends nothing', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    // when
    await user.click(await loginButton())
    // then
    await waitFor(async () =>
      expect(await email()).toHaveAccessibleDescription('Enter your email address.'),
    )
    expect(await email()).toBeInvalid()
    expect(await email()).toHaveFocus()
    expect(await password()).toBeInvalid()
    expect(await password()).toHaveAccessibleDescription('Enter your password.')
    expect(requests).toEqual([])
  })

  it('asks for a real email address', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    // when
    await logIn(user, { email: 'jane', password: 'x' })
    // then
    await waitFor(async () =>
      expect(await email()).toHaveAccessibleDescription(
        'Enter an email address like name@example.com.',
      ),
    )
    expect(await password()).toBeValid()
    expect(requests).toEqual([])
  })

  it('drops the error of an empty field as soon as something is typed', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    await user.click(await loginButton())
    await waitFor(async () => expect(await email()).toBeInvalid())
    // when
    await user.type(await email(), 'jane')
    await user.type(await password(), 'x')
    // then
    expect(await email()).not.toHaveAccessibleDescription()
    expect(await password()).not.toHaveAccessibleDescription()
  })

  it('keeps the format error until the address is valid', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    await logIn(user, { email: 'jane', password: 'x' })
    await waitFor(async () => expect(await email()).toBeInvalid())
    // when
    await user.type(await email(), '@example')
    // then
    expect(await email()).toHaveAccessibleDescription(
      'Enter an email address like name@example.com.',
    )
    // when
    await user.type(await email(), '.com')
    // then
    expect(await email()).toBeValid()
  })
})

describe('logging in', () => {
  it('opens the account with the name of the user', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    // when
    await logIn(user, jane)
    // then
    expect(await screen.findByDisplayValue('Jane')).toBeVisible()
    expect(await lastName()).toHaveValue('Doe')
    expect(window.location.pathname).toBe('/account')
  })

  it('keeps the answer to the login out of the cache and the token out of reach', async () => {
    // given
    const { user, services } = renderApp({ path: '/login' })
    // when
    await logIn(user, jane)
    await screen.findByDisplayValue('Jane')
    // then
    expect(JSON.stringify(services.client.extract())).not.toMatch(/UsersPermissionsMe|token-jane/)
    expect(document.cookie).not.toContain('token-jane')
    expect(cookies.get('account_session')).toBe('1.token-jane')
  })

  it('sends the password exactly as typed', async () => {
    // given
    let received: unknown
    server.use(
      respondWith({
        login({ input }: { input: { password: string } }) {
          received = input.password
          throw strapiError.messageId('Auth.form.error.invalid')
        },
      }),
    )
    const { user } = renderApp({ path: '/login' })
    // when
    await logIn(user, { email: jane.email, password: ' spaced ' })
    await screen.findByText('Email or password is incorrect.')
    // then
    expect(received).toBe(' spaced ')
  })

  it('sends one request however often the form is submitted', async () => {
    // given
    const { opened, open } = gate()
    server.use(
      respondWith({
        async login() {
          await opened
          throw strapiError.messageId('Auth.form.error.invalid')
        },
      }),
    )
    const { user } = renderApp({ path: '/login' })
    await user.type(await email(), jane.email)
    await user.type(await password(), 'wrong')
    const form = (await loginButton()).closest('form')
    // when
    act(() => {
      form?.requestSubmit()
      form?.requestSubmit()
    })
    await user.type(await password(), '{Enter}')
    // then
    const busy = await screen.findByRole('button', { name: 'Logging in…' })
    expect(busy).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Logging in…')
    // when
    await user.click(busy)
    open()
    await screen.findByText('Email or password is incorrect.')
    // then
    expect(logins()).toHaveLength(1)
  })

  it('does not log in twice while the account is about to open', async () => {
    // given
    const { user, services } = renderApp({
      path: '/login',
      prepare: ({ router }) => vi.spyOn(router, 'navigate').mockReturnValue(new Promise(() => {})),
    })
    await logIn(user, jane)
    await waitFor(() => expect(services.session.get()).not.toBeNull())
    // when
    await user.click(await loginButton())
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    // then
    expect(logins()).toHaveLength(1)
  })
})

describe('while the answer is on its way', () => {
  it('leaves the fields alone when they have been changed since', async () => {
    // given
    const { opened, open } = gate()
    server.use(
      respondWith({
        async login() {
          await opened
          throw strapiError.messageId('Auth.form.error.invalid')
        },
      }),
    )
    const { user } = renderApp({ path: '/login' })
    await logIn(user, wrongPassword)
    // when
    await user.clear(await email())
    await user.type(await email(), 'other@example.com')
    open()
    // then
    await waitFor(() => expect(alerts()).toMatch('Email or password is incorrect.'))
    expect(await email()).toHaveFocus()
    expect(await password()).toHaveValue('wrong')
  })

  it('forgets the attempt when the form is left', async () => {
    // given
    const { opened, open } = gate()
    const answered = gate()
    server.use(
      respondWith({
        async login() {
          await opened
          answered.open()
          return { jwt: jane.token, user: { id: '1', username: 'jane', email: jane.email } }
        },
      }),
    )
    const { user, services } = renderApp({ path: '/login' })
    await logIn(user, jane)
    // when
    await act(() => services.router.navigate('/elsewhere'))
    open()
    await answered.opened
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    // then
    expect(services.session.get()).toBeNull()
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  })
})

describe('when the server says no', () => {
  it('does not talk about a session when the login gets a 401', async () => {
    // given
    server.use(
      respondWith({
        login() {
          throw strapiError.status(401, 'No')
        },
      }),
    )
    const { user, services } = renderApp({ path: '/login' })
    // when
    await logIn(user, jane)
    // then
    await waitFor(() => expect(alerts()).toBe('Something went wrong on our side. Try again.'))
    expect(services.session.ending()).toBeNull()
  })

  it('explains wrong credentials and lets the user retype the password', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    // when
    await logIn(user, wrongPassword)
    // then
    await waitFor(() => expect(alerts()).toMatch('Email or password is incorrect.'))
    expect(screen.queryByText(/bad request/i)).not.toBeInTheDocument()
    expect(await email()).toHaveValue(jane.email)
    expect(await email()).toBeValid()
    expect(await password()).toHaveValue('')
    expect(await password()).toBeValid()
    expect(await password()).toHaveFocus()
    expect(cookies).toEqual(new Map())
  })

  it('does not keep an old failure next to a new validation error', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    await logIn(user, wrongPassword)
    await screen.findByText('Email or password is incorrect.')
    // when
    await user.keyboard('{Enter}')
    // then
    expect(await screen.findByText('Enter your password.')).toBeVisible()
    expect(alerts()).toBe('')
  })

  it('does not blame the password when the connection is down', async () => {
    // given
    server.use(loseConnection())
    const { user } = renderApp({ path: '/login' })
    // when
    await logIn(user, jane)
    // then
    await waitFor(() =>
      expect(alerts()).toMatch('We can’t reach the server. Check your connection and try again.'),
    )
    expect(await password()).toHaveValue(jane.password)
    // when
    server.resetHandlers()
    await user.click(await loginButton())
    // then
    expect(await screen.findByDisplayValue('Jane')).toBeVisible()
  })
})
