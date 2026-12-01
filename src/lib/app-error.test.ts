import { CombinedGraphQLErrors, ServerError, ServerParseError } from '@apollo/client/errors'
import { describe, expect, it } from 'vitest'

import { toAppError } from './app-error'
import { NetworkError } from './fetch'

const graphQLError = (extensions: unknown) =>
  new CombinedGraphQLErrors(
    JSON.parse(JSON.stringify({ errors: [{ message: 'Bad Request', extensions }] })),
  )

const strapiAuthError = (id: string) =>
  graphQLError({
    code: 'INTERNAL_SERVER_ERROR',
    exception: { data: { message: [{ messages: [{ id }] }] } },
  })

const strapiStatus = (statusCode: number) =>
  graphQLError({ code: 'INTERNAL_SERVER_ERROR', exception: { output: { statusCode } } })

const httpError = (status: number) =>
  new ServerError('failed', { response: new Response(null, { status }), bodyText: '' })

describe('toAppError', () => {
  it.each([
    ['Auth.form.error.invalid', 'invalidCredentials'],
    ['Auth.form.error.blocked', 'accountUnavailable'],
    ['Auth.form.error.confirmed', 'accountUnavailable'],
    ['Auth.form.error.ratelimit', 'rateLimited'],
    ['Auth.form.error.something.new', 'unknown'],
  ])('reads the Strapi message id %s as %s', (id, expected) => {
    // given
    const error = strapiAuthError(id)
    // when
    const kind = toAppError(error)
    // then
    expect(kind).toBe(expected)
  })

  it.each([
    [401, 'sessionExpired'],
    [403, 'forbidden'],
  ])('reads the Strapi status %i inside a 200 response as %s', (status, expected) => {
    // given
    const error = strapiStatus(status)
    // when
    const kind = toAppError(error)
    // then
    expect(kind).toBe(expected)
  })

  it.each([
    [401, 'sessionExpired'],
    [429, 'rateLimited'],
    [502, 'server'],
  ])('reads HTTP %i as %s', (status, expected) => {
    // given
    const error = httpError(status)
    // when
    const kind = toAppError(error)
    // then
    expect(kind).toBe(expected)
  })

  it('treats HTML instead of JSON as a server problem', () => {
    // given
    const error = new ServerParseError(new SyntaxError('Unexpected token <'), {
      response: new Response(null, { status: 200 }),
      bodyText: '<html>',
    })
    // when
    const kind = toAppError(error)
    // then
    expect(kind).toBe('server')
  })

  it('treats a failed connection as a network problem', () => {
    // given
    const error = new NetworkError('offline')
    // when
    const kind = toAppError(error)
    // then
    expect(kind).toBe('network')
  })

  it('does not mistake a bug in our code for a network problem', () => {
    // given
    const error = new TypeError('x is not a function')
    // when
    const kind = toAppError(error)
    // then
    expect(kind).toBe('unknown')
  })

  it('recognises a cancelled request', () => {
    // given
    const error = new DOMException('cancelled', 'AbortError')
    // when
    const kind = toAppError(error)
    // then
    expect(kind).toBe('aborted')
  })

  it.each([
    undefined,
    { exception: null },
    { exception: { data: { message: 'This provider is disabled.' } } },
  ])('survives malformed extensions: %j', (extensions) => {
    // given
    const error = graphQLError(extensions)
    // when
    const kind = toAppError(error)
    // then
    expect(kind).toBe('unknown')
  })

  it('finds the known reason after one with a status it does not know', () => {
    // given
    const errors = [...strapiStatus(400).errors, ...strapiStatus(401).errors]
    const error = new CombinedGraphQLErrors({ errors })
    // when
    const kind = toAppError(error)
    // then
    expect(kind).toBe('sessionExpired')
  })
})
