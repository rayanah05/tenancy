import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

/* ---------- Icons (inline SVG, decorative) ---------- */
const PATHS = {
  home: 'M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  building: 'M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M8 8h3M8 12h3M8 16h3M3 21h18',
  key: 'M15 7a4 4 0 1 1-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0 1 15 7zM16 9h.01',
  cog: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  chevron: 'm9 18 6-6-6-6',
  back: 'm15 18-6-6 6-6',
  receipt: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',
  wrench: 'M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-3-3 8-8-1.3-1.3a4 4 0 0 0-5-5L14 6zM3 21l6-6',
  plus: 'M12 5v14M5 12h14',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  check: 'M20 6 9 17l-5-5',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  x: 'M18 6 6 18M6 6l12 12',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
  user: 'M20 21a8 8 0 1 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7h.01',
  bank: 'M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  whatsapp: 'M5 19l1.5-4A8 8 0 1 1 9 18.5zM9 9c0 3 3 6 6 6',
  cash: 'M3 6h18v12H3zM3 10h18M7 14h4',
  tag: 'M3 12V4h8l10 10-8 8z',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM8 7h7',
  cap: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5',
  pen: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  eyeOff: 'M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.6 3.5M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18',
}
export function Icon({ name, className = 'h-5 w-5', flip = false }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false" className={`${className} ${flip ? 'rtl:-scale-x-100' : ''}`}>
      <path d={PATHS[name]} />
    </svg>
  )
}

/* ---------- Buttons ---------- */
const base = 'press inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-semibold transition-[background-color,transform,box-shadow] duration-200 disabled:cursor-not-allowed disabled:opacity-50'
const variants = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700',
  secondary: 'border border-ink-field bg-white text-ink hover:bg-ink-soft',
  danger: 'bg-bad-fg text-white hover:bg-[#6E2C23]',
  ghost: 'text-brand-700 hover:bg-brand-50',
}
export function Button({ variant = 'primary', className = '', full, ...props }) {
  return <button className={`${base} ${variants[variant]} ${full ? 'w-full' : ''} ${className}`} {...props} />
}
export function ButtonLink({ variant = 'primary', className = '', full, ...props }) {
  return <Link className={`${base} ${variants[variant]} ${full ? 'w-full' : ''} ${className}`} {...props} />
}

/* ---------- Form fields ---------- */
export function Field({ label, hint, error, invalid, required, as = 'input', children, className = '', type, ...props }) {
  const id = useId()
  const { t } = useTranslation()
  // Password fields get a show / hide button (an eye) so people can check what they typed
  const [shown, setShown] = useState(false)
  const isPassword = type === 'password'
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined
  const Comp = as
  const cls = `mt-1.5 block w-full rounded-xl border bg-white px-3.5 py-3 text-[15px] text-ink placeholder:text-ink-muted ${error || invalid ? 'border-bad-fg ring-1 ring-bad-fg' : 'border-ink-field'} ${as === 'textarea' ? 'min-h-[96px]' : 'min-h-[48px]'}`
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}{!required && <span className="font-normal text-ink-muted"> ({t('common.optional')})</span>}
      </label>
      {hint && <p id={`${id}-hint`} className="mt-0.5 text-xs text-ink-muted">{hint}</p>}
      {isPassword ? (
        <div className="relative">
          <Comp id={id} type={shown ? 'text' : 'password'} className={`${cls} pe-12`} aria-invalid={error || invalid ? 'true' : undefined} aria-describedby={describedBy} required={required} {...props} />
          <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-controls={id}
            aria-label={shown ? t('common.hidePassword') : t('common.showPassword')}
            className="absolute inset-y-0 end-1 mt-1.5 grid w-11 place-items-center rounded-lg text-ink-muted hover:text-ink">
            <Icon name={shown ? 'eyeOff' : 'eye'} />
          </button>
        </div>
      ) : (
        <Comp id={id} type={type} className={cls} aria-invalid={error || invalid ? 'true' : undefined} aria-describedby={describedBy}
          required={as === 'select' ? undefined : required} aria-required={as === 'select' && required ? 'true' : undefined} {...props}>{children}</Comp>
      )}
      {error && <FieldError id={`${id}-err`}>{error}</FieldError>}
    </div>
  )
}
export function FieldError({ id, children }) {
  return <p id={id} className="mt-1 flex items-start gap-1 text-sm font-medium text-bad-fg"><Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />{children}</p>
}

