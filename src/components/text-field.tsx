import type { ComponentProps, ReactNode } from 'react'

import field from './field.module.scss'
import styles from './text-field.module.scss'

type TextFieldProps = ComponentProps<'input'> & {
  id: string
  label: string
  error?: string | undefined
  attempt: number
  action?: ReactNode
}

export function TextField({ id, label, error, attempt, action, ...props }: TextFieldProps) {
  const errorId = `${id}-error`

  return (
    <div className={field.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.control}>
        <input
          {...props}
          id={id}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        {action}
      </div>
      <div aria-live="polite">
        {error ? (
          <p key={attempt} id={errorId} className={styles.error}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 1 16 15H0zM7.2 6v4.5h1.6V6zm0 5.5V13h1.6v-1.5z" fillRule="evenodd" />
            </svg>
            {error}
          </p>
        ) : null}
      </div>
    </div>
  )
}
