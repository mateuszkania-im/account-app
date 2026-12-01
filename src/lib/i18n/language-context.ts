import { createContext, useContext } from 'react'

import type { Language } from './language'

type LanguageChoice = { language: Language; choose: (language: Language) => void }

export const LanguageContext = createContext<LanguageChoice | null>(null)

export function useLanguage() {
  const choice = useContext(LanguageContext)
  if (!choice) throw new Error('useLanguage needs a LanguageProvider above it')
  return choice
}
