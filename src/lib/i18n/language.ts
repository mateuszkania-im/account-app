export const languages = [
  { code: 'en', name: 'English' },
  { code: 'de', name: 'Deutsch' },
] as const
export type Language = (typeof languages)[number]['code']

const KEY = 'language'
const isLanguage = (value: unknown): value is Language =>
  languages.some(({ code }) => code === value)

export function initialLanguage(): Language {
  return readStored() ?? fromBrowser() ?? 'en'
}

export function storeLanguage(language: Language) {
  try {
    window.localStorage.setItem(KEY, language)
  } catch {}
}

function fromBrowser() {
  return navigator.languages.map((tag) => tag.split('-')[0]).find(isLanguage)
}

function readStored() {
  try {
    const stored = window.localStorage.getItem(KEY)
    return isLanguage(stored) ? stored : undefined
  } catch {
    return undefined
  }
}
