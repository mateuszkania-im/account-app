import type { Page } from '@playwright/test'

type Answer = { json: object } | { status: number; body: string }

export async function fakeUser(page: Page) {
  const answers: { user?: Answer } = {}
  await page.route('**/graphql', async (route) => {
    const { operationName } = route.request().postDataJSON()
    if (operationName !== 'User' || !answers.user) return route.continue()
    return route.fulfill(answers.user)
  })
  return answers
}

export async function logIn(page: Page, password = 'correct-horse') {
  await page.getByLabel('Email').fill('jane@example.com')
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
}
