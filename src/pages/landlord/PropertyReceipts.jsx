import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Card, Dialog, EmptyState, Icon, List, ListRow } from '../../components/ui'
import { receipts } from '../../data/mock'

// What the receipt PDF looks like, shown before downloading
function ReceiptDoc({ r, parties }) {
  const { t } = useTranslation()
  const rows = [
    [t('receipts.property'), parties.property],
    [t('receipts.month'), r.month],
    [t('rent.amount'), t('common.bhd', { amount: r.amount })],
    [t('rent.paidOnLabel'), r.paidOn],
    [t('receipts.from'), parties.tenant],
    [t('receipts.to'), parties.landlord],
  ]
  return (
    <div className="rounded-2xl border border-dashed border-ink-field bg-white p-4">
      <div className="flex items-center justify-between">
        <span className="font-logo text-lg font-bold text-brand-700">Tenancy</span>
        <span className="text-sm font-semibold text-ink-muted">#{r.no}</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-y-2 border-t border-ink-line pt-3 text-sm">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-ink-muted">{k}</dt><dd className="text-end font-medium">{v}</dd></div>)}
      </dl>
      <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-ok-bg px-3 py-2 text-sm font-semibold text-ok-fg"><Icon name="check" className="h-4 w-4" />{t('receipts.confirmedBy', { name: parties.landlord })}</p>
    </div>
  )
}

export function ReceiptList({ allLabel, parties }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(null)
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <List label={t('receipts.title')}>
          {receipts.map((r) => (
            <ListRow key={r.no} icon="receipt" title={t('receipts.receipt', { no: r.no })} subtitle={`${r.month}${t('common.sep')}${t('common.bhd', { amount: r.amount })}`}
              trailing={<Button variant="ghost" className="!min-h-[36px] px-3" onClick={() => setOpen(r)} aria-label={`${t('receipts.view')}: ${t('receipts.receipt', { no: r.no })}`}><Icon name="eye" className="h-4 w-4" /><span className="hidden sm:inline">{t('receipts.view')}</span></Button>} />
          ))}
        </List>
      </div>
      <Card className="h-fit space-y-3 lg:col-span-2">
        <h2 className="h-section">{t('receipts.statement')}</h2>
        <p className="muted">{t('receipts.statementText')}</p>
        <Button variant="secondary" full><Icon name="download" className="h-4 w-4" />{allLabel}</Button>
      </Card>
      <Dialog open={!!open} onClose={() => setOpen(null)} title={open ? t('receipts.receipt', { no: open.no }) : ''}>
        {open && (
          <>
            <ReceiptDoc r={open} parties={parties} />
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => setOpen(null)}>{t('common.close')}</Button>
              <Button><Icon name="download" className="h-4 w-4" />{t('common.downloadPdf')}</Button>
            </div>
          </>
        )}
      </Dialog>
    </div>
  )
}

export default function PropertyReceipts() {
  const { t } = useTranslation()
  const { property: p } = useOutletContext()
  if (!p.tenant) return <EmptyState icon="receipt" title={t('receipts.title')} text={t('receipts.empty')} />
  return <ReceiptList allLabel={t('receipts.downloadStatement')} parties={{ property: `${p.name}, ${p.area}`, tenant: p.tenant, landlord: 'Khalid Al-Mannai' }} />
}
