import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Alert, Button, ButtonLink, Icon } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import { api, apiEnabled } from '../../lib/api'
import AuthCard from './AuthCard'

export default function VerifyEmail() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { signIn } = useApp()
  const [params] = useSearchParams()
  const token = params.get('token')
  const email = useLocation().state?.email || ''
  const [resent, setResent] = useState(false)
  const [problem, setProblem] = useState('')
  const started = useRef(false)

  // Opened from the email link: verify, log in and continue
  useEffect(() => {
    if (!apiEnabled || !token || started.current) return
    started.current = true
    api('/api/auth/verify-email', { method: 'POST', body: { token } })
      .then((data) => { signIn(data); navigate('/welcome', { replace: true }) })
      .catch((err) => setProblem(err.message))
  }, [token, signIn, navigate])

  const resend = async () => {
    if (apiEnabled && email) await api('/api/auth/resend-verification', { method: 'POST', body: { email } }).catch(() => {})
    setResent(true)
  }

  if (apiEnabled && token) {
    return (
      <AuthCard title={t('auth.verifyTitle')}>
        {problem ? <div className="space-y-4"><Alert>{problem}</Alert><ButtonLink to="/login" full>{t('auth.backToLogin')}</ButtonLink></div>
          : <p role="status" className="text-sm">{t('auth.verifying')}</p>}
      </AuthCard>
    )
  }
  return (
    <AuthCard title={t('auth.verifyTitle')}>
      <div className="space-y-4">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-700"><Icon name="bell" className="h-7 w-7" /></span>
        <p className="text-sm">{t('auth.verifyText', { email: email || 'name@email.com' })}</p>
        {resent && <Alert tone="success">{t('auth.resent')}</Alert>}
        {apiEnabled ? <ButtonLink to="/login" state={{ email }} full>{t('auth.backToLogin')}</ButtonLink> : <ButtonLink to="/welcome" full>{t('auth.openEmail')}</ButtonLink>}
        <Button variant="secondary" full onClick={resend}>{t('auth.resend')}</Button>
      </div>
    </AuthCard>
  )
}
