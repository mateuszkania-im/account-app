import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { IntlProvider } from 'react-intl'

import { de } from './de'
import { en } from './en'
import { initialLanguage, storeLanguage } from './language'
import type { Language } from './language'
import { LanguageContext } from './language-context'

const messages = { en, de }

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(initialLanguage)

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const choice = useMemo(
    () => ({
      language,
      choose(next: Language) {
        setLanguage(next)
        storeLanguage(next)
      },
    }),
    [language],
  )

  return (
    <LanguageContext value={choice}>
      <IntlProvider locale={language} messages={messages[language]}>
        {children}
      </IntlProvider>
    </LanguageContext>
  )
}
