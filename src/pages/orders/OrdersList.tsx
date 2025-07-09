import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { listOrders } from '../../api/core'
import { ORDER_STATUSES, type OrderStatus } from '../../api/types'
import { PageHeader } from '../../components/PageHeader'
import { Pagination } from '../../components/Pagination'
import { EmptyState, ErrorState, Loading, Spinner } from '../../components/States'
import { StatusBadge } from '../../components/StatusBadge'
import { useAsync } from '../../hooks/useAsync'
import { useDebounced } from '../../hooks/useDebounced'
import { formatDateTime, formatMoney, humanize } from '../../utils/format'

export const PAGE_SIZE = 25

function parseStatus(value: string | null): OrderStatus | '' {
  return ORDER_STATUSES.includes(value as OrderStatus) ? (value as OrderStatus) : ''
}

export default function OrdersList() {
  const [params, setParams] = useSearchParams()
  const status = parseStatus(params.get('status'))
  const q = params.get('q') || ''
  const offset = Math.max(0, parseInt(params.get('offset') || '0', 10) || 0)

  const [search, setSearch] = useState(q)
  const debouncedSearch = useDebounced(search.trim(), 150)

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value)
      else next.delete(key)
    })
    setParams(next, { replace: true })
  }

  useEffect(() => {
    if (debouncedSearch !== q) update({ q: debouncedSearch || null, offset: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const orders = useAsync(
    (signal) => listOrders({ status, q: q || undefined, limit: PAGE_SIZE, offset }, signal),
    [status, q, offset],
  )

  const filtered = Boolean(status || q)

  return (
    <>
      <PageHeader
        title="Orders"
        actions={
          <Link to="/orders/new" className="btn btn-primary">
            New order
          </Link>
        }
      />

      <div className="toolbar">
        <input
          type="search"
          className="toolbar-search"
          placeholder="Search order number or reference"
          aria-label="Search orders"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => update({ status: e.target.value || null, offset: null })}
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </select>
        {orders.loading && orders.data && <Spinner small />}
      </div>

      <div className="card card-flush">
        {orders.loading && !orders.data ? (
          <Loading label="Loading orders…" />
        ) : orders.error ? (
          <ErrorState title="Could not load orders" error={orders.error} onRetry={orders.reload} />
        ) : orders.data && orders.data.items.length === 0 ? (
          filtered ? (
            <EmptyState
              title="No orders match your filters"
              action={
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSearch('')
                    setParams({}, { replace: true })
                  }}
                >
                  Clear filters
                </button>
              }
            />
          ) : (
            <EmptyState
              title="No orders yet"
              message="Orders created through the API or this console show up here."
              action={
                <Link to="/orders/new" className="btn btn-primary">
                  Create the first order
                </Link>
              }
            />
          )
        ) : orders.data ? (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Reference</th>
                  <th>Status</th>
                  <th>Ship to</th>
                  <th>Service</th>
                  <th className="num">Total</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {orders.data.items.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link to={`/orders/${order.id}`}>{order.order_number}</Link>
                    </td>
                    <td>{order.external_ref || <span className="muted">–</span>}</td>
                    <td>
                      <StatusBadge status={order.status} />
                    </td>
                    <td>
                      {order.ship_to?.name}
                      <div className="muted small">
                        {[order.ship_to?.city, order.ship_to?.country].filter(Boolean).join(', ')}
                      </div>
                    </td>
                    <td>{humanize(order.service_level)}</td>
                    <td className="num">{formatMoney(order.total_cents, order.currency)}</td>
                    <td>{formatDateTime(order.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              total={orders.data.total}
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
