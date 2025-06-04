import { Link } from 'react-router-dom'
import { listOrders, reportSummary } from '../api/core'
import { ORDER_STATUSES, type OrderStatus } from '../api/types'
import { PageHeader } from '../components/PageHeader'
import { ErrorState, Loading } from '../components/States'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../auth/AuthContext'
import { useAsync } from '../hooks/useAsync'
import { formatMoney, formatNumber, formatRelative, formatShortDay, humanize } from '../utils/format'

const OPEN_STATUSES: OrderStatus[] = ['pending', 'on_hold', 'confirmed', 'fulfilling']

export default function Dashboard() {
  const { isStaff } = useAuth()
  const summary = useAsync((signal) => reportSummary(signal), [])
  const recent = useAsync((signal) => listOrders({ limit: 8 }, signal), [])

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={isStaff ? 'All customers' : 'Your orders at a glance'}
        actions={
          <Link to="/orders/new" className="btn btn-primary">
            New order
          </Link>
        }
      />

      {summary.loading && !summary.data ? (
        <Loading />
      ) : summary.error ? (
        <ErrorState title="Could not load the summary" error={summary.error} onRetry={summary.reload} />
      ) : summary.data ? (
        <>
          <section className="stat-grid" aria-label="Orders by status">
            <div className="stat stat-total">
              <div className="stat-value">{formatNumber(summary.data.total)}</div>
              <div className="stat-label">Orders</div>
            </div>
            <div className="stat">
              <div className="stat-value">
                {formatNumber(OPEN_STATUSES.reduce((sum, s) => sum + (summary.data?.byStatus[s] || 0), 0))}
              </div>
              <div className="stat-label">Open</div>
            </div>
            {ORDER_STATUSES.map((status) => (
              <Link key={status} to={`/orders?status=${status}`} className="stat stat-link">
                <div className="stat-value">{formatNumber(summary.data?.byStatus[status] || 0)}</div>
                <div className="stat-label">{humanize(status)}</div>
              </Link>
            ))}
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Orders per day</h2>
              <span className="muted">Last 14 days</span>
            </div>
            <DailyChart days={summary.data.perDay} />
          </section>
        </>
      ) : null}

      <section className="card">
        <div className="card-header">
          <h2>Recent orders</h2>
          <Link to="/orders">View all</Link>
        </div>
        {recent.loading && !recent.data ? (
          <Loading />
        ) : recent.error ? (
          <ErrorState title="Could not load recent orders" error={recent.error} onRetry={recent.reload} />
        ) : recent.data && recent.data.items.length > 0 ? (
          <table className="table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Status</th>
                <th>Ship to</th>
                <th className="num">Total</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {recent.data.items.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link to={`/orders/${order.id}`}>{order.order_number}</Link>
                  </td>
                  <td>
                    <StatusBadge status={order.status} />
                  </td>
                  <td>{order.ship_to?.name}</td>
                  <td className="num">{formatMoney(order.total_cents, order.currency)}</td>
                  <td>{formatRelative(order.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="card-empty">No orders yet.</p>
        )}
      </section>
    </>
  )
}

function DailyChart({ days }: { days: { date: string; count: number }[] }) {
  if (days.length === 0) return <p className="card-empty">No orders in this period.</p>
  const max = Math.max(1, ...days.map((d) => d.count))
  return (
    <div className="chart" role="img" aria-label="Orders per day">
      {days.map((day) => (
        <div key={day.date} className="chart-col" title={`${day.date}: ${day.count}`}>
          <span className="chart-value">{day.count}</span>
          <div className="chart-bar" style={{ height: `${Math.max(2, (day.count / max) * 100)}%` }} />
          <span className="chart-label">{formatShortDay(day.date)}</span>
        </div>
      ))}
    </div>
  )
}
