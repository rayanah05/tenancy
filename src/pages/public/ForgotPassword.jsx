import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Field } from '../../components/ui'
import { api, apiEnabled } from '../../lib/api'
import AuthCard from './AuthCard'

// Without a token: ask for the email. With the token from the email link: choose a new password.
export default function ForgotPassword() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [problem, setProblem] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  const request = async (e) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError(t('auth.errEmail')); return }
    setError(''); setBusy(true)
    try {
      if (apiEnabled) await api('/api/auth/forgot-password', { method: 'POST', body: { email } })
      setSent(true) // same message whether or not the account exists
    } catch (err) { setProblem(err.message) } finally { setBusy(false) }
  }

  const reset = async (e) => {
    e.preventDefault()
    if (password.length < 8) { setError(t('auth.errPassword')); return }
    setError(''); setBusy(true)
    try {
      await api('/api/auth/reset-password', { method: 'POST', body: { token, password } })
      navigate('/login', { replace: true, state: { message: t('auth.passwordChanged') } })
    } catch (err) { setProblem(err.message) } finally { setBusy(false) }
  }

  if (token) {
    return (
      <AuthCard title={t('auth.newPasswordTitle')}>
        <form noValidate onSubmit={reset} className="space-y-4">
          {problem && <Alert>{problem}</Alert>}
          <Field label={t('profile.new')} type="password" autoComplete="new-password" required hint={t('auth.passwordHint')} value={password} onChange={(e) => setPassword(e.target.value)} error={error} />
          <Button type="submit" full disabled={busy}>{busy ? t('common.wait') : t('auth.saveNewPassword')}</Button>
        </form>
      </AuthCard>
    )
  }
  return (
    <AuthCard title={t('auth.resetTitle')} sub={t('auth.resetText')}>
      <form noValidate onSubmit={request} className="space-y-4">
        {sent && <Alert tone="success">{t('auth.resetSent')}</Alert>}
        {problem && <Alert>{problem}</Alert>}
        <Field label={t('auth.email')} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} error={error} placeholder="name@email.com" />
        <Button type="submit" full disabled={busy}>{busy ? t('common.wait') : t('auth.sendLink')}</Button>
      </form>
      <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-brand-700 underline-offset-2 hover:underline">{t('auth.backToLogin')}</Link></p>
    </AuthCard>
  )
}
