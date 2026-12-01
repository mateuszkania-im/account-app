import type { ReactNode } from 'react'

import hidden from './visually-hidden.module.scss'

export function Status({ children }: { children: ReactNode }) {
  return (
    <p role="status" className={hidden.hidden}>
      {children}
    </p>
  )
}
