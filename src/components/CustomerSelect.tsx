import { useEffect, useState } from 'react'
import { listCustomers } from '../api/core'
import { isAbort } from '../api/client'
import type { Customer } from '../api/types'

let cache: Customer[] | null = null

/** Staff-only: the customer list is fetched once per page load and shared. */
export function useCustomers(enabled: boolean): { customers: Customer[]; loading: boolean; failed: boolean } {
  const [customers, setCustomers] = useState<Customer[]>(cache || [])
  const [loading, setLoading] = useState(enabled && cache === null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!enabled || cache !== null) return
    const controller = new AbortController()
    listCustomers(controller.signal)
      .then((page) => {
        cache = page.items
        setCustomers(page.items)
        setLoading(false)
      })
      .catch((err) => {
        if (isAbort(err)) return
        setFailed(true)
        setLoading(false)
      })
    return () => controller.abort()
  }, [enabled])

  return { customers, loading, failed }
}

export function resetCustomerCache(): void {
  cache = null
}

interface Props {
  value: string
  onChange: (customerId: string) => void
  /** Label of the empty option; omit to force a choice. */
  allLabel?: string
  id?: string
  disabled?: boolean
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  'aria-label'?: string
}

export function CustomerSelect({ value, onChange, allLabel, ...rest }: Props) {
  const { customers, loading, failed } = useCustomers(true)
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
      <option value="">{loading ? 'Loading customers…' : failed ? 'Could not load customers' : allLabel || 'Select a customer…'}</option>
      {customers.map((customer) => (
        <option key={customer.id} value={customer.id}>
          {customer.name}
        </option>
      ))}
    </select>
  )
}
