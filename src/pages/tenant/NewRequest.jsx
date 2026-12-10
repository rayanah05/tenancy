import { useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApp } from '../../context/AppContext'
import { Alert, Button, Card, Field, FileField } from '../../components/ui'
import { apiEnabled } from '../../lib/api'
import { sendRequest } from '../../lib/requests'

export default function NewRequest() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { notify } = useApp()
  const { lease } = useOutletContext()
  const [form, setForm] = useState({ title: '', category: 'plumbing', description: '', photo: '', blob: null })
  const [errors, setErrors] = useState({})
  const [failed, setFailed] = useState('')
  const [sending, setSending] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.title.trim()) errs.title = t('requests.errTitle')
    if (!form.photo) errs.photo = t('requests.errPhoto')
    setErrors(errs)
    setFailed('')
    if (Object.keys(errs).length) return
    if (!apiEnabled) { notify(t('requests.sent')); navigate('/tenant/lease/requests/r1'); return }
    setSending(true)
    try {
      const { request } = await sendRequest(lease.id, form)
      notify(t('requests.sent'))
      navigate(`/tenant/lease/requests/${request.id}`)
    } catch (err) {
      // The server's field messages go under the matching fields; anything else shows at the top
      const d = err.details || {}
      setErrors({ title: d.title, description: d.description, photo: d.photo })
      setFailed(d.title || d.description || d.photo ? '' : err.message)
      setSending(false)
    }
  }
  const count = Object.values(errors).filter(Boolean).length

  return (
    <>
      <h2 className="text-lg font-semibold">{t('requests.newRequest')}</h2>
      <form noValidate onSubmit={submit} className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          {count > 0 && <Alert>{t('auth.errSummary', { count })}</Alert>}
          {failed && <Alert>{failed}</Alert>}
          <Field label={t('requests.what')} required placeholder={t('requests.whatPh')} maxLength={80} value={form.title} onChange={set('title')} error={errors.title} />
          <Field as="select" label={t('requests.category')} required value={form.category} onChange={set('category')}>
            {['plumbing', 'electrical', 'ac', 'appliance', 'other'].map((c) => <option key={c} value={c}>{t(`requests.${c}`)}</option>)}
          </Field>
          <Field as="textarea" label={t('requests.description')} placeholder={t('requests.descriptionPh')} maxLength={1000} value={form.description} onChange={set('description')} error={errors.description} />
        </Card>
        <div className="space-y-4">
          <Card>
            <FileField label={t('requests.photo')} required file={form.photo} accept="image/png,image/jpeg"
              onChange={(name, blob) => setForm({ ...form, photo: name, blob })} error={errors.photo} />
          </Card>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => navigate('/tenant/lease/requests')}>{t('common.cancel')}</Button>
            <Button type="submit" disabled={sending}>{t('requests.submitRequest')}</Button>
          </div>
        </div>
      </form>
    </>
  )
}