export function FileField({ label, error, required, file, onChange, accept = 'image/*', cta, hint }) {
  const id = useId()
  const { t } = useTranslation()
  return (
    <div>
      <span className="text-sm font-semibold" id={`${id}-l`}>{label}{!required && <span className="font-normal text-ink-muted"> ({t('common.optional')})</span>}</span>
      <label htmlFor={id} className={`mt-1.5 flex min-h-[96px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed bg-white p-4 text-center text-sm ${error ? 'border-bad-fg' : 'border-ink-field hover:border-brand-600'}`}>
        <Icon name="upload" className="h-6 w-6 text-brand-600" />
        {/* cta and hint let a page say what it accepts; the default is a photo */}
        <span className="font-semibold text-brand-700">{file ? t('common.chosen', { name: file }) : cta || t('common.addPhoto')}</span>
        <span className="text-xs text-ink-muted">{hint || t('common.photoTypes')}</span>
      </label>
      {/* onChange(name, file): the name for the screen, the file itself for uploading */}
      <input id={id} type="file" accept={accept} className="sr-only" aria-labelledby={`${id}-l`}
        aria-invalid={error ? 'true' : undefined} aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => onChange(e.target.files?.[0]?.name || '', e.target.files?.[0] || null)} />
      {error && <FieldError id={`${id}-err`}>{error}</FieldError>}
    </div>
  )
}

/* ---------- Status and feedback ---------- */
const badge = {
  paid: 'bg-ok-bg text-ok-fg', fixed: 'bg-ok-bg text-ok-fg', active: 'bg-ok-bg text-ok-fg', accepted: 'bg-ok-bg text-ok-fg',
  late: 'bg-bad-bg text-bad-fg', rejected: 'bg-bad-bg text-bad-fg',
  due: 'bg-brand-50 text-brand-700', new: 'bg-brand-50 text-brand-700', inviteSent: 'bg-brand-50 text-brand-700', inProgress: 'bg-brand-50 text-brand-700', submitted: 'bg-brand-50 text-brand-700',
  pending: 'bg-warn-bg text-warn-fg', proofUploaded: 'bg-warn-bg text-warn-fg',
  ended: 'bg-ink-soft text-ink-muted', vacant: 'bg-ink-soft text-ink-muted', declined: 'bg-ink-soft text-ink-muted', withdrawn: 'bg-ink-soft text-ink-muted',
}
export function StatusBadge({ status }) {
  const { t } = useTranslation()
  return <span className={`badge-pop inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge[status] || 'bg-ink-soft text-ink'}`}>{t(`status.${status}`)}</span>
}

// Shown while a screen loads its data, or when loading failed
export function LoadState({ loading, error }) {
  const { t } = useTranslation()
  if (error) return <Alert>{error.message || t('common.loadError')}</Alert>
  if (loading) return (
    <p role="status" className="flex items-center justify-center gap-3 py-10 text-ink-muted">
      <span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />{t('common.loading')}
    </p>
  )
  return null
}

export function Alert({ tone = 'error', title, children }) {
  const tones = { error: 'bg-bad-bg text-[#6E2C23]', success: 'bg-ok-bg text-[#1F3D2A]', info: 'bg-brand-50 text-brand-800' }
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`alert-in flex gap-3 rounded-xl p-3 text-sm ${tones[tone]}`}>
      <Icon name={tone === 'success' ? 'check' : 'alert'} className="mt-0.5 h-5 w-5 shrink-0" />
      <div>{title && <p className="font-semibold">{title}</p>}{children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}</div>
    </div>
  )
}

