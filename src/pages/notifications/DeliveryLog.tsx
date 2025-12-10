import { useState } from 'react'
import { errorMessage } from '../../api/client'
import { listDeliveries, retryDelivery, type DeliveryParams } from '../../api/notifications'
import type { DeliveryStatus } from '../../api/types'
import { Pagination } from '../../components/Pagination'
import { EmptyState, ErrorState, Loading } from '../../components/States'
import { StatusBadge } from '../../components/StatusBadge'
import { useToast } from '../../components/Toast'
import { useAsync } from '../../hooks/useAsync'
import { formatDateTime } from '../../utils/format'

const PAGE_SIZE = 50
const STATUSES: DeliveryStatus[] = ['pending', 'sent', 'failed', 'dead']

export function DeliveryLog() {
  const toast = useToast()
  const [channel, setChannel] = useState<DeliveryParams['channel']>('')
  const [status, setStatus] = useState<DeliveryParams['status']>('')
  const [offset, setOffset] = useState(0)
  const [retrying, setRetrying] = useState<string | null>(null)

  const deliveries = useAsync(
    (signal) => listDeliveries({ channel, status, limit: PAGE_SIZE, offset }, signal),
    [channel, status, offset],
  )

  const retry = async (id: string) => {
    setRetrying(id)
    try {
      await retryDelivery(id)
      toast.success('Delivery queued for retry')
      deliveries.reload()
    } catch (err) {
      toast.error(errorMessage(err, 'Could not retry the delivery.'))
    } finally {
      setRetrying(null)
    }
  }

  return (
    <>
      <div className="toolbar">
        <select
          aria-label="Filter by channel"
          value={channel}
          onChange={(e) => {
            setChannel(e.target.value as DeliveryParams['channel'])
            setOffset(0)
          }}
        >
          <option value="">All channels</option>
          <option value="email">E-mail</option>
          <option value="webhook">Webhook</option>
        </select>
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as DeliveryParams['status'])
            setOffset(0)
          }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>
        <button type="button" className="btn" onClick={deliveries.reload}>
          Refresh
        </button>
      </div>

      <div className="card card-flush">
        {deliveries.loading && !deliveries.data ? (
          <Loading />
        ) : deliveries.error ? (
          <ErrorState title="Could not load the delivery log" error={deliveries.error} onRetry={deliveries.reload} />
        ) : deliveries.data && deliveries.data.items.length > 0 ? (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th>Created</th>
                  <th>Channel</th>
                  <th>Event</th>
                  <th>Recipient</th>
                  <th>Status</th>
                  <th className="num">Attempts</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {deliveries.data.items.map((d) => (
                  <tr key={d.id}>
                    <td>{formatDateTime(d.created_at)}</td>
                    <td>{d.channel === 'email' ? 'E-mail' : 'Webhook'}</td>
                    <td className="mono">{d.event_type}</td>
                    <td className="break">
                      {d.recipient}
                      {d.last_error && d.status !== 'sent' && <div className="small neg">{d.last_error}</div>}
                    </td>
                    <td>
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="num">{d.attempts}</td>
                    <td className="actions">
                      {(d.status === 'failed' || d.status === 'dead') && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={retrying === d.id}
                          onClick={() => retry(d.id)}
                        >
                          {retrying === d.id ? 'Retrying…' : 'Retry'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination total={deliveries.data.total} limit={PAGE_SIZE} offset={offset} onChange={setOffset} />
          </>
        ) : (
          <EmptyState
            title="No deliveries"
            message={channel || status ? 'Nothing matches your filters.' : 'E-mails and webhook calls are logged here.'}
          />
        )}
      </div>
    </>
  )
}
