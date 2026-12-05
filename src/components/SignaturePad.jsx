import { useCallback, useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from './ui'

export const emptySignature = (name = '') => ({ method: 'draw', image: '', text: name })
export const signatureReady = (s) => (s.method === 'draw' ? Boolean(s.image) : s.text.trim().length > 1)
export const signaturePayload = (s) => ({ signMethod: s.method, signature: s.method === 'draw' ? s.image : s.text.trim() })

// Sign by drawing (finger, pen or mouse) or by typing your name. Drawing is the default.
export default function SignaturePad({ value, onChange, error }) {
  const { t } = useTranslation()
  const id = useId()
  const canvas = useRef(null)
  const drawing = useRef(false)
  const draw = value.method === 'draw'

  const setup = useCallback(() => {
    const c = canvas.current
    if (!c) return
    const ctx = c.getContext('2d')
    ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1B3265'
  }, [])
  useEffect(setup, [draw, setup])

  const point = (e) => {
    const r = canvas.current.getBoundingClientRect()
    return [(e.clientX - r.left) * (canvas.current.width / r.width), (e.clientY - r.top) * (canvas.current.height / r.height)]
  }
  const down = (e) => {
    drawing.current = true
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const ctx = canvas.current.getContext('2d')
    ctx.beginPath(); ctx.moveTo(...point(e)); ctx.lineTo(...point(e)); ctx.stroke()
  }
  const move = (e) => {
    if (!drawing.current) return
    const ctx = canvas.current.getContext('2d')
    ctx.lineTo(...point(e)); ctx.stroke()
  }
  const up = () => {
    if (!drawing.current) return
    drawing.current = false
    onChange({ ...value, image: canvas.current.toDataURL('image/png') })
  }
  const clear = () => {
    canvas.current?.getContext('2d').clearRect(0, 0, canvas.current.width, canvas.current.height)
    onChange({ ...value, image: '' })
  }
  const tab = (method) => `min-h-[40px] flex-1 rounded-[9px] text-sm font-semibold ${value.method === method ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-muted hover:text-ink'}`

  return (
    <fieldset className="space-y-3" aria-describedby={error ? `${id}-err` : undefined}>
      <legend className="mb-2 text-sm font-semibold">{t('sign.title')}</legend>
      <div role="tablist" aria-label={t('sign.how')} className="flex gap-1 rounded-xl bg-[#E4E9F2] p-1">
        <button type="button" role="tab" aria-selected={draw} onClick={() => onChange({ ...value, method: 'draw', image: '' })} className={tab('draw')}>{t('sign.draw')}</button>
        <button type="button" role="tab" aria-selected={!draw} onClick={() => onChange({ ...value, method: 'type' })} className={tab('type')}>{t('sign.type')}</button>
      </div>
      {draw ? (
        <div>
          <div className="relative">
          <canvas ref={canvas} width={900} height={300} role="img" aria-label={t('sign.padLabel')}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            className={`block h-[170px] w-full touch-none rounded-[14px] border-2 border-dashed bg-white ${error ? 'border-bad-fg' : 'border-ink-field'} cursor-crosshair`} />
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-4 bottom-9 border-t border-[#C9D2DE]" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-3 start-4 text-xs text-ink-muted">{t('sign.line')}</span>
          <button type="button" onClick={clear} className="absolute end-2.5 top-2.5 min-h-[36px] rounded-[9px] border border-ink-field bg-white px-3 text-sm font-semibold hover:border-brand-300">{t('sign.clear')}</button>
          </div>
          <p className="mt-1.5 text-xs text-ink-muted">{t('sign.drawHint')}</p>
        </div>
      ) : (
        <div className="space-y-2">
          <label htmlFor={`${id}-name`} className="block text-sm font-medium">{t('sign.nameLabel')}</label>
          <input id={`${id}-name`} value={value.text} onChange={(e) => onChange({ ...value, text: e.target.value })} autoComplete="name"
            aria-invalid={error ? 'true' : undefined} aria-describedby={error ? `${id}-err` : undefined}
            className="min-h-[46px] w-full rounded-xl border border-ink-field bg-white px-3 text-[15px]" />
          <div aria-hidden="true" className="grid h-[100px] place-items-center rounded-[14px] border-2 border-dashed border-ink-field bg-white font-script text-[42px] text-brand-800">{value.text || ' '}</div>
        </div>
      )}
      {error && <FieldError id={`${id}-err`}>{error}</FieldError>}
    </fieldset>
  )
}
