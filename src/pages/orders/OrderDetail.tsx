import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, errorMessage } from '../../api/client'
import { cancelOrder, getOrder, getOrderEvents } from '../../api/core'
import { getTracking } from '../../api/shipping'
import { CANCELLABLE_STATUSES, type Shipment } from '../../api/types'
import { ConfirmDialog } from '../../components/Modal'
import { PageHeader } from '../../components/PageHeader'
import { ErrorState, Loading, Spinner } from '../../components/States'
import { StatusBadge } from '../../components/StatusBadge'
import { Timeline } from '../../components/Timeline'
import { useToast } from '../../components/Toast'
import { useAsync } from '../../hooks/useAsync'
import { formatAddress, formatDateTime, formatMoney, humanize } from '../../utils/format'

export default function OrderDetail() {
  const { id = '' } = useParams()
  const toast = useToast()
  const order = useAsync((signal) => getOrder(id, true, signal), [id])
  const events = useAsync((signal) => getOrderEvents(id, signal), [id])
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  if (order.loading && !order.data) return <Loading label="Loading order…" />
  if (order.error || !order.data) {
    const notFound = order.error instanceof ApiError && order.error.status === 404
    return (
      <>
        <PageHeader title="Order" back={{ to: '/orders', label: 'Orders' }} />
        <ErrorState
          title={notFound ? 'Order not found' : 'Could not load the order'}
          error={order.error}
          onRetry={notFound ? undefined : order.reload}
        />
      </>
    )
  }

  const o = order.data
  const canCancel = CANCELLABLE_STATUSES.includes(o.status)
  const shipments = o.shipments || []
  const shippingCents = o.total_cents - o.subtotal_cents

  const confirmCancel = async () => {
    setBusy(true)
    try {
      await cancelOrder(o.id, reason.trim() || undefined)
      toast.success(`Order ${o.order_number} cancelled`)
      setCancelling(false)
      setReason('')
    } catch (err) {
      const message =
        err instanceof ApiError && err.code === 'not_cancellable'
          ? 'This order can no longer be cancelled.'
          : errorMessage(err, 'Could not cancel the order.')
      toast.error(message)
      setCancelling(false)
    } finally {
      setBusy(false)
      order.reload()
      events.reload()
    }
  }

  return (
    <>
      <PageHeader
        back={{ to: '/orders', label: 'Orders' }}
        title={
          <>
            {o.order_number} <StatusBadge status={o.status} />
          </>
        }
        subtitle={
          <>
            Created {formatDateTime(o.created_at)}
            {o.external_ref && <> · Reference {o.external_ref}</>}
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => {
                order.reload()
                events.reload()
              }}
            >
              Refresh
            </button>
            {canCancel && (
              <button type="button" className="btn btn-danger" onClick={() => setCancelling(true)}>
                Cancel order
              </button>
            )}
          </>
        }
      />

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card card-flush">
            <div className="card-header">
              <h2>Lines</h2>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th className="num">Qty</th>
                  <th className="num">Unit price</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {o.lines.map((line) => (
                  <tr key={line.sku}>
                    <td className="mono">{line.sku}</td>
                    <td>{line.name}</td>
                    <td className="num">{line.quantity}</td>
                    <td className="num">{formatMoney(line.unit_price_cents, o.currency)}</td>
                    <td className="num">{formatMoney(line.line_total_cents, o.currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="num">
                    Subtotal
                  </td>
                  <td className="num">{formatMoney(o.subtotal_cents, o.currency)}</td>
                </tr>
                {shippingCents > 0 && (
                  <tr>
                    <td colSpan={4} className="num">
                      Shipping
                    </td>
                    <td className="num">{formatMoney(shippingCents, o.currency)}</td>
                  </tr>
                )}
                <tr className="table-total">
                  <td colSpan={4} className="num">
                    Total
                  </td>
                  <td className="num">{formatMoney(o.total_cents, o.currency)}</td>
                </tr>
              </tfoot>
            </table>
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Shipments</h2>
            </div>
            {o.shipments_error ? (
              <div className="alert alert-warning">
                Shipment details are temporarily unavailable.{' '}
                <button type="button" className="link" onClick={order.reload}>
                  Retry
                </button>
              </div>
            ) : shipments.length === 0 ? (
              <p className="card-empty">
                {o.status === 'cancelled' ? 'This order was not shipped.' : 'No shipment has been created yet.'}
              </p>
            ) : (
              shipments.map((shipment) => <ShipmentPanel key={shipment.id} shipment={shipment} />)
            )}
          </section>
        </div>

        <aside className="detail-side">
          <section className="card">
            <div className="card-header">
              <h2>Ship to</h2>
            </div>
            <address className="address">
              {formatAddress(o.ship_to as unknown as Record<string, string | null>).map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </address>
            {(o.ship_to.phone || o.ship_to.email) && (
              <p className="muted small">{[o.ship_to.phone, o.ship_to.email].filter(Boolean).join(' · ')}</p>
            )}
            <dl className="kv">
              <dt>Service level</dt>
              <dd>{humanize(o.service_level)}</dd>
              <dt>Warehouse</dt>
              <dd>{o.warehouse_code || '–'}</dd>
              <dt>Carrier</dt>
              <dd>{o.carrier ? humanize(o.carrier) : '–'}</dd>
              <dt>Tracking no.</dt>
              <dd className="mono">{o.tracking_number || '–'}</dd>
            </dl>
            {o.notes && (
              <>
                <h3 className="card-subtitle">Notes</h3>
                <p className="prewrap">{o.notes}</p>
              </>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Timeline</h2>
            </div>
            {events.loading && !events.data ? (
              <Loading />
            ) : events.error ? (
              <ErrorState title="Could not load the timeline" error={events.error} onRetry={events.reload} />
            ) : events.data && events.data.length > 0 ? (
              <Timeline
                entries={[...events.data]
                  .sort((a, b) => b.created_at.localeCompare(a.created_at))
                  .map((event) => ({
                    key: event.id,
                    title: event.message || humanize(event.type),
                    detail: event.message ? <span className="mono small">{event.type}</span> : undefined,
                    at: event.created_at,
                  }))}
              />
            ) : (
              <p className="card-empty">No events yet.</p>
            )}
          </section>
        </aside>
      </div>

      {cancelling && (
        <ConfirmDialog
          title={`Cancel order ${o.order_number}?`}
          message="Reserved stock is released and any unshipped label is voided. This cannot be undone."
          confirmLabel="Cancel order"
          danger
          busy={busy}
          onConfirm={confirmCancel}
          onCancel={() => setCancelling(false)}
        >
          <div className="field">
            <label htmlFor="cancel-reason">Reason (optional)</label>
            <input id="cancel-reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
          </div>
        </ConfirmDialog>
      )}
    </>
  )
}

function ShipmentPanel({ shipment }: { shipment: Shipment }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="subcard">
      <div className="subcard-header">
        <div>
          <Link to={`/shipments/${shipment.id}`} className="strong">
            {shipment.carrier ? humanize(shipment.carrier) : 'Shipment'}
            {shipment.service ? ` · ${humanize(shipment.service)}` : ''}
          </Link>{' '}
          <StatusBadge status={shipment.status} />
          <div className="muted small">
            {shipment.trackingNumber ? (
              shipment.trackingUrl ? (
                <a href={shipment.trackingUrl} target="_blank" rel="noreferrer" className="mono">
                  {shipment.trackingNumber}
                </a>
              ) : (
                <span className="mono">{shipment.trackingNumber}</span>
              )
            ) : (
              'No tracking number yet'
            )}
            {shipment.warehouseCode && <> · from {shipment.warehouseCode}</>}
          </div>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? 'Hide tracking' : 'Show tracking'}
        </button>
      </div>
      {open && <TrackingEvents shipmentId={shipment.id} />}
    </div>
  )
}

function TrackingEvents({ shipmentId }: { shipmentId: string }) {
  const tracking = useAsync((signal) => getTracking(shipmentId, signal), [shipmentId])
  if (tracking.loading && !tracking.data) return <Spinner small />
  if (tracking.error) return <ErrorState title="Could not load tracking" error={tracking.error} onRetry={tracking.reload} />
  if (!tracking.data || tracking.data.length === 0) return <p className="card-empty">No tracking events yet.</p>
  return (
    <Timeline
      entries={[...tracking.data]
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
        .map((event, index) => ({
          key: `${event.occurredAt}-${index}`,
          title: event.description || humanize(event.status),
          detail: event.location || undefined,
          at: event.occurredAt,
        }))}
    />
  )
}
