import { useText } from '@/lib/i18n/use-text'

type PasswordToggleProps = { shown: boolean; onToggle: () => void }

export function PasswordToggle({ shown, onToggle }: PasswordToggleProps) {
  const t = useText()

  return (
    <button
      type="button"
      aria-label={t('login.showPassword')}
      aria-pressed={shown}
      onClick={onToggle}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 12c2.2-4.3 5.6-6.5 10-6.5s7.8 2.2 10 6.5c-2.2 4.3-5.6 6.5-10 6.5S4.200 16.300 2 12z" />
        <circle cx="12" cy="12" r="3" />
        {shown ? <path d="M4 20 20 4" /> : null}
      </svg>
    </button>
  )
}
