import { useCallback, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router'

import { LanguageSwitch } from '@/components/language-switch'

import { UnexpectedErrorAlert } from './unexpected-error-alert'

import styles from './layout.module.scss'

export function Layout() {
  const main = useRef<HTMLElement>(null)
  const { pathname, key } = useLocation()
  const [firstKey] = useState(key)
  const previous = useRef(key)
  const entering = key !== firstKey
  const focusHeading = useCallback(() => main.current?.querySelector('h1')?.focus(), [])

  useEffect(() => {
    if (previous.current === key) return
    previous.current = key
    window.scrollTo(0, 0)
    focusHeading()
  }, [key, focusHeading])

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <LanguageSwitch />
      </header>
      <main ref={main} className={entering ? `${styles.main} ${styles.entering}` : styles.main}>
        <UnexpectedErrorAlert key={pathname} onClose={focusHeading} />
        <Outlet />
      </main>
    </div>
  )
}
