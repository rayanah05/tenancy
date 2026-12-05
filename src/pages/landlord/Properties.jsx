import { useTranslation } from 'react-i18next'
import { ButtonLink, EmptyState, Icon, LoadState, PageTitle } from '../../components/ui'
import { listProperties } from '../../lib/landlord'
import { useLoad } from '../../lib/useLoad'
import KeyPocket from '../../components/KeyPocket'

export default function Properties() {
  const { t } = useTranslation()
  const { data: properties, error, loading } = useLoad(listProperties)
  // One way to add a property: the "Add a new key" tag inside the wallet (or the button when there are none yet)
  const add = <ButtonLink to="/landlord/properties/new"><Icon name="plus" className="h-4 w-4" />{t('landlord.addProperty')}</ButtonLink>
  return (
    <div className="max-w-2xl">
      <PageTitle>{t('nav.properties')}</PageTitle>
      {!properties ? <LoadState loading={loading} error={error} /> : properties.length === 0 ? (
        <EmptyState title={t('landlord.emptyTitle')} text={t('landlord.emptyText')} action={add} />
      ) : (
        <KeyPocket properties={properties} />
      )}
    </div>
  )
}
