import { useRef, useState } from 'react'
import type { ChangeEvent, SyntheticEvent } from 'react'
import { useForm } from 'react-hook-form'

import { Alert } from '@/components/alert'
import { Button } from '@/components/button'
import { Status } from '@/components/status'
import { TextField } from '@/components/text-field'
import type { LoginMutationVariables } from '@/lib/graphql.generated'
import { useText } from '@/lib/i18n/use-text'
import { useSession } from '@/lib/session-context'

import { isEmail } from '../is-email'
import { useLogin } from '../use-login'
import { PasswordToggle } from './password-toggle'

import styles from './login-form.module.scss'

export function LoginForm({ onSend }: { onSend: () => void }) {
  const t = useText()
  const session = useSession()
  const [passwordShown, setPasswordShown] = useState(false)
  const submitting = useRef(false)
  const { logIn, loading, failure, reset } = useLogin()
  const form = useForm<LoginMutationVariables>({
    reValidateMode: 'onSubmit',
    defaultValues: { email: '', password: '' },
  })
  const { errors, submitCount } = form.formState

  const emailField = form.register('email', {
    validate: { required: (value) => value !== '', format: isEmail },
    onChange: ({ target }: ChangeEvent<HTMLInputElement>) => {
      const missing = form.getFieldState('email').error?.type === 'required'
      if (missing || isEmail(target.value)) form.clearErrors('email')
    },
  })
  const passwordField = form.register('password', {
    required: true,
    onChange: () => form.clearErrors('password'),
  })

  async function send(variables: LoginMutationVariables) {
    onSend()
    if ((await logIn(variables)) === 'invalidCredentials') askAgain(variables)
  }

  function askAgain(sent: LoginMutationVariables) {
    const { email, password } = form.getValues()
    if (email !== sent.email || password !== sent.password) return
    form.setValue('password', '')
    form.setFocus('password')
  }

  async function handleSubmit(event: SyntheticEvent) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    try {
      await form.handleSubmit(send, reset)(event)
    } finally {
      submitting.current = session.get() !== null
    }
  }

  return (
    <form aria-label={t('login.title')} noValidate onSubmit={handleSubmit}>
      <Alert>{failure ? t(`errors.${failure}`) : null}</Alert>
      <TextField
        {...emailField}
        id="email"
        type="email"
        label={t('login.email')}
        attempt={submitCount}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        aria-required
        error={
          errors.email &&
          t(errors.email.type === 'required' ? 'login.emailRequired' : 'login.emailInvalid')
        }
      />
      <TextField
        {...passwordField}
        id="password"
        type={passwordShown ? 'text' : 'password'}
        autoCapitalize="none"
        spellCheck={false}
        label={t('login.password')}
        attempt={submitCount}
        autoComplete="current-password"
        aria-required
        error={errors.password && t('login.passwordRequired')}
        action={
          <PasswordToggle shown={passwordShown} onToggle={() => setPasswordShown(!passwordShown)} />
        }
      />
      <Status>{loading ? t('login.submitting') : null}</Status>
      <div className={styles.actions}>
        <Button type="submit" aria-disabled={loading}>
          {loading ? <span className={styles.spinner} aria-hidden="true" /> : null}
          {t(loading ? 'login.submitting' : 'login.submit')}
        </Button>
      </div>
    </form>
  )
}
