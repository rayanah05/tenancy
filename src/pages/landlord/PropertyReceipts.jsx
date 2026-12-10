import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Card, Dialog, EmptyState, Icon, List, ListRow, LoadState } from '../../components/ui'
import { ReceiptCertificate } from '../../components/Receipt'
import { receipts as sampleReceipts } from '../../data/mock'
import { apiEnabled } from '../../lib/api'
import { listReceipts } from '../../lib/receipts'
import { monthLabel } from '../../lib/rent'
import { useLoad } from '../../lib/useLoad'

// The receipts to print, placed straight in <body>. While printing, index.css hides everything else.
function PrintOnly({ items }) {
  return createPortal(<div className="print-only">{items.map((r) => <ReceiptCertificate key={r.id} r={r} />)}</div>, document.body)
}

// leaseId: the lease to load in live mode. parties: the names the sample receipts use in prototype mode.
export function ReceiptList({ leaseId, allLabel, parties }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const live = useLoad(() => (apiEnabled && leaseId ? listReceipts(leaseId) : null), [leaseId])
  const [open, setOpen] = useState(null)
  const [printing, setPrinting] = useState(null)

  // Once the receipts to print are on the page, open the print window, then tidy up
  useEffect(() => {
    if (!printing) return undefined
    document.body.classList.add('printing')
    const done = () => { document.body.classList.remove('printing'); setPrinting(null) }
    window.addEventListener('afterprint', done, { once: true })
    window.print()
    return () => window.removeEventListener('afterprint', done)
  }, [printing])

  if (apiEnabled && !live.data) return <LoadState loading={live.loading} error={live.error} />

  // Live receipts carry the names copied in when they were issued; the sample uses the names passed in
  const list = apiEnabled
    ? live.data.map((r) => ({
        id: r.id, no: r.no, month: r.month, amount: r.amount, paidOn: r.paidOn, issuedAt: r.issuedAt,
        property: `${r.propertyName}, ${r.propertyAddress}`, tenant: r.tenantName, landlord: r.landlordName,
      }))
    : sampleReceipts.map((r) => ({ ...r, id: r.no, ...parties }))

  if (!list.length) return <EmptyState icon="receipt" title={t('receipts.title')} text={t('receipts.empty')} />

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <List label={t('receipts.title')}>
          {list.map((r) => (
            <ListRow key={r.id} icon="receipt" title={t('receipts.receipt', { no: r.no })} subtitle={`${monthLabel(r.month, lang)}${t('common.sep')}${t('common.bhd', { amount: r.amount })}`}
              trailing={<Button variant="ghost" className="!min-h-[36px] px-3" onClick={() => setOpen(r)} aria-label={`${t('receipts.view')}: ${t('receipts.receipt', { no: r.no })}`}><Icon name="eye" className="h-4 w-4" /><span className="hidden sm:inline">{t('receipts.view')}</span></Button>} />
          ))}
        </List>
      </div>
      <Card className="h-fit space-y-3 lg:col-span-2">
        <h2 className="h-section">{t('receipts.statement')}</h2>
        <p className="muted">{t('receipts.statementText')}</p>
        <Button variant="secondary" full onClick={() => setPrinting(list)}><Icon name="download" className="h-4 w-4" />{allLabel}</Button>
      </Card>
      <Dialog open={!!open} onClose={() => setOpen(null)} title={open ? t('receipts.receipt', { no: open.no }) : ''}>
        {open && (
          <>
            <ReceiptCertificate r={open} />
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => setOpen(null)}>{t('common.close')}</Button>
              <Button onClick={() => setPrinting([open])}><Icon name="download" className="h-4 w-4" />{t('common.downloadPdf')}</Button>
            </div>
          </>
        )}
      </Dialog>
      {printing && <PrintOnly items={printing} />}
    </div>
  )
}

export default function PropertyReceipts() {
  const { t } = useTranslation()
  const { property: p } = useOutletContext()
  if (!p.tenant) return <EmptyState icon="receipt" title={t('receipts.title')} text={t('receipts.empty')} />
  return <ReceiptList leaseId={p.lease?.id} allLabel={t('receipts.downloadStatement')} parties={{ property: `${p.name}, ${p.area}`, tenant: p.tenant, landlord: 'Khalid Al-Mannai' }} />
}