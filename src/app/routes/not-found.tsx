import { Link } from 'react-router'

import { PageHeading } from '@/components/page-heading'
import { useText } from '@/lib/i18n/use-text'

import styles from './not-found.module.scss'

export function NotFoundRoute() {
  const t = useText()

  return (
    <>
      <PageHeading>{t('notFound.title')}</PageHeading>
      <Link className={styles.link} to="/">
        {t('notFound.home')}
      </Link>
    </>
  )
}
