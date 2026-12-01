import { expect, test } from '@playwright/test'

import { user } from './answers'
import { logIn } from './helpers'

test('a login as somebody else in another tab shows that person here', async ({
  page,
  context,
}) => {
  // given
  await page.goto('/login')
  await logIn(page)
  await expect(page.getByLabel('First name')).toHaveValue('Jane')
  await page.route('**/graphql', (route) => route.fulfill({ json: user('John', 'Smith') }))
  await context.addCookies([{ name: 'account_user', value: '2', url: page.url() }])
  // when
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  // then
  await expect(page.getByLabel('First name')).toHaveValue('John')
  await expect(page).toHaveURL('/account')
})
