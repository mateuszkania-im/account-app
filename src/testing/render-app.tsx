import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { StrictMode } from 'react'
import { onTestFinished } from 'vitest'

import { App } from '@/app/app'
import { createServices } from '@/app/services'
import type { Services } from '@/app/services'

import { storeSession } from './backend'
import type { jane } from './backend'

type Account = typeof jane

type Options = {
  path?: string
  as?: Account
  prepare?: (services: Services) => void
}

export function renderApp({ path = '/', as: account, prepare }: Options = {}) {
  if (account) {
    storeSession(account)
  }
  window.history.replaceState(null, '', path)
  const services = createServices()
  onTestFinished(() => services.router.dispose())
  prepare?.(services)
  const view = render(
    <StrictMode>
      <App services={services} />
    </StrictMode>,
  )
  return { ...view, services, user: userEvent.setup() }
}

export const email = () => screen.findByLabelText('Email')
export const password = () => screen.findByLabelText('Password')
export const loginButton = () => screen.findByRole('button', { name: 'Log in' })
export const logoutButton = () => screen.findByRole('button', { name: 'Log out' })
export const firstName = () => screen.findByRole('textbox', { name: 'First name' })
export const lastName = () => screen.findByRole('textbox', { name: 'Last name' })

export const alerts = () =>
  screen
    .queryAllByRole('alert')
    .map(({ textContent }) => textContent)
    .join('')

export async function logIn(
  user: ReturnType<typeof userEvent.setup>,
  credentials: Pick<Account, 'email' | 'password'>,
) {
  await user.type(await email(), credentials.email)
  await user.type(await password(), credentials.password)
  await user.click(await loginButton())
}
