import type { Address, NewOrder, OrderLineInput, QuoteRequest, ServiceLevel } from '../api/types'

export interface LineDraft {
  key: string
  sku: string
  quantity: string
}

export interface OrderDraft {
  customerId: string
  externalRef: string
  serviceLevel: ServiceLevel
  notes: string
  lines: LineDraft[]
  shipTo: {
    name: string
    company: string
    line1: string
    line2: string
    city: string
    region: string
    postalCode: string
    country: string
    phone: string
    email: string
  }
}

export type OrderErrors = Partial<
  Record<
    | 'customerId'
    | 'lines'
    | 'name'
    | 'line1'
    | 'city'
    | 'region'
    | 'postalCode'
    | 'country'
    | 'email'
    | 'externalRef'
    | 'notes',
    string
  >
> & { lineErrors?: Record<string, string> }

export const MAX_LINE_QUANTITY = 10000

let lineSeq = 0

export function emptyLine(): LineDraft {
  lineSeq += 1
  return { key: `line-${lineSeq}`, sku: '', quantity: '1' }
}

export function emptyDraft(): OrderDraft {
  return {
    customerId: '',
    externalRef: '',
    serviceLevel: 'standard',
    notes: '',
    lines: [emptyLine()],
    shipTo: {
      name: '',
      company: '',
      line1: '',
      line2: '',
      city: '',
      region: '',
      postalCode: '',
      country: 'NL',
      phone: '',
      email: '',
    },
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function parseQuantity(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null
  const n = parseInt(value, 10)
  return n > 0 ? n : null
}

/** Lines the user has started filling in; a trailing blank row is ignored. */
function filledLines(draft: OrderDraft): LineDraft[] {
  return draft.lines.filter((line) => line.sku.trim() !== '')
}

export function validateOrder(draft: OrderDraft, opts: { requireCustomer: boolean }): OrderErrors {
  const errors: OrderErrors = {}
  const lineErrors: Record<string, string> = {}

  if (opts.requireCustomer && !draft.customerId) errors.customerId = 'Select a customer'

  const lines = filledLines(draft)
  if (lines.length === 0) errors.lines = 'Add at least one line'

  const seen = new Set<string>()
  lines.forEach((line) => {
    const sku = line.sku.trim()
    const quantity = parseQuantity(line.quantity)
    if (quantity === null) {
      lineErrors[line.key] = 'Quantity must be a whole number greater than 0'
    } else if (quantity > MAX_LINE_QUANTITY) {
      lineErrors[line.key] = `Quantity cannot exceed ${MAX_LINE_QUANTITY}`
    } else if (seen.has(sku)) {
      lineErrors[line.key] = 'This SKU is already on the order'
    }
    seen.add(sku)
  })
  if (Object.keys(lineErrors).length > 0) errors.lineErrors = lineErrors

  const s = draft.shipTo
  if (!s.name.trim()) errors.name = 'Recipient name is required'
  if (!s.line1.trim()) errors.line1 = 'Address line 1 is required'
  if (!s.city.trim()) errors.city = 'City is required'
  if (!s.region.trim()) errors.region = 'Region is required'
  if (!s.postalCode.trim()) errors.postalCode = 'Postal code is required'
  if (!/^[A-Za-z]{2}$/.test(s.country.trim())) errors.country = 'Use a 2-letter country code'
  if (s.email.trim() && !EMAIL_RE.test(s.email.trim())) errors.email = 'Enter a valid e-mail address'

  if (draft.externalRef.length > 64) errors.externalRef = 'Reference is too long (max 64 characters)'
  if (draft.notes.length > 1000) errors.notes = 'Notes are too long (max 1000 characters)'

  return errors
}

export function hasErrors(errors: OrderErrors): boolean {
  return Object.keys(errors).length > 0
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

export function toShipTo(draft: OrderDraft): Address {
  const s = draft.shipTo
  return {
    name: s.name.trim(),
    company: blankToNull(s.company),
    line1: s.line1.trim(),
    line2: blankToNull(s.line2),
    city: s.city.trim(),
    region: s.region.trim(),
    postal_code: s.postalCode.trim(),
    country: s.country.trim().toUpperCase(),
    phone: blankToNull(s.phone),
    email: blankToNull(s.email),
  }
}

export function toLines(draft: OrderDraft): OrderLineInput[] {
  return filledLines(draft)
    .map((line) => ({ sku: line.sku.trim(), quantity: parseQuantity(line.quantity) }))
    .filter((line): line is OrderLineInput => line.quantity !== null)
}

export function toOrderPayload(draft: OrderDraft, opts: { includeCustomer: boolean }): NewOrder {
  const payload: NewOrder = {
    lines: toLines(draft),
    ship_to: toShipTo(draft),
    service_level: draft.serviceLevel,
  }
  if (opts.includeCustomer && draft.customerId) payload.customer_id = draft.customerId
  if (draft.externalRef.trim()) payload.external_ref = draft.externalRef.trim()
  if (draft.notes.trim()) payload.notes = draft.notes.trim()
  return payload
}

/**
 * The quote only needs lines and a destination. Returns null while the form
 * does not have enough to ask for one.
 */
export function toQuoteRequest(draft: OrderDraft, opts: { includeCustomer: boolean }): QuoteRequest | null {
  if (opts.includeCustomer && !draft.customerId) return null
  const lines = toLines(draft)
  if (lines.length === 0) return null
  if (new Set(lines.map((l) => l.sku)).size !== lines.length) return null
  const shipTo = toShipTo(draft)
  if (!/^[A-Z]{2}$/.test(shipTo.country) || !shipTo.postal_code) return null
  const request: QuoteRequest = { lines, ship_to: shipTo, service_level: draft.serviceLevel }
  if (opts.includeCustomer) request.customer_id = draft.customerId
  return request
}
