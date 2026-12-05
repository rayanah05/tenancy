import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { api, apiEnabled } from '../../../lib/api'
import { useApp } from '../../../context/AppContext'
import { Alert, Button, Dialog, Field, Icon } from '../../../components/ui'

// Shared pieces for the settings pages
export function useSaveSetting() {
  const { t } = useTranslation()
  const { user, setUser, notify } = useApp()
  return async (changes) => {
    const before = user
    setUser({ ...user, ...changes })
    try {
      if (apiEnabled) setUser((await api('/api/me', { method: 'PATCH', body: changes })).user)
      notify(t('settings.saved'))
    } catch (err) { setUser(before); notify(err.message) }
  }
}

export function SubPage({ icon, title, sub, children }) {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[16px] bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-[0_8px_18px_rgba(44,79,158,0.25)]" aria-hidden="true"><Icon name={icon} className="h-7 w-7" /></span>
        <div><h1 className="h-page">{title}</h1>{sub && <p className="muted">{sub}</p>}</div>
      </div>
      <div className="space-y-5">{children}</div>
    </div>
  )
}

export const formatIban = (v) => v.replace(/(.{4})/g, '$1 ').trim()

export function Section({ title, danger, children }) {
  return (
    <section className={`overflow-hidden rounded-[20px] border bg-white ${danger ? 'border-[#E9C9C3]' : 'border-ink-line'}`}>
      {title && <h2 className={`px-4 pb-2 pt-3.5 text-xs font-bold uppercase tracking-[0.15em] ${danger ? 'text-bad-fg' : 'text-ink-muted'}`}>{title}</h2>}
      {children}
    </section>
  )
}

export function Row({ icon, tint = 'bg-brand-50 text-brand-700', title, sub, children, to, onClick, labelFor }) {
  const body = (
    <>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tint}`}><Icon name={icon} /></span>
      <span className="min-w-0 flex-1">
        {labelFor ? <label htmlFor={labelFor} className="block text-[15px] font-semibold">{title}</label> : <span className="block text-[15px] font-semibold">{title}</span>}
        {sub && <span className="block text-sm text-ink-muted">{sub}</span>}
      </span>
      {children}
      {(to || onClick) && <span className="nudge text-ink-field"><Icon name="chevron" flip className="h-4 w-4" /></span>}
    </>
  )
  const cls = 'flex min-h-[68px] w-full items-center gap-3.5 border-t border-[#EEF1F6] px-4 py-3 text-start first:border-t-0'
  if (to) return <Link to={to} className={`${cls} group transition-colors hover:bg-[#F5F8FD]`}>{body}</Link>
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} group transition-colors hover:bg-[#F5F8FD]`}>{body}</button>
  return <div className={cls}>{body}</div>
}

export function Toggle({ label, on, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300 ${on ? 'bg-brand-600' : 'bg-[#C9D2DE]'}`}>
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all duration-300 ${on ? 'end-1' : 'start-1'}`} />
    </button>
  )
}

// Bank details the landlord's tenants see on their lease, so they know where to transfer rent
export function BankForm() {
  const { t } = useTranslation()
  const { user, setUser, notify } = useApp()
  const navigate = useNavigate()
  const [form, setForm] = useState({ bankIban: user.bankIban ? formatIban(user.bankIban) : '', bankName: user.bankName || '' })
  const [errors, setErrors] = useState({})
  const submit = async (e) => {
    e.preventDefault()
    const iban = form.bankIban.replace(/\s+/g, '').toUpperCase()
    if (iban && !/^BH\d{2}[A-Z]{4}[A-Z0-9]{14}$/.test(iban)) { setErrors({ bankIban: t('settings.ibanErr') }); return }
    try {
      if (apiEnabled) setUser((await api('/api/me', { method: 'PATCH', body: { bankIban: iban, bankName: form.bankName } })).user)
      else setUser({ ...user, bankIban: iban, bankName: form.bankName })
      notify(t('settings.saved')); navigate('/settings')
    } catch (err) { setErrors(err.details || { bankIban: err.message }) }
  }
  return (
    <form noValidate onSubmit={submit} className="card space-y-4">
      <p className="muted">{t('settings.bankHelp')}</p>
      <Field label={t('settings.iban')} hint={t('settings.ibanHint')} value={form.bankIban} autoComplete="off" spellCheck={false}
        onChange={(e) => { setForm({ ...form, bankIban: e.target.value }); setErrors({}) }} error={errors.bankIban} />
      <Field label={t('settings.accountName')} hint={t('settings.accountNameHint')} value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} />
      <Button type="submit" full>{t('common.save')}</Button>
    </form>
  )
}

// Deleting the account asks for the password, so nobody can do it from an unlocked laptop
export function DeleteDialog({ open, onClose }) {
  const { t } = useTranslation()
  const { signOut, notify } = useApp()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (!password) { setError(t('auth.errPassword')); return }
    try {
      if (apiEnabled) await api('/api/me', { method: 'DELETE', body: { password } })
      await signOut(); notify(t('settings.deleted')); navigate('/', { replace: true })
    } catch (err) { setError(err.details?.password || err.message) }
  }
  return (
    <Dialog open={open} onClose={onClose} title={t('settings.deleteTitle')}>
      <form noValidate onSubmit={submit} className="space-y-4">
        <Alert tone="info">{t('settings.deleteText')}</Alert>
        <Field label={t('auth.password')} type="password" autoComplete="current-password" value={password}
          onChange={(e) => { setPassword(e.target.value); setError('') }} error={error} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>{t('confirm.back')}</Button>
          <Button type="submit" variant="danger">{t('settings.deleteBtn')}</Button>
        </div>
      </form>
    </Dialog>
  )
}
