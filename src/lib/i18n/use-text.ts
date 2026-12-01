import { useIntl } from 'react-intl'

import type { MessageId } from './en'

export function useText() {
  const intl = useIntl()
  return (id: MessageId) => intl.formatMessage({ id })
}
