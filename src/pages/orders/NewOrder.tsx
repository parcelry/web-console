import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError, errorMessage, isAbort } from '../../api/client'
import { createOrder, listProducts, quoteOrder } from '../../api/core'
import type { Product, Quote } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { CustomerSelect } from '../../components/CustomerSelect'
import { Field } from '../../components/Field'
import { PageHeader } from '../../components/PageHeader'
import { Spinner } from '../../components/States'
import { useToast } from '../../components/Toast'
import { useAsync } from '../../hooks/useAsync'
import { useDebounced } from '../../hooks/useDebounced'
import { formatMoney, humanize } from '../../utils/format'
import { newIdempotencyKey } from '../../utils/idempotency'
import {
  emptyDraft,
  emptyLine,
  hasErrors,
  parseQuantity,
  toOrderPayload,
  toQuoteRequest,
  validateOrder,
  type OrderDraft,
  type OrderErrors,
} from '../../utils/orderForm'

type ShipToField = keyof OrderDraft['shipTo']

export default function NewOrder() {
  const { isStaff } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [draft, setDraft] = useState<OrderDraft>(emptyDraft)
  const [errors, setErrors] = useState<OrderErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  // One key per form: a retry after a network error must not create a second order.
  const idempotencyKey = useRef(newIdempotencyKey())

  const customerId = isStaff ? draft.customerId : ''
  const products = useAsync<Product[]>(
    async (signal) => {
      if (isStaff && !customerId) return []
      const page = await listProducts({ customer_id: customerId || undefined, limit: 200 }, signal)
      return page.items.filter((p) => p.active)
    },
    [isStaff, customerId],
  )
  const productBySku = useMemo(() => {
    const map = new Map<string, Product>()
    products.data?.forEach((p) => map.set(p.sku, p))
    return map
  }, [products.data])

  const change = (patch: Partial<OrderDraft>) => {
    setDraft((current) => {
      const next = { ...current, ...patch }
      if (submitted) setErrors(validateOrder(next, { requireCustomer: isStaff }))
      return next
    })
  }
  const changeShipTo = (field: ShipToField, value: string) => change({ shipTo: { ...draft.shipTo, [field]: value } })
  const changeLine = (key: string, patch: { sku?: string; quantity?: string }) =>
    change({ lines: draft.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) })

  // ---- live quote ----
  const quoteRequest = useMemo(() => toQuoteRequest(draft, { includeCustomer: isStaff }), [draft, isStaff])
  const quoteKey = useDebounced(quoteRequest ? JSON.stringify(quoteRequest) : '', 500)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [quoteError, setQuoteError] = useState<string | null>(null)
  const [quoting, setQuoting] = useState(false)

  useEffect(() => {
    if (!quoteKey) {
      setQuote(null)
      setQuoteError(null)
      setQuoting(false)
      return
    }
    const controller = new AbortController()
    setQuoting(true)
    quoteOrder(JSON.parse(quoteKey), controller.signal)
      .then((result) => {
        setQuote(result)
        setQuoteError(null)
        setQuoting(false)
      })
      .catch((err) => {
        if (isAbort(err)) return
        setQuote(null)
        setQuoteError(
          err instanceof ApiError && err.code === 'unknown_sku'
            ? 'One of the SKUs is unknown or inactive.'
            : errorMessage(err, 'Could not get a quote.'),
        )
        setQuoting(false)
      })
    return () => controller.abort()
  }, [quoteKey])

  const shortages = quote?.availability?.filter((a) => a.available < a.requested) || []

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    const validation = validateOrder(draft, { requireCustomer: isStaff })
    setErrors(validation)
    if (hasErrors(validation)) {
      setFormError('Please fix the highlighted fields.')
      return
    }
    setBusy(true)
    setFormError(null)
    try {
      const order = await createOrder(toOrderPayload(draft, { includeCustomer: isStaff }), idempotencyKey.current)
      idempotencyKey.current = newIdempotencyKey()
      toast.success(
        order.status === 'on_hold'
          ? `Order ${order.order_number} created and put on hold: not enough stock`
          : `Order ${order.order_number} created`,
      )
      navigate(`/orders/${order.id}`)
    } catch (err) {
      setBusy(false)
      if (err instanceof ApiError && err.code === 'unknown_sku') {
        setFormError(err.message || 'One of the SKUs is unknown or inactive.')
      } else {
        setFormError(errorMessage(err, 'Could not create the order.'))
      }
    }
  }

  const lineErrors = errors.lineErrors || {}

  return (
    <>
      <PageHeader title="New order" back={{ to: '/orders', label: 'Orders' }} />
      <form className="form-layout" onSubmit={submit} noValidate>
        <div className="form-main">
          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}

          {isStaff && (
            <section className="card">
              <div className="card-header">
                <h2>Customer</h2>
              </div>
              <Field label="Customer" required error={errors.customerId}>
                <CustomerSelect
                  value={draft.customerId}
                  onChange={(value) => change({ customerId: value, lines: [emptyLine()] })}
                />
              </Field>
            </section>
          )}

          <section className="card">
            <div className="card-header">
              <h2>Lines</h2>
              {products.loading && <Spinner small />}
            </div>
            {products.error ? (
              <div className="alert alert-warning">
                Could not load the product list; type SKUs manually.{' '}
                <button type="button" className="link" onClick={products.reload}>
                  Retry
                </button>
              </div>
            ) : null}
            <datalist id="order-skus">
              {products.data?.map((p) => (
                <option key={p.id} value={p.sku}>
                  {p.name}
                </option>
              ))}
            </datalist>
            {errors.lines && <p className="field-error">{errors.lines}</p>}
            <div className="lines">
              {draft.lines.map((line, index) => {
                const product = productBySku.get(line.sku.trim())
                const quantity = parseQuantity(line.quantity)
                return (
                  <div key={line.key} className="line-row">
                    <div className={lineErrors[line.key] ? 'field field-invalid' : 'field'}>
                      {index === 0 && <label htmlFor={`sku-${line.key}`}>SKU</label>}
                      <input
                        id={`sku-${line.key}`}
                        aria-label={`SKU, line ${index + 1}`}
                        list="order-skus"
                        placeholder="SKU"
                        autoComplete="off"
                        value={line.sku}
                        onChange={(e) => changeLine(line.key, { sku: e.target.value })}
                      />
                      {lineErrors[line.key] ? (
                        <p className="field-error">{lineErrors[line.key]}</p>
                      ) : (
                        product && <p className="field-hint">{product.name}</p>
                      )}
                    </div>
                    <div className="field line-qty">
                      {index === 0 && <label htmlFor={`qty-${line.key}`}>Quantity</label>}
                      <input
                        id={`qty-${line.key}`}
                        aria-label={`Quantity, line ${index + 1}`}
                        inputMode="numeric"
                        value={line.quantity}
                        onChange={(e) => changeLine(line.key, { quantity: e.target.value })}
                      />
                    </div>
                    <div className="line-total">
                      {product && quantity ? formatMoney(product.unit_price_cents * quantity, product.currency) : ''}
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      aria-label={`Remove line ${index + 1}`}
                      disabled={draft.lines.length === 1}
                      onClick={() => change({ lines: draft.lines.filter((l) => l.key !== line.key) })}
                    >
                      Remove
                    </button>
                  </div>
                )
              })}
            </div>
            <button type="button" className="btn btn-sm" onClick={() => change({ lines: [...draft.lines, emptyLine()] })}>
              Add line
            </button>
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Ship to</h2>
            </div>
            <div className="form-grid">
              <Field label="Recipient name" required error={errors.name}>
                <input value={draft.shipTo.name} onChange={(e) => changeShipTo('name', e.target.value)} />
              </Field>
              <Field label="Company">
                <input value={draft.shipTo.company} onChange={(e) => changeShipTo('company', e.target.value)} />
              </Field>
              <Field label="Address line 1" required error={errors.line1}>
                <input value={draft.shipTo.line1} onChange={(e) => changeShipTo('line1', e.target.value)} />
              </Field>
              <Field label="Address line 2">
                <input value={draft.shipTo.line2} onChange={(e) => changeShipTo('line2', e.target.value)} />
              </Field>
              <Field label="City" required error={errors.city}>
                <input value={draft.shipTo.city} onChange={(e) => changeShipTo('city', e.target.value)} />
              </Field>
              <Field label="Region" required error={errors.region}>
                <input value={draft.shipTo.region} onChange={(e) => changeShipTo('region', e.target.value)} />
              </Field>
              <Field label="Postal code" required error={errors.postalCode}>
                <input value={draft.shipTo.postalCode} onChange={(e) => changeShipTo('postalCode', e.target.value)} />
              </Field>
              <Field label="Country" required error={errors.country} hint="ISO 2-letter code, e.g. NL">
                <input
                  value={draft.shipTo.country}
                  maxLength={2}
                  onChange={(e) => changeShipTo('country', e.target.value.toUpperCase())}
                />
              </Field>
              <Field label="Phone">
                <input type="tel" value={draft.shipTo.phone} onChange={(e) => changeShipTo('phone', e.target.value)} />
              </Field>
              <Field label="E-mail" error={errors.email} hint="Receives shipped and delivered e-mails">
                <input type="email" value={draft.shipTo.email} onChange={(e) => changeShipTo('email', e.target.value)} />
              </Field>
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Options</h2>
            </div>
            <div className="form-grid">
              <Field label="Service level">
                <select
                  value={draft.serviceLevel}
                  onChange={(e) => change({ serviceLevel: e.target.value === 'express' ? 'express' : 'standard' })}
                >
                  <option value="standard">Standard</option>
                  <option value="express">Express</option>
                </select>
              </Field>
              <Field label="Your reference" error={errors.externalRef} hint="Shown on the order and searchable">
                <input value={draft.externalRef} onChange={(e) => change({ externalRef: e.target.value })} />
              </Field>
            </div>
            <Field label="Notes" error={errors.notes}>
              <textarea rows={3} value={draft.notes} onChange={(e) => change({ notes: e.target.value })} />
            </Field>
          </section>
        </div>

        <aside className="form-side">
          <section className="card quote" aria-label="Quote">
            <div className="card-header">
              <h2>Quote</h2>
              {quoting && <Spinner small />}
            </div>
            {quoteError ? (
              <div className="alert alert-warning">{quoteError}</div>
            ) : quote ? (
              <>
                <dl className="kv">
                  <dt>Subtotal</dt>
                  <dd>{formatMoney(quote.subtotal_cents, quote.currency)}</dd>
                  <dt>Shipping</dt>
                  <dd>
                    {quote.shipping_cents === null ? (
                      <span className="muted">Unavailable</span>
                    ) : (
                      formatMoney(quote.shipping_cents, quote.currency)
                    )}
                  </dd>
                  <dt className="strong">Total</dt>
                  <dd className="strong">{formatMoney(quote.total_cents, quote.currency)}</dd>
                </dl>
                {quote.shipping_cents === null ? (
                  <p className="muted small">
                    Shipping rates are temporarily unavailable. The total excludes shipping; you can still place the
                    order.
                  </p>
                ) : (
                  quote.carrier && (
                    <p className="muted small">
                      Ships with {humanize(quote.carrier)}
                      {quote.service ? ` (${humanize(quote.service)})` : ''}
                    </p>
                  )
                )}
                {shortages.length > 0 && (
                  <div className="alert alert-warning">
                    Not enough stock; the order will be put on hold until stock arrives.
                    <ul className="plain-list">
                      {shortages.map((s) => (
                        <li key={s.sku}>
                          <span className="mono">{s.sku}</span>: {s.requested} requested, {s.available} available
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="muted small">Add a line and a destination to see pricing and availability.</p>
            )}
          </section>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Creating…' : 'Create order'}
          </button>
        </aside>
      </form>
    </>
  )
}
