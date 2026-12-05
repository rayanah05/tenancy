import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApp } from '../context/AppContext'
import { api, apiEnabled } from '../lib/api'
import { Avatar, FieldError, Icon } from './ui'

// Crops the chosen picture to a centred square and shrinks it to 256 px, so uploads stay small
function toSquare(file, size = 256) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const side = Math.min(img.width, img.height)
      const c = document.createElement('canvas')
      c.width = size; c.height = size
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')) }
    img.src = url
  })
}

// Big profile photo: hover shows "Change photo", the camera button does the same, and
// "Remove photo" appears only when there is a photo
export default function PhotoPicker() {
  const { t } = useTranslation()
  const { user, setUser, notify } = useApp()
  const input = useRef(null)
  const id = useId()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async (avatar) => {
    setBusy(true); setError('')
    try {
      if (apiEnabled) setUser((await api('/api/me', { method: 'PATCH', body: { avatar } })).user)
      else setUser({ ...user, avatar })
      notify(avatar ? t('photo.saved') : t('photo.removed'))
    } catch (err) { setError(err.details?.avatar || err.message) } finally { setBusy(false) }
  }
  const choose = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!/^image\/(png|jpeg)$/.test(file.type)) { setError(t('photo.errType')); return }
    try { await save(await toSquare(file)) } catch { setError(t('photo.errType')) }
  }

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-describedby={error ? `${id}-err` : undefined}
        className="group relative rounded-full focus-visible:outline-offset-4">
        <span className="sr-only">{t('photo.change')}</span>
        <Avatar user={user} size={150} className="shadow-[0_10px_26px_rgba(27,34,48,0.18)]" />
        <span aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-full bg-[#1B2230]/70 pb-6 text-sm font-bold text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
          <Icon name="camera" className="h-6 w-6" />{t('photo.change')}
        </span>
        <span aria-hidden="true" className="absolute bottom-1.5 end-1 grid h-11 w-11 place-items-center rounded-full border-4 border-white bg-brand-600 text-white shadow-md transition-transform duration-300 group-hover:scale-110">
          <Icon name="camera" className="h-5 w-5" />
        </span>
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={choose} />
      <p className="mt-1 text-xl font-bold">{user.name}</p>
      {user.avatar
        ? <button type="button" disabled={busy} onClick={() => save('')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-bad-fg hover:bg-bad-bg"><Icon name="trash" className="h-4 w-4" />{t('photo.remove')}</button>
        : <p className="muted">{t('photo.hint')}</p>}
      {error && <FieldError id={`${id}-err`}>{error}</FieldError>}
    </div>
  )
}
