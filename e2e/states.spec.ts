import { expect, test } from '@playwright/test'

import { forbidden, user } from './answers'
import { expectNoAxeViolations } from './axe'
import { fakeUser, logIn } from './helpers'

test('keeps the password when the connection is lost', async ({ page }) => {
  // given
  await page.route('**/graphql', (route) => route.abort())
  await page.goto('/login')
  // when
  await logIn(page)
  // then
  await expect(page.getByText('We can’t reach the server.')).toBeVisible()
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('correct-horse')
  await expectNoAxeViolations(page)
})

test('fits large text on a phone', async ({ page }) => {
  // given
  await page.route('**/graphql', () => new Promise(() => {}))
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Deutsch' }).click()
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  // when
  await page.locator('#email').fill('jane@example.com')
  await page.locator('#password').fill('correct-horse')
  await page.locator('[type=submit]').click()
  await page.evaluate(() => void Promise.reject(new Error('unexpected')))
  // then
  await expect(page.getByText(/unerwarteter Fehler/)).toBeVisible()
  const overflow = await page.evaluate(() =>
    Math.max(
      ...[document.documentElement, ...document.querySelectorAll('button, form')].map(
        (element) => element.scrollWidth - element.clientWidth,
      ),
    ),
  )
  expect(overflow).toBe(0)
})

test('starts every screen at the top', async ({ page }) => {
  // given
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/login')
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  await logIn(page)
  await expect(page.getByLabel('First name')).toHaveValue('Jane')
  // when
  await page.getByRole('button', { name: 'Log out' }).click()
  // then
  await expect(page.getByText('You have logged out.')).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('brings an error into view on a low screen', async ({ page }) => {
  // given
  await page.route('**/graphql', (route) => route.abort())
  await page.setViewportSize({ width: 640, height: 280 })
  await page.goto('/login')
  const bottom = () => window.scrollTo(0, document.body.scrollHeight)
  await page.evaluate(bottom)
  // when
  await logIn(page)
  // then
  await expect(page.getByText('We can’t reach the server.')).toBeInViewport({ ratio: 1 })
  // when
  await page.evaluate(bottom)
  await page.evaluate(() => void Promise.reject(new Error('unexpected')))
  // then
  await expect(page.getByText('An unexpected error occurred.')).toBeInViewport({ ratio: 1 })
})

for (const [name, answer, message] of [
  ['a server error', { status: 500, body: '<html>' }, 'Something went wrong on our side.'],
  ['denied access', { json: forbidden }, 'You don’t have access to these details.'],
] as const) {
  test(`recovers from ${name}`, async ({ page }) => {
    // given
    const answers = await fakeUser(page)
    answers.user = answer
    await page.goto('/login')
    // when
    await logIn(page)
    // then
    await expect(page.getByText(message)).toBeVisible()
    await expectNoAxeViolations(page)
    // when
    answers.user = { json: user('Jane', 'Doe') }
    await page.getByRole('button', { name: 'Try again' }).click()
    // then
    await expect(page.getByLabel('First name')).toHaveValue('Jane')
    await expect(page.getByRole('heading', { name: 'Your account' })).toBeFocused()
  })
}

test('recovers from a crashed screen', async ({ page }) => {
  // given
  const answers = await fakeUser(page)
  answers.user = { json: user(42, null) }
  await page.goto('/login')
  // when
  await logIn(page)
  // then
  await expect(page.getByRole('heading', { name: 'couldn’t be displayed' })).toBeFocused()
  await expectNoAxeViolations(page)
  // when
  answers.user = { json: user('Jane', 'Doe') }
  await page.getByRole('button', { name: 'Try again' }).click()
  // then
  await expect(page.getByLabel('First name')).toHaveValue('Jane')
})

test('remembers German and translates what is on screen', async ({ page }) => {
  // given
  await page.goto('/login')
  // when
  await logIn(page, 'wrong')
  // then
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible()
  // when
  await page.getByRole('button', { name: 'Deutsch' }).click()
  // then
  await expect(page.getByText('E-Mail-Adresse oder Passwort ist falsch.')).toBeVisible()
  await expectNoAxeViolations(page)
  // when
  await page.reload()
  // then
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
})
