import { Button } from '@/components/button'
import { useDocumentTitle } from '@/lib/use-document-title'

import styles from './layout.module.scss'
import headingStyles from '@/components/page-heading.module.scss'

export function LastResort() {
  useDocumentTitle('Something went wrong / Etwas ist schiefgelaufen')

  return (
    <div className={styles.page}>
      <main lang="en" className={styles.main}>
        <hgroup className={headingStyles.heading}>
          <h1>Something went wrong</h1>
          <p lang="de">Etwas ist schiefgelaufen.</p>
        </hgroup>
        <Button onClick={() => window.location.reload()}>
          Reload / <span lang="de">Neu laden</span>
        </Button>
      </main>
    </div>
  )
}
