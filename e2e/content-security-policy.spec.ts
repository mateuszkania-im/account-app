import { expect, test } from '@playwright/test'

import { logIn } from './helpers'

test('lets the page talk to its API and to nobody else', async ({ page }) => {
  // given
  const violations: string[] = []
  await page.exposeFunction('reportViolation', (directive: string) => violations.push(directive))
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', ({ effectiveDirective }) =>
      Reflect.get(window, 'reportViolation')(effectiveDirective),
    )
  })
  await page.goto('/login')
  // when
  await logIn(page)
  await expect(page.getByLabel('First name')).toHaveValue('Jane')
  await page.evaluate(() => Promise.all([...document.fonts].map((face) => face.load())))
  // then
  expect(violations).toEqual([])
  // when
  await page.evaluate(() => {
    const script = document.createElement('script')
    script.textContent = 'document.title = "injected"'
    document.body.append(script)
  })
  // then
  await expect.poll(() => violations).toEqual(['script-src-elem'])
  await expect(page).not.toHaveTitle('injected')
  // when
  const leak = page.evaluate(() => fetch('https://example.com').then(() => 'sent'))
  // then
  await expect(leak).rejects.toThrow()
  await expect.poll(() => violations).toEqual(['script-src-elem', 'connect-src'])
})
