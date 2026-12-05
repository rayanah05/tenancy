import { useTranslation } from 'react-i18next'
import { BankForm, SubPage } from './parts'

// Settings → Getting paid: the IBAN or Fawri+ name tenants see on their lease
export default function Payment() {
  const { t } = useTranslation()
  return <SubPage icon="bank" title={t('settings.gettingPaid')} sub={t('settings.bankSub')}><BankForm /></SubPage>
}