/* ---------- Layout pieces ---------- */
// The user's photo, or their initials on a blue circle when there is no photo
export function Avatar({ user, size = 40, className = '' }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.36) }
  return user.avatar
    ? <img src={user.avatar} alt="" style={style} className={`shrink-0 rounded-full object-cover ${className}`} />
    : <span aria-hidden="true" style={style} className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-bold text-white ${className}`}>{user.initials}</span>
}

// Big, warm greeting at the top of each dashboard: "Good evening, Khalid" with the name in brand blue
export function Greeting({ name, children }) {
  const { t } = useTranslation()
  const h = new Date().getHours()
  const part = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'
  return (
    <div className="mb-6">
      <h1 className="text-[30px] font-bold leading-tight tracking-tight sm:text-[36px]">
        {t(`greet.${part}`)}{t('greet.comma')}<span className="bg-gradient-to-r from-brand-600 to-brand-500 bg-clip-text text-transparent">{name}</span>
      </h1>
      {children && <div className="mt-1.5 text-[17px] text-ink-muted">{children}</div>}
    </div>
  )
}

// A friendly yes/no question in the app's own style (instead of the browser's pop-up)
export function ConfirmDialog({ open, title, text, confirmLabel, cancelLabel, danger, onConfirm, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      {text && <p className="muted">{text}</p>}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onClose}>{cancelLabel}</Button>
        <Button type="button" variant={danger ? 'danger' : 'primary'} onClick={() => { onClose(); onConfirm() }}>{confirmLabel}</Button>
      </div>
    </Dialog>
  )
}

export function Card({ className = '', children, ...props }) { return <section className={`card ${className}`} {...props}>{children}</section> }

export function Stat({ label, value, to }) {
  const inner = (<><p className="text-sm text-ink-muted">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></>)
  return to
    ? <Link to={to} className="card lift block hover:border-brand-600">{inner}</Link>
    : <div className="card">{inner}</div>
}

export function ListRow({ to, icon = 'building', title, subtitle, trailing }) {
  const body = (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name={icon} /></span>
      <span className="min-w-0 flex-1">
        <span dir="auto" className="block truncate text-start text-sm font-semibold">{title}</span>
        {subtitle && <span dir="auto" className="block truncate text-start text-sm text-ink-muted">{subtitle}</span>}
      </span>
      {trailing}
      {to && <span className="nudge"><Icon name="chevron" flip className="h-4 w-4 shrink-0 text-ink-muted" /></span>}
    </>
  )
  const cls = 'flex min-h-[64px] items-center gap-3 rounded-2xl border border-ink-line bg-white px-3.5 py-2.5'
  return <li className="rise">{to ? <Link to={to} className={`${cls} lift group hover:border-brand-600`}>{body}</Link> : <div className={cls}>{body}</div>}</li>
}
export const List = ({ children, label }) => <ul className="space-y-2" aria-label={label}>{children}</ul>

export function Tabs({ items, label }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-2">
        {items.map((it) => (
          <li key={it.to}>
            <NavLink end={it.end} to={it.to} className={({ isActive }) => `inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm ${isActive ? 'bg-ink font-semibold text-white' : 'border border-ink-line bg-white text-ink hover:border-brand-300'}`}>
              {it.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function FilterChips({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`min-h-[40px] rounded-full border px-3.5 text-sm font-medium ${value === o.value ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-line bg-white text-ink hover:border-brand-300'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function EmptyState({ icon = 'building', title, text, action }) {
  return (
    <div className="card flex flex-col items-center gap-3 py-10 text-center">
      <span className="float grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-700"><Icon name={icon} className="h-7 w-7" /></span>
      <h2 className="h-section">{title}</h2>
      <p className="muted max-w-sm">{text}</p>
      {action}
    </div>
  )
}

export function PageTitle({ children, sub, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="h-page">{children}</h1>{sub && <p className="muted mt-1">{sub}</p>}</div>
      {action}
    </div>
  )
}

/* ---------- Accessible dialog ---------- */
export function Dialog({ open, onClose, title, children }) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    const el = ref.current
    const focusables = () => el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    focusables()[0]?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab') {
        const f = [...focusables()]; const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.() }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-[#1B2230]/45 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className="dialog-in w-full max-w-md rounded-t-[26px] bg-white p-5 shadow-xl sm:rounded-[26px]">
        <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  )
}

