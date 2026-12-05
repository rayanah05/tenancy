import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Icon, Wordmark } from './ui'
import { openFile } from '../lib/api'
import { waLink } from '../lib/whatsapp'

const fmt = (d, lang) => new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-BH' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

const ORDINAL_AR = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة']

// Link printed as a QR code on the contract: anyone holding the paper can check it was signed as printed
export const verifyUrl = (leaseId, hash) => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/verify/${leaseId}/${hash}`

function useQr(text) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    if (!text) return undefined
    let live = true
    import('qrcode').then((q) => q.toDataURL(text, { margin: 1, width: 160, color: { dark: '#1B2230', light: '#FFFFFF' } }))
      .then((url) => { if (live) setSrc(url) }).catch(() => {})
    return () => { live = false }
  }, [text])
  return src
}

// The lease contract, always in English and Arabic side by side (Bahrain style), in a framed
// certificate layout. `terms` is the frozen snapshot from the server; `contract` holds the
// fingerprint and signature details; `signatures` the drawn signature images.
export function ContractTerms({ terms, contract, signatures, tenantName, fileUrl, leaseId }) {
  const { t, i18n } = useTranslation()
  const en = i18n.getFixedT('en')
  const ar = i18n.getFixedT('ar')
  const [fileError, setFileError] = useState('')
  const p = terms.property
  const clause = (tr, lang) => [
    [tr('contract.cProperty'), tr('contract.cPropertyText', { name: p.name, address: p.address, type: tr(`landlord.${p.type}`), bedrooms: p.bedrooms })],
    [tr('contract.cTerm'), tr('contract.cTermText', { start: fmt(terms.start, lang), end: fmt(terms.end, lang) })],
    [tr('contract.cRent'), tr('contract.cRentText', { amount: terms.rent, day: terms.dueDay })],
    [tr('contract.cRepairs'), tr('contract.cRepairsText')],
    [tr('contract.cEnding'), tr('contract.cEndingText', { days: terms.cancellation.noticeDays })],
  ]
  const enC = clause(en, 'en')
  const arC = clause(ar, 'ar')
  if (terms.extraTerms) {
    enC.push([en('contract.cExtra'), terms.extraTerms])
    arC.push([ar('contract.cExtra'), terms.extraTerms])
  }
  const signed = contract?.landlordSignedAt && contract?.tenantSignedAt
  const qr = useQr(signed && leaseId ? verifyUrl(leaseId, contract.hash) : '')
  const open = async () => {
    setFileError('')
    try { await openFile(fileUrl) } catch (err) { setFileError(err.message) }
  }
  const party = [
    [en('contract.pLandlord'), terms.landlord.name, ar('contract.pLandlord')],
    [en('contract.pTenant'), tenantName || terms.tenantEmail, ar('contract.pTenant')],
    ...(contract ? [[en('contract.pId'), <bdi key="id" className="font-mono text-[13px]">{contract.hash.slice(0, 16)}</bdi>, ar('contract.pId')]] : []),
  ]
  return (
    <article dir="ltr" className="contract rounded-[4px] border-[3px] border-double border-brand-600 bg-white p-4 font-serif text-ink sm:p-7">
      <header className="flex flex-col items-center gap-1 text-center">
        <Wordmark className="text-[24px]" />
        <p className="mt-1 text-[11px] tracking-[0.25em] text-brand-700">KINGDOM OF BAHRAIN<span lang="ar" className="ms-4 font-naskh text-[12px] tracking-normal">مملكة البحرين</span></p>
        <h2 className="mt-2 text-[22px] font-bold uppercase tracking-wide sm:text-[24px]">{en('contract.title')}</h2>
        <p lang="ar" dir="rtl" className="font-naskh text-[22px] font-bold">{ar('contract.title')}</p>
        <span className="mt-1 h-0.5 w-32 bg-brand-600" aria-hidden="true" />
      </header>

      <table className="mt-5 w-full border-collapse text-[13px]">
        <tbody>{party.map(([e, v, a]) => (
          <tr key={e}>
            <th scope="row" className="w-1/4 border border-[#D3DDEE] bg-brand-50 px-2 py-1.5 text-start font-sans font-bold">{e}</th>
            <td dir="auto" className="border border-[#D3DDEE] px-2 py-1.5 text-center font-sans">{v}</td>
            <th scope="row" lang="ar" dir="rtl" className="w-1/4 border border-[#D3DDEE] bg-brand-50 px-2 py-1.5 text-start font-naskh font-bold">{a}</th>
          </tr>
        ))}</tbody>
      </table>

      {terms.kind === 'upload' && terms.file && (
        <div className="mt-4 rounded-lg border border-brand-200 bg-brand-50 p-4 font-sans">
          <p className="font-semibold">{t('contract.uploadedTitle')}</p>
          <p className="mt-1 text-sm">{t('contract.uploadedText')}</p>
          {fileError && <div className="mt-2"><Alert>{fileError}</Alert></div>}
          <Button type="button" variant="secondary" className="mt-3" onClick={open}><Icon name="download" className="h-4 w-4" />{t('contract.openPdf', { name: terms.file.name })}</Button>
        </div>
      )}

      <ol className="mt-4">
        {enC.map(([eh, et], i) => (
          <li key={eh} className="grid grid-cols-1 gap-3 border-b border-[#E3E9F3] py-2.5 sm:grid-cols-[1fr_1px_1fr] sm:gap-5">
            <div lang="en">
              <p className="text-[10px] font-bold tracking-[0.2em] text-brand-600">ARTICLE {i + 1}</p>
              <h3 className="text-[14px] font-bold">{eh}</h3>
              <p className="whitespace-pre-line text-[13px] leading-relaxed text-[#2A3342]">{et}</p>
            </div>
            <span className="hidden bg-[#D3DDEE] sm:block" aria-hidden="true" />
            <div lang="ar" dir="rtl" className="font-naskh">
              <p className="text-[12px] font-bold text-brand-600">المادة {ORDINAL_AR[i] || i + 1}</p>
              <h3 className="text-[15px] font-bold">{arC[i][0]}</h3>
              <p dir={terms.extraTerms && i === enC.length - 1 ? 'auto' : undefined} className="whitespace-pre-line text-[14px] leading-relaxed text-[#2A3342]">{arC[i][1]}</p>
            </div>
          </li>
        ))}
      </ol>

      {contract && (
        <>
          <section className="mt-6 grid grid-cols-1 items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
            <SignatureBox en={en('contract.pLandlord')} ar={ar('contract.pLandlord')} name={contract.landlordSignedName} at={contract.landlordSignedAt} image={signatures?.landlord} />
            {signed ? (
              <div className="stamp-in mx-auto grid h-[88px] w-[88px] -rotate-[8deg] place-items-center rounded-full border-2 border-brand-600 text-center font-sans text-[9px] font-bold leading-tight tracking-wider text-brand-600">
                <span>SIGNED BY<br />BOTH SIDES<br /><span lang="ar" className="font-naskh text-[10px] tracking-normal">موقّع من الطرفين</span><br />{fmtShort(contract.tenantSignedAt)}</span>
              </div>
            ) : <span className="hidden sm:block sm:w-[88px]" />}
            <SignatureBox en={en('contract.pTenant')} ar={ar('contract.pTenant')} name={contract.tenantSignedName} at={contract.tenantSignedAt} image={signatures?.tenant} />
          </section>
          <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E9F3] pt-3 font-sans text-[11px] text-brand-700">
            <div className="flex items-center gap-3">
              {qr && <a href={verifyUrl(leaseId, contract.hash)} target="_blank" rel="noopener noreferrer" aria-label={t('verify.open')}><img src={qr} alt="" className="h-[60px] w-[60px]" /></a>}
              <div className="leading-relaxed">
                {qr && <><b className="text-[12px]">Scan to verify this contract</b><br /><span lang="ar" dir="rtl" className="font-naskh text-[12px]">امسح الرمز للتحقق من العقد</span><br /></>}
                Fingerprint <bdi className="font-mono">{contract.hash.slice(0, 16)}</bdi>
              </div>
            </div>
            <span>Generated by Tenancy</span>
          </footer>
        </>
      )}
    </article>
  )
}

const fmtShort = (d) => new Date(d).toLocaleDateString('en-GB', { timeZone: 'UTC' })

function SignatureBox({ en, ar, name, at, image }) {
  return (
    <div className="rounded-md border border-[#B9C8E4] px-3 py-2.5 font-sans">
      <div className="flex justify-between text-[11px] font-bold tracking-wider text-brand-700"><span className="uppercase">{en}</span><span lang="ar" dir="rtl" className="font-naskh text-[12px] tracking-normal">{ar}</span></div>
      {name ? (<>
        <div className="flex h-[54px] items-end">
          {image ? <img src={image} alt={`Signature of ${name}`} className="h-full max-w-full object-contain object-left" />
            : <span className="font-script text-[30px] leading-none text-brand-800">{name}</span>}
        </div>
        <div className="border-t border-ink" />
        <p dir="auto" className="mt-1 font-serif text-[14px] font-bold">{name}</p>
        <p className="text-[11px] text-ink-muted">Signed electronically on {fmt(at, 'en')}</p>
      </>) : <p className="flex h-[96px] items-center text-sm text-ink-muted">Not signed yet<span lang="ar" className="ms-2 font-naskh">لم يوقّع بعد</span></p>}
    </div>
  )
}

// A "Message on WhatsApp" link. Hidden when there is no number.
export function WhatsAppButton({ phone, text, label, full, anyone = false }) {
  // anyone: no number needed, WhatsApp lets the user pick the chat
  if (!phone && !anyone) return null
  return (
    <a href={waLink(phone, text)} target="_blank" rel="noopener noreferrer"
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-ink-field bg-white px-4 text-sm font-semibold text-ink hover:bg-ink-soft ${full ? 'w-full' : ''}`}>
      <WhatsAppIcon />{label}
    </a>
  )
}

export function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="h-5 w-5 text-[#1B7F4B]" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.7-1.2 2.2 2.2 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z" />
    </svg>
  )
}
