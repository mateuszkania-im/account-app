import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { jane } from '@/testing/backend'
import { alerts, logIn, renderApp } from '@/testing/render-app'

const browserPrefers = (...languages: string[]) =>
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages)

const germanButton = () => screen.findByRole('button', { name: 'Deutsch' })
const germanHeading = () => screen.findByRole('heading', { name: 'Anmelden' })
const englishHeading = () => screen.findByRole('heading', { name: 'Log in' })

describe('language', () => {
  it.each([
    [['de-AT', 'en'], germanHeading, 'de'],
    [['pl'], englishHeading, 'en'],
  ])('follows the browser setting %j', async (languages, heading, lang) => {
    // given
    browserPrefers(...languages)
    // when
    renderApp({ path: '/login' })
    // then
    expect(await heading()).toBeVisible()
    expect(document.documentElement).toHaveAttribute('lang', lang)
    expect(localStorage).toHaveLength(0)
  })

  it('can be switched, including the title and the page language', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    // when
    await user.click(await germanButton())
    // then
    expect(await germanHeading()).toBeVisible()
    expect(document.documentElement).toHaveAttribute('lang', 'de')
    expect(document.title).toBe('Anmelden | Konto')
    expect(await germanButton()).toHaveAttribute('aria-pressed', 'true')
  })

  it('translates a failed login that is already on screen', async () => {
    // given
    const { user } = renderApp({ path: '/login' })
    await logIn(user, { ...jane, password: 'wrong' })
    await screen.findByText('Email or password is incorrect.')
    // when
    await user.click(await germanButton())
    // then
    await waitFor(() => expect(alerts()).toMatch('E-Mail-Adresse oder Passwort ist falsch.'))
  })

  it('is remembered after a reload', async () => {
    // given
    const { user, unmount } = renderApp({ path: '/login' })
    await user.click(await germanButton())
    // when
    unmount()
    renderApp({ path: '/login' })
    // then
    expect(await germanHeading()).toBeVisible()
  })

  it('can be switched when the browser refuses to store anything', async () => {
    // given
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    const { user } = renderApp({ path: '/login' })
    // when
    await user.click(await germanButton())
    // then
    expect(await germanHeading()).toBeVisible()
  })
})
