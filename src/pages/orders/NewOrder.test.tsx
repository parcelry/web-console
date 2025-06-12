import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import NewOrder from './NewOrder'
import { jsonResponse, mockFetch, on, renderApp, signIn } from '../../test/helpers'

afterEach(() => {
  vi.unstubAllGlobals()
})

const product = {
  id: 'p-1',
  customer_id: 'cust-1',
  sku: 'TEE-BLK-M',
  name: 'T-shirt black M',
  unit_price_cents: 1500,
  currency: 'EUR',
  active: true,
}

async function fillAddress() {
  await userEvent.type(screen.getByLabelText(/Recipient name/), 'Anna Jansen')
  await userEvent.type(screen.getByLabelText(/Address line 1/), 'Oudegracht 12')
  await userEvent.type(screen.getByLabelText(/City/), 'Utrecht')
  await userEvent.type(screen.getByLabelText(/Region/), 'UT')
  await userEvent.type(screen.getByLabelText(/Postal code/), '3511 AA')
}

describe('NewOrder', () => {
  it('validates before submitting', async () => {
    signIn()
    const { calls } = mockFetch(on('GET', '/api/core/v1/products', () => jsonResponse({ items: [product], total: 1 })))
    renderApp(<NewOrder />, { route: '/orders/new', path: '/orders/new' })

    await userEvent.click(screen.getByRole('button', { name: 'Create order' }))

    expect(await screen.findByText('Please fix the highlighted fields.')).toBeInTheDocument()
    expect(screen.getByText('Add at least one line')).toBeInTheDocument()
    expect(screen.getByText('Recipient name is required')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('quotes while typing and creates the order with an idempotency key', async () => {
    signIn()
    const { calls } = mockFetch(
      on('GET', '/api/core/v1/products', () => jsonResponse({ items: [product], total: 1 })),
      on('POST', '/api/core/v1/orders/quote', () =>
        jsonResponse({
          subtotal_cents: 3000,
          shipping_cents: 695,
          total_cents: 3695,
          currency: 'EUR',
          availability: [{ sku: 'TEE-BLK-M', requested: 2, available: 1 }],
          carrier: 'northwind',
          service: 'standard',
        }),
      ),
      on('POST', '/api/core/v1/orders', () => jsonResponse({ id: 'o-77', order_number: 'PO-000077', status: 'confirmed' }, 201)),
    )
    renderApp(<NewOrder />, { route: '/orders/new', path: '/orders/new' })

    await userEvent.type(screen.getByLabelText('SKU, line 1'), 'TEE-BLK-M')
    await userEvent.clear(screen.getByLabelText('Quantity, line 1'))
    await userEvent.type(screen.getByLabelText('Quantity, line 1'), '2')
    await fillAddress()

    const quote = await screen.findByRole('region', { name: 'Quote' }, { timeout: 3000 })
    await waitFor(() => expect(quote).toHaveTextContent('€36.95'), { timeout: 3000 })
    expect(quote).toHaveTextContent('Ships with Northwind')
    expect(quote).toHaveTextContent('2 requested, 1 available')

    const quoteCall = calls.filter((c) => c.url.pathname.endsWith('/orders/quote')).at(-1)
    expect(quoteCall?.body).toMatchObject({
      lines: [{ sku: 'TEE-BLK-M', quantity: 2 }],
      ship_to: { postal_code: '3511 AA', country: 'NL' },
      service_level: 'standard',
    })

    await userEvent.click(screen.getByRole('button', { name: 'Create order' }))
    await waitFor(() => expect(screen.getByTestId('elsewhere')).toBeInTheDocument())

    const create = calls.find((c) => c.method === 'POST' && c.url.pathname === '/api/core/v1/orders')
    expect(create?.headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/)
    expect(create?.body).toMatchObject({ lines: [{ sku: 'TEE-BLK-M', quantity: 2 }], service_level: 'standard' })
    expect((create?.body as { customer_id?: string }).customer_id).toBeUndefined()
  })

  it('reuses the idempotency key when a failed submit is retried', async () => {
    signIn()
    let attempts = 0
    const { calls } = mockFetch(
      on('GET', '/api/core/v1/products', () => jsonResponse({ items: [product], total: 1 })),
      on('POST', '/api/core/v1/orders/quote', () => jsonResponse({ error: { code: 'internal', message: 'boom' } }, 500)),
      on('POST', '/api/core/v1/orders', () => {
        attempts += 1
        return attempts === 1
          ? jsonResponse({ error: { code: 'internal', message: 'Something broke' } }, 500)
          : jsonResponse({ id: 'o-78', order_number: 'PO-000078', status: 'on_hold' }, 200)
      }),
    )
    renderApp(<NewOrder />, { route: '/orders/new', path: '/orders/new' })

    await userEvent.type(screen.getByLabelText('SKU, line 1'), 'TEE-BLK-M')
    await fillAddress()
    await userEvent.click(screen.getByRole('button', { name: 'Create order' }))
    expect(await screen.findByText('Something broke')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Create order' }))
    await waitFor(() => expect(screen.getByTestId('elsewhere')).toBeInTheDocument())

    const creates = calls.filter((c) => c.method === 'POST' && c.url.pathname === '/api/core/v1/orders')
    expect(creates).toHaveLength(2)
    expect(creates[0].headers['Idempotency-Key']).toBe(creates[1].headers['Idempotency-Key'])
  })

  it('makes staff choose a customer and sends customer_id', async () => {
    signIn('staff')
    const { calls } = mockFetch(
      on('GET', '/api/core/v1/customers', () => jsonResponse({ items: [{ id: 'cust-9', name: 'Fjord Outfitters' }], total: 1 })),
      on('GET', '/api/core/v1/products', () => jsonResponse({ items: [product], total: 1 })),
      on('POST', '/api/core/v1/orders', () => jsonResponse({ id: 'o-79', order_number: 'PO-000079', status: 'confirmed' }, 201)),
    )
    renderApp(<NewOrder />, { route: '/orders/new', path: '/orders/new' })

    await screen.findByRole('option', { name: 'Fjord Outfitters' })
    await userEvent.click(screen.getByRole('button', { name: 'Create order' }))
    expect(await screen.findByText('Select a customer')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText(/Customer/), 'cust-9')
    await waitFor(() =>
      expect(calls.some((c) => c.url.pathname === '/api/core/v1/products' && c.url.searchParams.get('customer_id') === 'cust-9')).toBe(true),
    )
    await userEvent.type(screen.getByLabelText('SKU, line 1'), 'TEE-BLK-M')
    await fillAddress()
    await userEvent.click(screen.getByRole('button', { name: 'Create order' }))
    await waitFor(() => expect(screen.getByTestId('elsewhere')).toBeInTheDocument())

    const create = calls.find((c) => c.method === 'POST' && c.url.pathname === '/api/core/v1/orders')
    expect(create?.body).toMatchObject({ customer_id: 'cust-9' })
  })
})
