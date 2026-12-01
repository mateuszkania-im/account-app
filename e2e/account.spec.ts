import { expect, test } from '@playwright/test'

import { expectNoAxeViolations } from './axe'
import { logIn } from './helpers'

test('log in, reload, log out', async ({ page }) => {
  // when
  await page.goto('/account')
  // then
  await expect(page).toHaveURL('/login')
  await expectNoAxeViolations(page)
  // when
  await page.getByRole('button', { name: 'Log in' }).click()
  // then
  await expect(page.getByLabel('Email')).toBeFocused()
  await expectNoAxeViolations(page)
  // when
  await page.getByLabel('Email').fill('jane@example.com')
  await page.getByLabel('Password', { exact: true }).fill('wrong')
  await page.keyboard.press('Enter')
  // then
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible()
  await expectNoAxeViolations(page)
  // when
  await page.getByLabel('Password', { exact: true }).fill('correct-horse')
  await page.keyboard.press('Enter')
  // then
  await expect(page.getByLabel('First name')).toHaveValue('Jane')
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeFocused()
  await expect(page.locator('main hgroup')).toHaveCSS('animation-name', 'enter')
  await expectNoAxeViolations(page)
  // when
  await page.reload()
  // then
  await expect(page.locator('main hgroup')).toHaveCSS('animation-name', 'none')
  await expect(page.getByLabel('Last name')).toHaveValue('Doe')
  // when
  await page.getByRole('button', { name: 'Log out' }).click()
  // then
  await expect(page).toHaveURL('/login')
  await expect(page.getByText('You have logged out.')).toBeVisible()
  await expectNoAxeViolations(page)
  // when
  await page.goto('/account')
  // then
  await expect(page).toHaveURL('/login')
})

test('keeps the token in a cookie that scripts cannot read', async ({ page, context }) => {
  // given
  await page.goto('/login')
  // when
  await logIn(page)
  await expect(page.getByLabel('First name')).toHaveValue('Jane')
  // then
  const token = 'header.payload.signature'
  const cookies = await context.cookies()
  expect(cookies.find(({ value }) => value.includes(token))).toMatchObject({
    httpOnly: true,
    sameSite: 'Strict',
  })
  const readable = await page.evaluate(() =>
    JSON.stringify([document.cookie, Object.values(localStorage), Object.values(sessionStorage)]),
  )
  expect(readable).not.toContain(token)
  // when
  await page.getByRole('button', { name: 'Log out' }).click()
  // then
  await expect.poll(() => context.cookies()).toEqual([])
})

test('going back from the account asks before it logs out', async ({ page }) => {
  // given
  await page.goto('/login/')
  await logIn(page)
  await expect(page.getByLabel('First name')).toHaveValue('Jane')
  const dialog = page.getByRole('dialog', { name: 'Do you want to log out?' })
  const goBack = () => page.evaluate(() => window.history.back())
  // when
  await goBack()
  // then
  await expect(dialog).toBeVisible()
  await expectNoAxeViolations(page)
  // when
  await page.keyboard.press('Escape')
  // then
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL('/account')
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeFocused()
  // when
  await goBack()
  await dialog.getByRole('button', { name: 'Log out' }).click()
  // then
  await expect(page.getByText('You have logged out.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeFocused()
  // when
  await page.goForward()
  // then
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  await expect(page.getByLabel('First name')).toBeHidden()
})

test('lets Back leave the app from the first screen', async ({ page }) => {
  // given
  await page.goto('/favicon.svg')
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  // when
  await page.goBack()
  // then
  await expect(page).toHaveURL('/favicon.svg')
})
