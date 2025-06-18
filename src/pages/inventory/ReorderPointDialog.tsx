import { useState, type FormEvent } from 'react'
import { errorMessage } from '../../api/client'
import { setReorderPoint } from '../../api/inventory'
import type { StockItem } from '../../api/types'
import { Field } from '../../components/Field'
import { Modal } from '../../components/Modal'
import { useToast } from '../../components/Toast'

interface Props {
  item: StockItem
  isStaff: boolean
  onClose: () => void
  onDone: () => void
}

export function ReorderPointDialog({ item, isStaff, onClose, onDone }: Props) {
  const toast = useToast()
  const [value, setValue] = useState(String(item.reorder_point ?? 0))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!/^\d+$/.test(value.trim())) {
      setError('Enter a whole number, 0 or higher.')
      return
    }
    setBusy(true)
    try {
      await setReorderPoint(item.sku, parseInt(value, 10), isStaff ? item.customer_id : undefined)
      toast.success(`Reorder point for ${item.sku} updated`)
      onDone()
    } catch (err) {
      setBusy(false)
      setError(errorMessage(err, 'Could not update the reorder point.'))
    }
  }

  return (
    <Modal
      title={`Reorder point – ${item.sku}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="reorder-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <form id="reorder-form" onSubmit={submit} noValidate>
        <Field
          label="Reorder point"
          error={error || undefined}
          hint="A low-stock notification is sent when available stock drops to this level. Applies to all warehouses."
        >
          <input inputMode="numeric" value={value} autoFocus onChange={(e) => setValue(e.target.value)} />
        </Field>
      </form>
    </Modal>
  )
}
