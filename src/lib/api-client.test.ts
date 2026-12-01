import { beforeEach, expect, it } from 'vitest'

import {
  gate,
  jane,
  requests,
  respondWith,
  server,
  storeSession,
  strapiError,
} from '@/testing/backend'

import { createApiClient } from './api-client'
import { LoginDocument, UserDocument } from './graphql.generated'
import { createSession } from './session'

const credentials = { email: jane.email, password: jane.password }

beforeEach(() => storeSession(jane))

it('does not let a login overtake the logout before it', async () => {
  // given
  const { opened, open } = gate()
  const session = createSession(() => opened)
  session.end()
  // when
  const login = createApiClient(session).mutate({
    mutation: LoginDocument,
    variables: credentials,
  })
  await new Promise((resolve) => setTimeout(resolve, 20))
  // then
  expect(requests).toEqual([])
  // when
  open()
  await login
  // then
  expect(requests).toEqual([{ operation: 'Login', authorization: null }])
})

it('does not end a new session because of a late answer for the old one', async () => {
  // given
  const { opened, open } = gate()
  server.use(
    respondWith({
      async user() {
        await opened
        throw strapiError.status(401, 'Invalid token.')
      },
    }),
  )
  const session = createSession()
  const query = createApiClient(session).query({ query: UserDocument, variables: { id: '1' } })
  await expect.poll(() => requests).toHaveLength(1)
  // when
  session.end()
  session.start({ userId: '1' })
  open()
  // then
  await expect(query).rejects.toThrow('Invalid token.')
  expect(session.get()).toEqual({ userId: '1' })
})
