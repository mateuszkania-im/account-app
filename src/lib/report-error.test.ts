import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { reportError } from './report-error'

beforeEach(() => {
  vi.mocked(console.error).mockImplementation(() => {})
})
afterEach(() => {
  vi.mocked(console.error).mockClear()
})

it('reports the same error once, even when several layers catch it', () => {
  // given
  const error = new Error('once')
  // when
  reportError(error)
  reportError(error)
  reportError(new Error('another'))
  // then
  expect(console.error).toHaveBeenCalledTimes(2)
})
