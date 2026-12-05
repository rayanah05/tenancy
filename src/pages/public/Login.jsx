import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Field } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import { api, apiEnabled } from '../../lib/api'
import AuthCard from './AuthCard'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { state } = useLocation()
  const { signIn } = useApp()
  const asked = params.get('next')
  const [form, setForm] = useState({ email: state?.email || '', password: '' })
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!EMAIL.test(form.email)) errs.email = t('auth.errEmail')
    if (!form.password) errs.password = t('auth.errPassword')
    setErrors(errs)
    setProblem('')
    if (Object.keys(errs).length) return
    if (!apiEnabled) {
      if (form.password !== 'tenancy123') { setProblem(t('auth.errWrong')); return }
      navigate('/landlord'); return
    }
    setBusy(true)
    try {
      const session = await api('/api/auth/login', { method: 'POST', body: form })
      signIn(session)
      // Without a page to return to, open the dashboard chosen in Settings → "Open the app as"
      navigate(asked || (session.user.startMode === 'tenant' ? '/tenant' : '/landlord'), { replace: true })
    } catch (err) {
      if (err.code === 'email_not_verified') navigate('/verify-email', { state: { email: form.email } })
      else setProblem(err.status === 401 ? t('auth.errWrong') : err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard title={t('auth.welcomeBack')} sub={t('auth.loginSub')}>
      <form noValidate onSubmit={submit} className="space-y-4">
        {state?.message && !problem && <Alert tone="success">{state.message}</Alert>}
        {problem && <Alert>{problem}</Alert>}
        <Field label={t('auth.email')} type="email" autoComplete="email" required value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} placeholder="name@email.com" />
        <Field label={t('auth.password')} type="password" autoComplete="current-password" required value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} invalid={Boolean(problem)} />
        <div className="text-end"><Link to="/forgot-password" className="text-sm font-semibold text-brand-700 underline-offset-2 hover:underline">{t('auth.forgot')}</Link></div>
        <Button type="submit" full disabled={busy}>{busy ? t('common.wait') : t('auth.login')}</Button>
        {!apiEnabled && <p className="text-center text-xs text-ink-muted">{t('auth.demo')}</p>}
      </form>
      <p className="mt-6 text-center text-sm">{t('auth.noAccount')} <Link to={`/register${asked ? `?next=${encodeURIComponent(asked)}` : ''}`} className="font-semibold text-brand-700 underline-offset-2 hover:underline">{t('auth.register')}</Link></p>
    </AuthCard>
  )
}
