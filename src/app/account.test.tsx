import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  gate,
  jane,
  loseConnection,
  respondWithHtml,
  respondWith,
  server,
  strapiError,
} from '@/testing/backend'
import { alerts, firstName, lastName, logoutButton, renderApp } from '@/testing/render-app'

const signedIn = { path: '/account', as: jane }

describe('account', () => {
  it('shows both names in fields that cannot be edited', async () => {
    // given
    const { user } = renderApp(signedIn)
    await screen.findByDisplayValue('Jane')
    // when
    await user.type(await firstName(), 'x')
    await user.type(await lastName(), 'x')
    // then
    expect(await firstName()).toHaveValue('Jane')
    expect(await firstName()).toHaveAttribute('readonly')
    expect(await firstName()).toHaveAttribute('aria-busy', 'false')
    expect(await lastName()).toHaveValue('Doe')
    expect(await lastName()).toHaveAttribute('readonly')
    expect(screen.getByText(/can’t be changed here/)).toBeVisible()
  })

  it('says when the names have arrived', async () => {
    // when
    renderApp(signedIn)
    await screen.findByDisplayValue('Jane')
    // then
    expect(screen.getByRole('status')).toHaveTextContent('Your details are loaded.')
  })

  it('can be left while the names are still loading', async () => {
    // given
    const { opened, open } = gate()
    server.use(
      respondWith({
        async user() {
          await opened
          return jane.user
        },
      }),
    )
    const { user } = renderApp(signedIn)
    expect(await screen.findByRole('status')).toHaveTextContent('Loading your details')
    expect(await firstName()).toHaveAttribute('aria-busy', 'true')
    // when
    await user.click(await logoutButton())
    open()
    // then
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeVisible()
  })

  it('says so when a name is missing', async () => {
    // given
    server.use(respondWith({ user: () => ({ id: '1', firstName: null, lastName: ' ' }) }))
    // when
    renderApp(signedIn)
    // then
    expect(await screen.findAllByDisplayValue('Not provided')).toHaveLength(2)
  })

  it('offers another try when there is no such user', async () => {
    // given
    server.use(respondWith({ user: () => null }))
    // when
    const { user } = renderApp(signedIn)
    // then
    await waitFor(() => expect(alerts()).toMatch('We couldn’t find your details.'))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    // when
    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    // then
    expect(await screen.findByDisplayValue('Jane')).toBeVisible()
  })

  it.each([
    ['a server error', respondWithHtml(500), /went wrong on our side/],
    ['a lost connection', loseConnection(), /can’t reach the server/],
  ])('recovers from %s', async (_, response, message) => {
    // given
    server.use(response)
    // when
    const { user } = renderApp(signedIn)
    // then
    await waitFor(() => expect(alerts()).toMatch(message))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    // when
    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    // then
    expect(await screen.findByDisplayValue('Jane')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Your account' })).toHaveFocus()
  })

  it('stays logged in when access is denied', async () => {
    // given
    server.use(
      respondWith({
        user() {
          throw strapiError.status(403, 'Forbidden')
        },
      }),
    )
    // when
    const { user } = renderApp(signedIn)
    // then
    await waitFor(() => expect(alerts()).toMatch('You don’t have access to these details.'))
    expect(screen.queryByText(/can’t be changed here/)).not.toBeInTheDocument()
    expect(window.location.pathname).toBe('/account')
    // when
    await user.click(await logoutButton())
    // then
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeVisible()
  })
})
