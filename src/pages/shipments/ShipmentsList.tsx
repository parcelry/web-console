import { Link, useSearchParams } from 'react-router-dom'
import { listShipments } from '../../api/shipping'
import { SHIPMENT_STATUSES, type ShipmentStatus } from '../../api/types'
import { PageHeader } from '../../components/PageHeader'
import { Pagination } from '../../components/Pagination'
import { EmptyState, ErrorState, Loading, Spinner } from '../../components/States'
import { StatusBadge } from '../../components/StatusBadge'
import { useAsync } from '../../hooks/useAsync'
import { formatDateTime, formatMoney, humanize } from '../../utils/format'

const PAGE_SIZE = 25

export default function ShipmentsList() {
  const [params, setParams] = useSearchParams()
  const rawStatus = params.get('status') || ''
  const status = SHIPMENT_STATUSES.includes(rawStatus as ShipmentStatus) ? (rawStatus as ShipmentStatus) : ''
  const offset = Math.max(0, parseInt(params.get('offset') || '0', 10) || 0)

  const shipments = useAsync((signal) => listShipments({ status, limit: PAGE_SIZE, offset }, signal), [status, offset])

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value)
      else next.delete(key)
    })
    setParams(next, { replace: true })
  }

  return (
    <>
      <PageHeader title="Shipments" />
      <div className="toolbar">
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => update({ status: e.target.value || null, offset: null })}
        >
          <option value="">All statuses</option>
          {SHIPMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </select>
        {shipments.loading && shipments.data && <Spinner small />}
      </div>

      <div className="card card-flush">
        {shipments.loading && !shipments.data ? (
          <Loading label="Loading shipments…" />
        ) : shipments.error ? (
          <ErrorState title="Could not load shipments" error={shipments.error} onRetry={shipments.reload} />
        ) : shipments.data && shipments.data.items.length === 0 ? (
          <EmptyState
            title={status ? `No ${humanize(status).toLowerCase()} shipments` : 'No shipments yet'}
            message="A shipment is created automatically once an order is confirmed."
          />
        ) : shipments.data ? (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th>Tracking no.</th>
                  <th>Order</th>
                  <th>Status</th>
                  <th>Carrier</th>
                  <th>Warehouse</th>
                  <th className="num">Cost</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {shipments.data.items.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link to={`/shipments/${s.id}`} className="mono">
                        {s.trackingNumber || 'pending'}
                      </Link>
                    </td>
                    <td>
                      <Link to={`/orders/${s.orderId}`}>{s.orderNumber || 'Order'}</Link>
                    </td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                    <td>
                      {s.carrier ? humanize(s.carrier) : '–'}
                      {s.service && <div className="muted small">{humanize(s.service)}</div>}
                    </td>
                    <td>{s.warehouseCode || '–'}</td>
                    <td className="num">{formatMoney(s.costCents, s.currency)}</td>
                    <td>{formatDateTime(s.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              total={shipments.data.total}
              limit={PAGE_SIZE}
              offset={offset}
              onChange={(next) => update({ offset: next ? String(next) : null })}
            />
          </>
        ) : null}
      </div>
    </>
  )
}
