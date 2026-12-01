import { ApolloProvider } from '@apollo/client/react'
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { createApiClient } from '@/lib/api-client'
import { LanguageProvider } from '@/lib/i18n/language-provider'
import { createSession } from '@/lib/session'
import { SessionContext } from '@/lib/session-context'

import { Profile } from './profile'

it('does not claim that names are missing in the moment between session end and login screen', () => {
  // given
  const session = createSession()
  // when
  render(
    <SessionContext value={session}>
      <LanguageProvider>
        <ApolloProvider client={createApiClient(session)}>
          <Profile onRetry={() => {}} />
        </ApolloProvider>
      </LanguageProvider>
    </SessionContext>,
  )
  // then
  expect(screen.getByLabelText('First name')).toHaveValue('')
})
