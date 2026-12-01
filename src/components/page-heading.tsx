import { useId } from 'react'
import type { Ref } from 'react'

import { useText } from '@/lib/i18n/use-text'
import { useDocumentTitle } from '@/lib/use-document-title'

import styles from './page-heading.module.scss'

type PageHeadingProps = {
  children: string
  description?: string | undefined
  describedBy?: string | undefined
  ref?: Ref<HTMLHeadingElement>
}

export function PageHeading({ children, description, describedBy, ref }: PageHeadingProps) {
  const t = useText()
  const descriptionId = useId()
  useDocumentTitle(`${children} | ${t('appName')}`)

  return (
    <hgroup className={styles.heading}>
      <h1 ref={ref} tabIndex={-1} aria-describedby={description ? descriptionId : describedBy}>
        {children}
      </h1>
      {description ? <p id={descriptionId}>{description}</p> : null}
    </hgroup>
  )
}
