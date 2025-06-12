import {
  emptyDraft,
  hasErrors,
  parseQuantity,
  toOrderPayload,
  toQuoteRequest,
  validateOrder,
  type OrderDraft,
} from './orderForm'

function validDraft(overrides: Partial<OrderDraft> = {}): OrderDraft {
  const draft = emptyDraft()
  return {
    ...draft,
    lines: [{ key: 'a', sku: 'TEE-BLK-M', quantity: '2' }],
    shipTo: {
      ...draft.shipTo,
      name: 'Anna Jansen',
      line1: 'Oudegracht 12',
      city: 'Utrecht',
      region: 'UT',
      postalCode: '3511 AA',
      country: 'nl',
    },
    ...overrides,
  }
}

describe('parseQuantity', () => {
  it('accepts positive integers only', () => {
    expect(parseQuantity('3')).toBe(3)
    expect(parseQuantity(' 12 ')).toBe(12)
    expect(parseQuantity('0')).toBeNull()
    expect(parseQuantity('-1')).toBeNull()
    expect(parseQuantity('1.5')).toBeNull()
    expect(parseQuantity('')).toBeNull()
    expect(parseQuantity('two')).toBeNull()
  })
})

describe('validateOrder', () => {
  it('accepts a complete draft', () => {
    expect(validateOrder(validDraft(), { requireCustomer: false })).toEqual({})
  })

  it('requires a customer for staff only', () => {
    expect(validateOrder(validDraft(), { requireCustomer: true }).customerId).toBeDefined()
    expect(validateOrder(validDraft({ customerId: 'c1' }), { requireCustomer: true }).customerId).toBeUndefined()
  })

  it('requires at least one line and ignores blank rows', () => {
    const none = validDraft({ lines: [{ key: 'a', sku: ' ', quantity: '1' }] })
    expect(validateOrder(none, { requireCustomer: false }).lines).toBe('Add at least one line')

    const trailingBlank = validDraft({
      lines: [
        { key: 'a', sku: 'A', quantity: '1' },
        { key: 'b', sku: '', quantity: '' },
      ],
    })
    expect(hasErrors(validateOrder(trailingBlank, { requireCustomer: false }))).toBe(false)
  })

  it('flags bad quantities and duplicate SKUs per line', () => {
    const draft = validDraft({
      lines: [
        { key: 'a', sku: 'A', quantity: '0' },
        { key: 'b', sku: 'B', quantity: '1' },
        { key: 'c', sku: 'B', quantity: '4' },
        { key: 'd', sku: 'C', quantity: '10001' },
      ],
    })
    const errors = validateOrder(draft, { requireCustomer: false })
    expect(Object.keys(errors.lineErrors || {})).toEqual(['a', 'c', 'd'])
    expect(errors.lineErrors?.c).toMatch(/already on the order/)
  })

  it('validates the address', () => {
    const draft = validDraft()
    draft.shipTo = { ...draft.shipTo, name: '', postalCode: '', country: 'NLD', email: 'not-an-email' }
    const errors = validateOrder(draft, { requireCustomer: false })
    expect(errors.name).toBeDefined()
    expect(errors.postalCode).toBeDefined()
    expect(errors.country).toBeDefined()
    expect(errors.email).toBeDefined()
    expect(errors.city).toBeUndefined()
  })
})

describe('toOrderPayload', () => {
  it('builds the POST /v1/orders body', () => {
    const draft = validDraft({ externalRef: ' WEB-1001 ', notes: '', serviceLevel: 'express' })
    draft.shipTo.email = 'anna@shop.example'
    expect(toOrderPayload(draft, { includeCustomer: false })).toEqual({
      lines: [{ sku: 'TEE-BLK-M', quantity: 2 }],
      ship_to: {
        name: 'Anna Jansen',
        company: null,
        line1: 'Oudegracht 12',
        line2: null,
        city: 'Utrecht',
        region: 'UT',
        postal_code: '3511 AA',
        country: 'NL',
        phone: null,
        email: 'anna@shop.example',
      },
      service_level: 'express',
      external_ref: 'WEB-1001',
    })
  })

  it('adds customer_id for staff', () => {
    const payload = toOrderPayload(validDraft({ customerId: 'c1' }), { includeCustomer: true })
    expect(payload.customer_id).toBe('c1')
    expect(toOrderPayload(validDraft({ customerId: 'c1' }), { includeCustomer: false }).customer_id).toBeUndefined()
  })
})

describe('toQuoteRequest', () => {
  it('needs lines, a country and a postal code', () => {
    expect(toQuoteRequest(validDraft(), { includeCustomer: false })).toMatchObject({
      lines: [{ sku: 'TEE-BLK-M', quantity: 2 }],
      service_level: 'standard',
    })
    const noPostal = validDraft()
    noPostal.shipTo.postalCode = ''
    expect(toQuoteRequest(noPostal, { includeCustomer: false })).toBeNull()
    expect(toQuoteRequest(validDraft({ lines: [{ key: 'a', sku: 'A', quantity: 'x' }] }), { includeCustomer: false })).toBeNull()
  })

  it('waits for a customer when staff', () => {
    expect(toQuoteRequest(validDraft(), { includeCustomer: true })).toBeNull()
    expect(toQuoteRequest(validDraft({ customerId: 'c1' }), { includeCustomer: true })?.customer_id).toBe('c1')
  })
})
