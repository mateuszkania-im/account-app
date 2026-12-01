import { CombinedGraphQLErrors, ServerError, ServerParseError } from '@apollo/client/errors'

import { dig } from './dig'
import { NetworkError } from './fetch'

export type AppError =
  | 'invalidCredentials'
  | 'accountUnavailable'
  | 'rateLimited'
  | 'sessionExpired'
  | 'forbidden'
  | 'network'
  | 'server'
  | 'aborted'
  | 'unknown'

export function toAppError(error: unknown): AppError {
  if (CombinedGraphQLErrors.is(error)) return fromGraphQLErrors(error)
  if (ServerError.is(error)) return fromStatus(error.statusCode)
  if (ServerParseError.is(error)) return 'server'
  if (error instanceof NetworkError) return 'network'
  if (dig(error, 'name') === 'AbortError') return 'aborted'
  return 'unknown'
}

function fromGraphQLErrors({ errors }: CombinedGraphQLErrors): AppError {
  for (const error of errors) {
    const exception = dig(error, 'extensions', 'exception')
    const byMessage = fromMessageId(dig(exception, 'data', 'message', 0, 'messages', 0, 'id'))
    if (byMessage !== 'unknown') return byMessage

    const byStatus = fromStatus(dig(exception, 'output', 'statusCode'))
    if (byStatus !== 'unknown') return byStatus
  }
  return 'unknown'
}

function fromMessageId(id: unknown): AppError {
  switch (id) {
    case 'Auth.form.error.invalid':
      return 'invalidCredentials'
    case 'Auth.form.error.blocked':
    case 'Auth.form.error.confirmed':
      return 'accountUnavailable'
    case 'Auth.form.error.ratelimit':
      return 'rateLimited'
    default:
      return 'unknown'
  }
}

function fromStatus(status: unknown): AppError {
  if (status === 401) return 'sessionExpired'
  if (status === 403) return 'forbidden'
  if (status === 429) return 'rateLimited'
  return typeof status === 'number' && status >= 500 ? 'server' : 'unknown'
}
