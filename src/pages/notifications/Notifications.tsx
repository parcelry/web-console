import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { CustomerSelect } from '../../components/CustomerSelect'
import { PageHeader } from '../../components/PageHeader'
import { Tabs } from '../../components/Tabs'
import { DeliveryLog } from './DeliveryLog'
import { PreferencesForm } from './PreferencesForm'
import { Templates } from './Templates'
import { Webhooks } from './Webhooks'

type TabId = 'webhooks' | 'deliveries' | 'preferences' | 'templates'

export default function Notifications() {
  const { isStaff } = useAuth()
  const [params, setParams] = useSearchParams()
  const [customerId, setCustomerId] = useState('')

  const tabs: { id: TabId; label: string }[] = [
    { id: 'webhooks', label: 'Webhooks' },
    { id: 'deliveries', label: 'Delivery log' },
    { id: 'preferences', label: 'E-mail preferences' },
  ]
  if (isStaff) tabs.push({ id: 'templates', label: 'Templates' })

  const requested = params.get('tab') as TabId | null
  const tab = tabs.some((t) => t.id === requested) ? (requested as TabId) : 'webhooks'
  const needsCustomer = isStaff && (tab === 'webhooks' || tab === 'preferences')

  return (
    <>
      <PageHeader title="Notifications" subtitle="Webhooks and e-mails sent when orders and shipments change" />
      <Tabs tabs={tabs} active={tab} onChange={(id) => setParams(id === 'webhooks' ? {} : { tab: id }, { replace: true })} />

      {needsCustomer && (
        <div className="toolbar">
          <CustomerSelect value={customerId} onChange={setCustomerId} aria-label="Customer" />
        </div>
      )}

      {tab === 'webhooks' && <Webhooks isStaff={isStaff} customerId={customerId} />}
      {tab === 'deliveries' && <DeliveryLog />}
      {tab === 'preferences' && <PreferencesForm isStaff={isStaff} customerId={customerId} />}
      {tab === 'templates' && isStaff && <Templates />}
    </>
  )
}
