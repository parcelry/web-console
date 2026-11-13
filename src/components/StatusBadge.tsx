import { humanize } from '../utils/format'

type Tone = 'neutral' | 'info' | 'progress' | 'success' | 'warning' | 'danger'

const TONES: Record<string, Tone> = {
  // orders
  pending: 'neutral',
  on_hold: 'warning',
  confirmed: 'info',
  fulfilling: 'progress',
  shipped: 'progress',
  delivered: 'success',
  cancelled: 'danger',
  // shipments
  label_created: 'info',
  ready_for_pickup: 'info',
  in_transit: 'progress',
  voided: 'neutral',
  exception: 'danger',
  // deliveries
  sent: 'success',
  failed: 'warning',
  dead: 'danger',
  // misc
  active: 'success',
  inactive: 'neutral',
  suspended: 'warning',
  disabled: 'neutral',
}

export function statusTone(status: string): Tone {
  return TONES[status] || 'neutral'
}

export function StatusBadge({ status, label }: { status: string | null | undefined; label?: string }) {
  if (!status) return <span className="badge badge-neutral">–</span>
  return <span className={`badge badge-${statusTone(status)}`}>{label || humanize(status)}</span>
}
