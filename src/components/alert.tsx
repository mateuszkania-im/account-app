import type { ReactNode } from 'react'

import { scrollIntoView } from '@/lib/scroll-into-view'

import styles from './alert.module.scss'

export function Alert({ children }: { children: ReactNode }) {
  return (
    <div role="alert">
      {children ? (
        <div ref={scrollIntoView} className={styles.alert}>
          {children}
        </div>
      ) : null}
    </div>
  )
}
