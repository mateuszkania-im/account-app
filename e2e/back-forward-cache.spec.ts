import { once } from 'node:events'
import { createServer } from 'node:http'

import { expect, test } from '@playwright/test'

import { logIn } from './helpers'

test.use({
  channel: 'chromium',
  launchOptions: { ignoreDefaultArgs: ['--disable-back-forward-cache'] },
})

const otherSite = createServer((_, response) => {
  response.setHeader('content-type', 'text/html').end('<h1>Another site</h1>')
})
test.beforeAll(async () => {
  otherSite.listen(0, '127.0.0.1')
  await once(otherSite, 'listening')
})
test.afterAll(() => otherSite.close())

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.addEventListener('pageshow', ({ persisted }) =>
      Reflect.set(window, 'restored', persisted),
    )
  })
  await page.goto('/login')
  await logIn(page)
  await expect(page.getByLabel('First name')).toHaveValue('Jane')
})

test('Back brings back an account that is still logged in', async ({ page }) => {
  // given
  await page.goto('/nope')
  // when
  await page.goBack({ waitUntil: 'commit' })
  // then
  await expect(page.getByLabel('First name')).toHaveValue('Jane')
  expect(await page.evaluate(() => Reflect.get(window, 'restored'))).toBe(true)
})

test('Back does not bring back an account after a visit to another site', async ({ page }) => {
  // given
  const address = otherSite.address()
  if (typeof address !== 'object' || !address) throw new Error('not listening')
  await page.goto(`http://127.0.0.1:${address.port}`)
  await page.goto('/account')
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  // when
  await page.goBack({ waitUntil: 'commit' })
  await expect(page.locator('h1')).toBeVisible()
  await page.goBack({ waitUntil: 'commit' })
  // then
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  expect(await page.evaluate(() => Reflect.get(window, 'restored'))).toBe(true)
  // when
  await page.reload()
  // then
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  await expect(page.getByLabel('First name')).toBeHidden()
})
