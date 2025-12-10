import { useEffect, useState } from 'react'
import { errorMessage } from '../../api/client'
import { getPreferences, savePreferences } from '../../api/notifications'
import { NOTIFICATION_EVENTS, type Preferences } from '../../api/types'
import { EmptyState, ErrorState, Loading } from '../../components/States'
import { useToast } from '../../components/Toast'
import { useAsync } from '../../hooks/useAsync'

const EVENT_LABELS: Record<string, string> = {
  'order.confirmed': 'Order confirmed',
  'order.cancelled': 'Order cancelled',
  'shipment.shipped': 'Shipment shipped',
  'shipment.delivered': 'Shipment delivered',
  'shipment.exception': 'Shipment exception',
  'stock.low': 'Low stock',
}

interface Props {
  isStaff: boolean
  customerId: string
}

export function PreferencesForm({ isStaff, customerId }: Props) {
  const toast = useToast()
  const blocked = isStaff && !customerId
  const scope = isStaff ? customerId : undefined
  const loaded = useAsync(
    async (signal) => (blocked ? null : getPreferences(scope, signal)),
    [blocked, customerId],
  )
  const [prefs, setPrefs] = useState<Preferences | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setPrefs(loaded.data || null)
  }, [loaded.data])

  if (blocked) {
    return (
      <div className="card">
        <EmptyState title="Select a customer" message="E-mail preferences are stored per customer." />
      </div>
    )
  }
  if (loaded.loading && !prefs) return <div className="card"><Loading /></div>
  if (loaded.error) {
    return <div className="card"><ErrorState title="Could not load preferences" error={loaded.error} onRetry={loaded.reload} /></div>
  }
  if (!prefs) return null

  // An event without an explicit setting is on.
  const isOn = (type: string) => prefs.events[type] !== false

  const save = async () => {
    setBusy(true)
    try {
      const saved = await savePreferences(prefs, scope)
      if (saved && typeof saved.email_enabled === 'boolean') setPrefs({ email_enabled: saved.email_enabled, events: saved.events || {} })
      toast.success('Preferences saved')
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save preferences.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2>E-mail notifications</h2>
      </div>
      <label className="check check-strong">
        <input
          type="checkbox"
          checked={prefs.email_enabled}
          onChange={(e) => setPrefs({ ...prefs, email_enabled: e.target.checked })}
        />{' '}
        Send e-mail notifications to the account contact
      </label>
      <fieldset className="fieldset" disabled={!prefs.email_enabled}>
        <legend>Send an e-mail when</legend>
        {NOTIFICATION_EVENTS.map((type) => (
          <label key={type} className="check">
            <input
              type="checkbox"
              checked={isOn(type)}
              onChange={(e) => setPrefs({ ...prefs, events: { ...prefs.events, [type]: e.target.checked } })}
            />{' '}
            {EVENT_LABELS[type] || type}
          </label>
        ))}
      </fieldset>
      <p className="muted small">Webhooks are not affected by these settings.</p>
      <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>
        {busy ? 'Saving…' : 'Save preferences'}
      </button>
    </div>
  )
}
