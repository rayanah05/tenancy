import { useTranslation } from 'react-i18next'
import { ReceiptList } from '../landlord/PropertyReceipts'
import { tenantLease as l } from '../../data/mock'

export default function TenantReceipts() {
  const { t } = useTranslation()
  return <ReceiptList allLabel={t('receipts.downloadAll')} parties={{ property: `${l.property}, ${l.area}`, tenant: 'Khalid Al-Mannai', landlord: l.landlord }} />
}
