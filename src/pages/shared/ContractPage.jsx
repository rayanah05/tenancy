import { useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Card, Icon, LoadState, PageTitle } from '../../components/ui'
import { ContractTerms, WhatsAppButton } from '../../components/Contract'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/useLoad'
import EndingPanel from '../../components/Ending'

// The signed contract, for both sides. "Download PDF" uses the browser's print to PDF,
// which keeps Arabic text and right-to-left layout correct.
export default function ContractPage() {
  const { t } = useTranslation()
  const { leaseId } = useParams()
  const justSigned = useSearchParams()[0].get('signed') === '1'
  const { data, error, loading, reload } = useLoad(() => api(`/api/leases/${leaseId}`), [leaseId])
  if (!data) return <LoadState loading={loading} error={error} />
  const { lease: l, role } = data
  const other = role === 'landlord'
    ? { phone: l.tenantPhone, label: t('contract.waTenant'), text: t('contract.waHelloTenant', { property: l.property?.name }) }
    : { phone: l.landlordPhone, label: t('contract.waLandlord'), text: t('contract.waHelloLandlord', { property: l.property?.name }) }
  return (
    <div className="mx-auto max-w-3xl">
      <div className="print:hidden">
        <PageTitle action={<Button type="button" onClick={() => window.print()}><Icon name="download" className="h-4 w-4" />{t('contract.download')}</Button>}>
          {t('contract.title')}
        </PageTitle>
        {justSigned && <div className="mb-4"><Alert tone="success">{t('contract.signedNow')}</Alert></div>}
      </div>
      <Card className="print:border-0 print:p-0 print:shadow-none">
        <ContractTerms terms={l.terms} contract={l.contract} signatures={l.signatures} leaseId={l.id} tenantName={l.tenantName} fileUrl={`/api/leases/${l.id}/contract/file`} />
      </Card>
      <div className="mt-4 print:hidden">
        <WhatsAppButton phone={other.phone} text={other.text} label={other.label} />
      </div>
      <EndingPanel lease={l} role={role} onChange={reload} />
    </div>
  )
}
