import { useMutation } from '@apollo/client/react'
import { useEffect, useRef } from 'react'

import { toAppError } from '@/lib/app-error'
import { LoginDocument } from '@/lib/graphql.generated'
import type { LoginMutation, LoginMutationVariables } from '@/lib/graphql.generated'
import { reportError } from '@/lib/report-error'
import { useSession } from '@/lib/session-context'

export function useLogin() {
  const session = useSession()
  const attempt = useRef<AbortController>(null)
  const [login, { called, data, error, loading, reset }] = useMutation(LoginDocument, {
    fetchPolicy: 'no-cache',
  })

  useEffect(() => () => attempt.current?.abort(), [])

  async function logIn(variables: LoginMutationVariables) {
    attempt.current = new AbortController()
    const context = { fetchOptions: { signal: attempt.current.signal } }
    const answer = await login({ variables, context }).catch(toAppError)
    if (typeof answer === 'string') return answer

    const userId = userIdOf(answer.data)
    if (!userId) {
      reportError(new Error('The login answer is incomplete'))
      return null
    }
    session.start({ userId })
    return null
  }

  const incomplete = called && !loading && !userIdOf(data)
  const failure = error ? loginError(error) : incomplete && 'unknown'
  return { logIn, loading, reset, failure }
}

const userIdOf = (data: LoginMutation | null | undefined) => data?.login?.user?.id

function loginError(error: unknown) {
  const kind = toAppError(error)
  return kind === 'sessionExpired' || kind === 'forbidden' ? 'unknown' : kind
}
