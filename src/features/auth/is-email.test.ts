import { expect, it } from 'vitest'

import { isEmail } from './is-email'

it.each(['a@b.co', 'jürgen@müller.de'])('accepts %j', (value) => {
  // when
  const accepted = isEmail(value)
  // then
  expect(accepted).toBe(true)
})

it.each(['', 'a', 'a@b', 'a b@c.de'])('rejects %j', (value) => {
  // when
  const accepted = isEmail(value)
  // then
  expect(accepted).toBe(false)
})
