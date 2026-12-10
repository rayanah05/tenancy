import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ReceiptList } from '../landlord/PropertyReceipts'
import { tenantLease as sample } from '../../data/mock'

export default function TenantReceipts() {
  const { t } = useTranslation()
  const { lease } = useOutletContext()
  return <ReceiptList leaseId={lease.id} allLabel={t('receipts.downloadAll')} parties={{ property: `${sample.property}, ${sample.area}`, tenant: 'Sara Ahmed', landlord: sample.landlord }} />
}