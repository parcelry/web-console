import { useState, type FormEvent } from 'react'
import { ApiError, errorMessage } from '../../api/client'
import { adjustStock } from '../../api/inventory'
import type { StockItem, Warehouse } from '../../api/types'
import { CustomerSelect } from '../../components/CustomerSelect'
import { Field } from '../../components/Field'
import { Modal } from '../../components/Modal'
import { useToast } from '../../components/Toast'

interface Props {
  warehouses: Warehouse[]
  /** Pre-fills and locks customer, warehouse and SKU when adjusting from a stock row. */
  item: StockItem | null
  defaultCustomerId: string
  onClose: () => void
  onDone: () => void
}

const REASONS = ['Cycle count', 'Damaged', 'Lost', 'Found', 'Returned to merchant', 'Other']

export function AdjustStockDialog({ warehouses, item, defaultCustomerId, onClose, onDone }: Props) {
  const toast = useToast()
  const [customerId, setCustomerId] = useState(item?.customer_id || defaultCustomerId)
  const [warehouse, setWarehouse] = useState(item?.warehouse_code || warehouses[0]?.code || '')
  const [sku, setSku] = useState(item?.sku || '')
  const [delta, setDelta] = useState('')
  const [reason, setReason] = useState(REASONS[0])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const parsedDelta = /^[+-]?\d+$/.test(delta.trim()) ? parseInt(delta, 10) : null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!customerId) return setError('Select a customer.')
    if (!warehouse) return setError('Select a warehouse.')
    if (!sku.trim()) return setError('Enter a SKU.')
    if (parsedDelta === null || parsedDelta === 0) return setError('Enter a non-zero whole number, e.g. -3 or 12.')
    if (reason === 'Other' && !note.trim()) return setError('Describe the reason.')

    setBusy(true)
    setError(null)
    try {
      await adjustStock({
        customer_id: customerId,
        warehouse_code: warehouse,
        sku: sku.trim(),
        delta: parsedDelta,
        reason: reason === 'Other' ? note.trim() : note.trim() ? `${reason}: ${note.trim()}` : reason,
      })
      toast.success(`Stock for ${sku.trim()} adjusted by ${parsedDelta > 0 ? '+' : ''}${parsedDelta}`)
      onDone()
    } catch (err) {
      setBusy(false)
      setError(
        err instanceof ApiError && err.status === 409
          ? 'The adjustment would make available stock negative. Reserved stock cannot be removed.'
          : errorMessage(err, 'Could not adjust stock.'),
      )
    }
  }

  return (
    <Modal
      title="Adjust stock"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="adjust-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save adjustment'}
          </button>
        </>
      }
    >
      <form id="adjust-form" onSubmit={submit} noValidate>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <Field label="Customer" required>
          <CustomerSelect value={customerId} onChange={setCustomerId} disabled={Boolean(item)} />
        </Field>
        <div className="form-grid">
          <Field label="Warehouse" required>
            <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} disabled={Boolean(item)}>
              {item && !warehouses.some((w) => w.code === item.warehouse_code) && (
                <option value={item.warehouse_code}>{item.warehouse_code}</option>
              )}
              {warehouses.map((w) => (
                <option key={w.code} value={w.code}>
                  {w.code}
                </option>
              ))}
            </select>
          </Field>
          <Field label="SKU" required>
            <input value={sku} onChange={(e) => setSku(e.target.value)} readOnly={Boolean(item)} />
          </Field>
        </div>
        <div className="form-grid">
          <Field
            label="Change"
            required
            hint={item ? `Available now: ${item.available}` : 'Negative to remove, positive to add'}
          >
            <input value={delta} placeholder="-3" onChange={(e) => setDelta(e.target.value)} />
          </Field>
          <Field label="Reason" required>
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Note">
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        </Field>
      </form>
    </Modal>
  )
}
