import { useId, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import SignaturePad, { emptySignature, signatureReady, signaturePayload } from '../../components/SignaturePad'
import { Alert, Button, Card, FieldError, LoadState, PageTitle, ConfirmDialog } from '../../components/ui'
import { ContractTerms } from '../../components/Contract'
import { useApp } from '../../context/AppContext'
import { tenantLease as sample } from '../../data/mock'
import { api, apiEnabled } from '../../lib/api'
import { useLoad } from '../../lib/useLoad'

const SAMPLE = {
  landlordName: sample.landlord, rent: sample.rent, dueDay: sample.dueDay,
  terms: { kind: 'standard', property: { name: sample.property, address: sample.area, type: 'flat', bedrooms: 2 }, landlord: { name: sample.landlord, email: '' },
    tenantEmail: 'sara@email.com', start: '2026-01-01', end: '2026-12-31', rent: sample.rent, dueDay: sample.dueDay, extraTerms: '', file: null, cancellation: { noticeDays: 30 } },
  contract: { hash: '0'.repeat(64), landlordSignedName: sample.landlord, landlordSignedAt: '2025-12-15T10:00:00Z' },
}

// The tenant reads the contract and signs it with their full name (or declines)
export default function AcceptInvite() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useApp()
  const [params] = useSearchParams()
  const key = params.get('token') || params.get('lease')
  const agreeId = useId()
  const [mark, setMark] = useState(() => emptySignature(user?.name || ''))
  const [agree, setAgree] = useState(false)
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const { data, error, loading } = useLoad(async () => {
    if (!apiEnabled) return SAMPLE
    if (!key) return null
    return (await api(`/api/invites/${key}`)).lease
  }, [key])

  const [asking, setAsking] = useState(false)
  const decline = async () => {
    if (!apiEnabled) { navigate('/welcome'); return }
    setBusy(true); setProblem('')
    try {
      await api(`/api/invites/${key}/decline`, { method: 'POST' })
      navigate('/tenant', { replace: true })
    } catch (err) { setProblem(err.message) } finally { setBusy(false) }
  }

  const sign = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!signatureReady(mark)) errs.signature = mark.method === 'draw' ? t('sign.errDraw') : t('sign.errType')
    if (!agree) errs.agree = t('contract.errAgree')
    setErrors(errs); setProblem('')
    if (Object.keys(errs).length) return
    if (!apiEnabled) { navigate('/tenant/lease'); return }
    setBusy(true)
    try {
      const { lease } = await api(`/api/invites/${key}/sign`, { method: 'POST', body: { ...signaturePayload(mark), agree: true, hash: data.contract.hash } })
      navigate(`/contract/${lease.id}?signed=1`, { replace: true })
    } catch (err) {
      setErrors(err.details || {}); setProblem(err.message)
    } finally { setBusy(false) }
  }

  if (apiEnabled && !key) {
    return (
      <div className="mx-auto max-w-lg">
        <PageTitle sub={t('tenant.noInviteText')}>{t('tenant.inviteTitle')}</PageTitle>
        <Link to="/tenant" className="font-semibold text-brand-700 underline">{t('nav.home')}</Link>
      </div>
    )
  }
  if (!data) return <div className="mx-auto max-w-2xl"><LoadState loading={loading} error={error} /></div>
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle sub={t('contract.inviteSub', { name: data.landlordName })}>{t('tenant.inviteTitle')}</PageTitle>
      <Card>
        <ContractTerms terms={data.terms} contract={data.contract} signatures={data.signatures} fileUrl={apiEnabled ? `/api/invites/${key}/file` : null} />
      </Card>
      <Card className="mt-5">
        <h2 className="h-section mb-3">{t('contract.signTitle')}</h2>
        <form noValidate onSubmit={sign} className="space-y-4">
          {problem && <Alert>{problem}</Alert>}
          <SignaturePad value={mark} onChange={(v) => { setMark(v); setErrors((x) => ({ ...x, signature: undefined })) }} error={errors.signature} />
          <div>
            <label htmlFor={agreeId} className="flex cursor-pointer items-start gap-3 text-sm">
              <input id={agreeId} type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setErrors((x) => ({ ...x, agree: undefined })) }} className="mt-0.5 h-5 w-5 accent-brand-600"
                aria-invalid={errors.agree ? 'true' : undefined} aria-describedby={errors.agree ? `${agreeId}-err` : undefined} />
              <span>{t('contract.agreeTenant')}</span>
            </label>
            {errors.agree && <FieldError id={`${agreeId}-err`}>{errors.agree}</FieldError>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="secondary" disabled={busy} onClick={() => (apiEnabled ? setAsking(true) : decline())}>{t('tenant.decline')}</Button>
            <Button type="submit" disabled={busy}>{busy ? t('common.wait') : t('contract.signButton')}</Button>
          </div>
        </form>
      </Card>
      <ConfirmDialog open={asking} title={t('contract.declineConfirm')} text={t('confirm.declineText')} danger
        confirmLabel={t('tenant.decline')} cancelLabel={t('confirm.back')} onConfirm={decline} onClose={() => setAsking(false)} />
    </div>
  )
}
