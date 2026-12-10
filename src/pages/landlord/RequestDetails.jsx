import { useState } from 'react'
import { Navigate, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../context/AppContext'
import { Alert, Button, Card, Field, LoadState, StatusBadge } from '../../components/ui'
import { PrivatePhoto } from '../../components/PrivatePhoto'
import { findRequest } from '../../data/mock'
import { apiEnabled } from '../../lib/api'
import { getRequest, photoPath, toRequest, updateRequest } from '../../lib/requests'
import { useLoad } from '../../lib/useLoad'
import { PhotoPlaceholder } from './PropertyOverview'

// The steps the landlord can set; a new request starts by being accepted
const OPTIONS = ['accepted', 'inProgress', 'fixed']

export default function RequestDetails() {
  const { t, i18n } = useTranslation()
  const { reqId } = useParams()
  const { base } = useOutletContext()
  const navigate = useNavigate()
  const { notify } = useApp()
  const live = useLoad(() => (apiEnabled ? getRequest(reqId) : null), [reqId])
  const sample = apiEnabled ? null : findRequest(reqId)
  // null means "not changed yet": the form then starts from the request itself
  const [status, setStatus] = useState(null)
  const [reply, setReply] = useState(null)
  const [error, setError] = useState('')
  const [failed, setFailed] = useState('')
  const [saving, setSaving] = useState(false)

  if (apiEnabled && !live.data) return <LoadState loading={live.loading} error={live.error} />
  if (!apiEnabled && !sample) return <Navigate to={`${base}/requests`} replace />
  const r = apiEnabled ? toRequest(live.data.request, i18n.language) : sample

  // The reply box starts empty in live mode, so saving a status change does not resend an old reply
  const shownStatus = status ?? (r.status === 'new' ? 'accepted' : r.status)
  const shownReply = reply ?? (apiEnabled ? '' : r.reply || '')

  const save = async (e) => {
    e.preventDefault()
    if (!apiEnabled) { notify(t('requests.updated')); navigate(`${base}/requests`); return }
    // Send only what changed
    const body = {}
    if (shownStatus !== r.status) body.status = shownStatus
    if (shownReply.trim()) body.reply = shownReply.trim()
    if (!Object.keys(body).length) { setError(t('requests.errUpdate')); return }
    setSaving(true); setError(''); setFailed('')
    try {
      await updateRequest(r.id, body)
      notify(t('requests.updated'))
      navigate(`${base}/requests`)
    } catch (err) {
      if (err.details?.reply) setError(err.details.reply)
      else setFailed(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-semibold">{r.title}</h2><StatusBadge status={r.status} /></div>
        <p className="muted">{t('requests.reportedBy', { name: r.by, date: r.date })}</p>
        {apiEnabled
          ? <PrivatePhoto path={photoPath(r.id)} alt={t('requests.photo')} className="h-48" />
          : <PhotoPlaceholder label={t('requests.photo')} className="h-48" />}
        {r.description && <p className="text-sm">{r.description}</p>}
        {apiEnabled && r.reply && (
          <div className="rounded-xl bg-ink-soft p-3">
            <h3 className="text-sm font-semibold">{t('requests.landlordReply')}</h3>
            <p className="mt-1 text-sm">{r.reply}</p>
          </div>
        )}
      </Card>
      <Card>
        <form onSubmit={save} className="space-y-4">
          {failed && <Alert>{failed}</Alert>}
          <Field as="select" label={t('requests.statusLabel')} required value={shownStatus} onChange={(e) => { setStatus(e.target.value); setError('') }} hint={t('requests.statusHelp')}>
            {OPTIONS.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </Field>
          <Field as="textarea" label={t('requests.reply')} placeholder={t('requests.replyPh')} maxLength={500} value={shownReply}
            onChange={(e) => { setReply(e.target.value); setError('') }} error={error} />
          <Button type="submit" full disabled={saving}>{t('requests.saveUpdate')}</Button>
        </form>
      </Card>
    </div>
  )
}