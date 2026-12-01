import { useId } from 'react'

import field from './field.module.scss'
import styles from './read-only-field.module.scss'

type ReadOnlyFieldProps = { label: string; value: string; empty: string; loading: boolean }

export function ReadOnlyField({ label, value, empty, loading }: ReadOnlyFieldProps) {
  const id = useId()
  const missing = !loading && !value
  const className = missing ? `${styles.value} ${styles.missing}` : styles.value

  return (
    <div className={field.field}>
      <label htmlFor={id}>{label}</label>
      <div className={loading ? styles.loading : undefined}>
        <textarea
          id={id}
          readOnly
          aria-busy={loading}
          rows={1}
          className={className}
          value={missing ? empty : value}
        />
      </div>
    </div>
  )
}