/* ---------- Progress steps ---------- */
export function Steps({ steps, current, label }) {
  return (
    <ol className="space-y-3" aria-label={label}>
      {steps.map((s, i) => {
        const done = i < current, now = i === current
        return (
          <li key={s.label} className="flex items-center gap-3" aria-current={now ? 'step' : undefined}>
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold ${done ? 'border-brand-600 bg-brand-600 text-white' : now ? 'border-[6px] border-brand-600 bg-white text-transparent' : 'border-ink-line text-ink-muted'}`}>
              {done ? <Icon name="check" className="h-4 w-4" /> : i + 1}
            </span>
            <span className={`flex-1 text-sm ${now ? 'font-semibold' : done ? '' : 'text-ink-muted'}`}>{s.label}</span>
            <span className="text-xs text-ink-muted">{s.date}</span>
          </li>
        )
      })}
    </ol>
  )
}

/* ---------- Key wallet pieces ---------- */
// App icon: a landlord tag and a tenant tag on one ring (one shared record)
export function LogoMark({ className = 'h-8 w-8', light = false }) {
  const tile = light ? '#fff' : '#2C4F9E'
  const tag = light ? '#2C4F9E' : '#fff'
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={className}>
      <rect width="64" height="64" rx="16" fill={tile} />
      <g transform="translate(8 8) scale(.75)" fill={tag}>
        <circle cx="32" cy="12" r="7" fill="none" stroke={tag} strokeWidth="4" />
        <rect x="12" y="18" width="24" height="40" rx="9" opacity=".55" transform="rotate(-12 24 20)" />
        <rect x="28" y="18" width="24" height="40" rx="9" transform="rotate(12 40 20)" />
      </g>
    </svg>
  )
}

// The logo: the key tags icon, then the name with a house for the "a"
export function Wordmark({ className = 'text-[22px]', light = false, hopKey, mark = true }) {
  return (
    <span dir="ltr" className={`wordmark inline-flex items-center gap-[0.3em] font-logo font-bold leading-none tracking-[-0.02em] ${light ? 'text-white' : 'text-ink'} ${className}`}>
      <span className="sr-only">Tenancy</span>
      {mark && <LogoMark light={light} className="logo-mark h-[1.25em] w-[1.25em] shrink-0" />}
      <span aria-hidden="true" className="inline-flex items-baseline">Ten
        <svg key={hopKey} viewBox="0 0 44 40" className={`house mx-[0.02em] h-[0.6em] w-[0.66em] ${hopKey ? 'house-hop' : ''}`} focusable="false">
          <path d="M3 40V18L22 2l19 16v22z" fill={light ? '#fff' : '#2C4F9E'} />
          <rect x="17" y="24" width="10" height="16" rx="2" fill={light ? '#2C4F9E' : '#fff'} />
        </svg>ncy</span>
    </span>
  )
}

// A key tag used as a page header for one property or lease
export function KeyTag({ title, sub, badge, children, as: H = 'h1' }) {
  return (
    <div className="tag">
      <div className="flex items-center justify-between gap-3">
        <span className="tag-ring h-3.5 w-3.5" aria-hidden="true" />
        {badge}
      </div>
      <H dir="auto" className="mt-2 text-start text-2xl font-bold">{title}</H>
      {sub && <p dir="auto" className="mt-1 text-start text-sm text-brand-100">{sub}</p>}
      {children}
    </div>
  )
}

// Month strip: paid months as green chips, the current one in blue
export function MonthStrip({ items, label }) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {items.map((m) => (
        <li key={m.label} className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold ${m.current ? 'bg-brand-600 text-white' : m.status === 'paid' ? 'bg-ok-bg text-ok-fg' : m.status === 'late' ? 'bg-bad-bg text-bad-fg' : 'bg-warn-bg text-warn-fg'}`}>
          {m.label}{m.statusText && <span className="font-normal">: {m.statusText}</span>}
        </li>
      ))}
    </ul>
  )
}
