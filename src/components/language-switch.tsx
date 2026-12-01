import { languages } from '@/lib/i18n/language'
import { useLanguage } from '@/lib/i18n/language-context'
import { useText } from '@/lib/i18n/use-text'

import styles from './language-switch.module.scss'
import hidden from './visually-hidden.module.scss'

export function LanguageSwitch() {
  const t = useText()
  const { language, choose } = useLanguage()

  return (
    <fieldset className={styles.switch}>
      <legend className={hidden.hidden}>{t('language')}</legend>
      {languages.map(({ code, name }) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={code === language}
          onClick={() => choose(code)}
        >
          {name}
        </button>
      ))}
    </fieldset>
  )
}
