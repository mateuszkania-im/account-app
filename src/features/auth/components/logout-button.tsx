import { Button } from '@/components/button'
import { useText } from '@/lib/i18n/use-text'
import { useSession } from '@/lib/session-context'

export function LogoutButton() {
  const t = useText()
  const session = useSession()

  return (
    <Button variant="secondary" onClick={session.end}>
      {t('account.logout')}
    </Button>
  )
}
