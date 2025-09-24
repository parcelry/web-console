import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, errorMessage } from '../../api/client'
import { getLabel, getShipment, getTracking, voidShipment } from '../../api/shipping'
import type { ShipmentStatus } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { ConfirmDialog } from '../../components/Modal'
import { PageHeader } from '../../components/PageHeader'
import { ErrorState, Loading } from '../../components/States'
import { StatusBadge } from '../../components/StatusBadge'
import { Timeline } from '../../components/Timeline'
import { useToast } from '../../components/Toast'
import { useAsync } from '../../hooks/useAsync'
import { formatAddress, formatDateTime, formatMoney, formatWeight, humanize } from '../../utils/format'

const VOIDABLE: ShipmentStatus[] = ['pending', 'label_created', 'ready_for_pickup']

export default function ShipmentDetail() {
  const { id = '' } = useParams()
  const { isStaff } = useAuth()
  const toast = useToast()
  const shipment = useAsync((signal) => getShipment(id, signal), [id])
  const tracking = useAsync((signal) => getTracking(id, signal), [id])
  const [showLabel, setShowLabel] = useState(false)
  const [confirmVoid, setConfirmVoid] = useState(false)
  const [busy, setBusy] = useState(false)

  if (shipment.loading && !shipment.data) return <Loading label="Loading shipment…" />
  if (shipment.error || !shipment.data) {
    const notFound = shipment.error instanceof ApiError && shipment.error.status === 404
    return (
      <>
        <PageHeader title="Shipment" back={{ to: '/shipments', label: 'Shipments' }} />
        <ErrorState
          title={notFound ? 'Shipment not found' : 'Could not load the shipment'}
          error={shipment.error}
          onRetry={notFound ? undefined : shipment.reload}
        />
      </>
    )
  }

  const s = shipment.data
  const hasLabel = s.status !== 'pending'

  const doVoid = async () => {
    setBusy(true)
    try {
      await voidShipment(s.id)
      toast.success('Shipment voided')
    } catch (err) {
      toast.error(
        err instanceof ApiError && err.status === 409
          ? 'This shipment has already left the warehouse and cannot be voided.'
          : errorMessage(err, 'Could not void the shipment.'),
      )
    } finally {
      setBusy(false)
      setConfirmVoid(false)
      shipment.reload()
      tracking.reload()
    }
  }

  return (
    <>
      <PageHeader
        back={{ to: '/shipments', label: 'Shipments' }}
        title={
          <>
            Shipment <span className="mono">{s.trackingNumber || ''}</span> <StatusBadge status={s.status} />
          </>
        }
        subtitle={
          <>
            For order <Link to={`/orders/${s.orderId}`}>{s.orderNumber || s.orderId}</Link> · created{' '}
            {formatDateTime(s.createdAt)}
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => {
                shipment.reload()
                tracking.reload()
              }}
            >
              Refresh
            </button>
            {isStaff && VOIDABLE.includes(s.status) && (
              <button type="button" className="btn btn-danger" onClick={() => setConfirmVoid(true)}>
                Void shipment
              </button>
            )}
          </>
        }
      />

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="card-header">
              <h2>Tracking</h2>
              {s.trackingUrl && (
                <a href={s.trackingUrl} target="_blank" rel="noreferrer">
                  Carrier tracking page
                </a>
              )}
            </div>
            {tracking.loading && !tracking.data ? (
              <Loading />
            ) : tracking.error ? (
              <ErrorState title="Could not load tracking" error={tracking.error} onRetry={tracking.reload} />
            ) : tracking.data && tracking.data.length > 0 ? (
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
            ) : (
              <p className="card-empty">No tracking events yet.</p>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Label</h2>
              {hasLabel && (
                <button type="button" className="btn btn-sm" onClick={() => setShowLabel((v) => !v)}>
                  {showLabel ? 'Hide label' : 'Show label'}
                </button>
              )}
            </div>
            {!hasLabel ? (
              <p className="card-empty">The label has not been purchased yet.</p>
            ) : showLabel ? (
              <LabelViewer shipmentId={s.id} trackingNumber={s.trackingNumber} />
            ) : (
              <p className="muted small">ZPL label for thermal printers.</p>
            )}
          </section>
        </div>

        <aside className="detail-side">
          <section className="card">
            <div className="card-header">
              <h2>Details</h2>
            </div>
            <dl className="kv">
              <dt>Carrier</dt>
              <dd>{s.carrier ? humanize(s.carrier) : '–'}</dd>
              <dt>Service</dt>
              <dd>{s.service ? humanize(s.service) : '–'}</dd>
              <dt>Cost</dt>
              <dd>{formatMoney(s.costCents, s.currency)}</dd>
              <dt>Weight</dt>
              <dd>{formatWeight(s.weightGrams)}</dd>
              <dt>Warehouse</dt>
              <dd>{s.warehouseCode || '–'}</dd>
              <dt>Shipped</dt>
              <dd>{formatDateTime(s.shippedAt)}</dd>
              <dt>Delivered</dt>
              <dd>{formatDateTime(s.deliveredAt)}</dd>
            </dl>
          </section>
          <section className="card">
            <div className="card-header">
              <h2>Ship to</h2>
            </div>
            <address className="address">
              {formatAddress(s.shipTo).map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </address>
          </section>
        </aside>
      </div>

      {confirmVoid && (
        <ConfirmDialog
          title="Void this shipment?"
          message="The label is cancelled at the carrier. The order stays open and needs a new shipment."
          confirmLabel="Void shipment"
          danger
          busy={busy}
          onConfirm={doVoid}
          onCancel={() => setConfirmVoid(false)}
        />
      )}
    </>
  )
}

function LabelViewer({ shipmentId, trackingNumber }: { shipmentId: string; trackingNumber: string | null }) {
  const toast = useToast()
  const label = useAsync((signal) => getLabel(shipmentId, signal), [shipmentId])

  if (label.loading && label.data === undefined) return <Loading label="Loading label…" />
  if (label.error) return <ErrorState title="Could not load the label" error={label.error} onRetry={label.reload} />
  const zpl = label.data || ''

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(zpl)
      toast.success('Label copied to clipboard')
    } catch {
      toast.error('Could not copy the label')
    }
  }

  const download = () => {
    const url = URL.createObjectURL(new Blob([zpl], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${trackingNumber || shipmentId}.zpl`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <div className="btn-row">
        <button type="button" className="btn btn-sm" onClick={copy}>
          Copy ZPL
        </button>
        <button type="button" className="btn btn-sm" onClick={download}>
          Download .zpl
        </button>
      </div>
      <pre className="code-block" aria-label="ZPL label">
        {zpl}
      </pre>
    </>
  )
}
