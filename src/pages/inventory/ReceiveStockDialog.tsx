import { useState, type FormEvent } from 'react'
import { ApiError, errorMessage } from '../../api/client'
import { receiveStock } from '../../api/inventory'
import type { Warehouse } from '../../api/types'
import { CustomerSelect } from '../../components/CustomerSelect'
import { Field } from '../../components/Field'
import { Modal } from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { parseQuantity } from '../../utils/orderForm'

interface Props {
  warehouses: Warehouse[]
  defaultCustomerId: string
  onClose: () => void
  onDone: () => void
}

interface Line {
  key: number
  sku: string
  quantity: string
}

export function ReceiveStockDialog({ warehouses, defaultCustomerId, onClose, onDone }: Props) {
  const toast = useToast()
  const [customerId, setCustomerId] = useState(defaultCustomerId)
  const [warehouse, setWarehouse] = useState(warehouses[0]?.code || '')
  const [reference, setReference] = useState('')
  const [lines, setLines] = useState<Line[]>([{ key: 1, sku: '', quantity: '' }])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const setLine = (key: number, patch: Partial<Line>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const filled = lines.filter((line) => line.sku.trim())
    if (!customerId) return setError('Select a customer.')
    if (!warehouse) return setError('Select a warehouse.')
    if (!reference.trim()) return setError('Enter a reference, e.g. the delivery note number.')
    if (filled.length === 0) return setError('Add at least one line.')
    const parsed = filled.map((line) => ({ sku: line.sku.trim(), quantity: parseQuantity(line.quantity) }))
    if (parsed.some((line) => line.quantity === null)) return setError('Quantities must be whole numbers greater than 0.')

    setBusy(true)
    setError(null)
    try {
      await receiveStock({
        customer_id: customerId,
        warehouse_code: warehouse,
        reference: reference.trim(),
        lines: parsed.map((line) => ({ sku: line.sku, quantity: line.quantity as number })),
      })
      toast.success(`Receipt ${reference.trim()} booked`)
      onDone()
    } catch (err) {
      setBusy(false)
      setError(
        err instanceof ApiError && err.code === 'unknown_sku'
          ? err.message || 'One of the SKUs does not exist for this customer.'
          : errorMessage(err, 'Could not book the receipt.'),
      )
    }
  }

  return (
    <Modal
      title="Receive stock"
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="receive-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Booking…' : 'Book receipt'}
          </button>
        </>
      }
    >
      <form id="receive-form" onSubmit={submit} noValidate>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <div className="form-grid">
          <Field label="Customer" required>
            <CustomerSelect value={customerId} onChange={setCustomerId} />
          </Field>
          <Field label="Warehouse" required>
            <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)}>
              {warehouses.length === 0 && <option value="">No warehouses</option>}
              {warehouses.map((w) => (
                <option key={w.code} value={w.code}>
                  {w.code}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Reference" required hint="Delivery note or ASN number">
          <input value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <div className="lines">
          {lines.map((line, index) => (
            <div key={line.key} className="line-row">
              <div className="field">
                {index === 0 && <label htmlFor={`rc-sku-${line.key}`}>SKU</label>}
                <input
                  id={`rc-sku-${line.key}`}
                  aria-label={`SKU, line ${index + 1}`}
                  value={line.sku}
                  onChange={(e) => setLine(line.key, { sku: e.target.value })}
                />
              </div>
              <div className="field line-qty">
                {index === 0 && <label htmlFor={`rc-qty-${line.key}`}>Quantity</label>}
                <input
                  id={`rc-qty-${line.key}`}
                  aria-label={`Quantity, line ${index + 1}`}
                  inputMode="numeric"
                  value={line.quantity}
                  onChange={(e) => setLine(line.key, { quantity: e.target.value })}
                />
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                disabled={lines.length === 1}
                onClick={() => setLines((current) => current.filter((l) => l.key !== line.key))}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setLines((current) => [...current, { key: Math.max(...current.map((l) => l.key)) + 1, sku: '', quantity: '' }])}
        >
          Add line
        </button>
      </form>
    </Modal>
  )
}
