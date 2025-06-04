import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import OrdersList from './OrdersList'
import { jsonResponse, mockFetch, on, renderApp, signIn } from '../../test/helpers'

afterEach(() => {
  vi.unstubAllGlobals()
})

function makeOrder(n: number, status = 'confirmed') {
  return {
    id: `o-${n}`,
    order_number: `PO-${String(n).padStart(6, '0')}`,
    external_ref: n % 2 ? `WEB-${n}` : null,
    status,
    ship_to: { name: `Recipient ${n}`, city: 'Leipzig', country: 'DE' },
    service_level: 'standard',
    total_cents: 1000 * n,
    currency: 'EUR',
    created_at: '2026-11-20T10:00:00Z',
  }
}

describe('OrdersList', () => {
  it('lists orders and sends filter, search and paging params', async () => {
    signIn()
    const { calls } = mockFetch(
      on('GET', '/api/core/v1/orders', (url) => {
        const status = url.searchParams.get('status') || 'confirmed'
        const offset = Number(url.searchParams.get('offset') || 0)
        return jsonResponse({ items: [makeOrder(offset + 1, status), makeOrder(offset + 2, status)], total: 60 })
      }),
    )
    const orderCalls = () => calls.filter((c) => c.url.pathname === '/api/core/v1/orders')
    renderApp(<OrdersList />, { route: '/orders', path: '/orders' })

    expect(await screen.findByRole('link', { name: 'PO-000001' })).toHaveAttribute('href', '/orders/o-1')
    expect(screen.getByText('1–25 of 60')).toBeInTheDocument()
    expect(orderCalls()[0].url.searchParams.get('limit')).toBe('25')
    expect(orderCalls()[0].url.searchParams.get('offset')).toBe('0')
    expect(orderCalls()[0].url.searchParams.has('status')).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('link', { name: 'PO-000026' })).toBeInTheDocument()
    expect(orderCalls().at(-1)?.url.searchParams.get('offset')).toBe('25')

    await userEvent.selectOptions(screen.getByLabelText('Filter by status'), 'shipped')
    await waitFor(() => expect(orderCalls().at(-1)?.url.searchParams.get('status')).toBe('shipped'))
    // changing the filter goes back to the first page
    expect(orderCalls().at(-1)?.url.searchParams.get('offset')).toBe('0')

    await userEvent.type(screen.getByLabelText('Search orders'), 'WEB-7')
    await waitFor(() => expect(orderCalls().at(-1)?.url.searchParams.get('q')).toBe('WEB-7'), { timeout: 2000 })
    expect(orderCalls().at(-1)?.url.searchParams.get('status')).toBe('shipped')
  })

  it('reads the status filter from the URL', async () => {
    signIn()
    const { calls } = mockFetch(on('GET', '/api/core/v1/orders', () => jsonResponse({ items: [], total: 0 })))
    renderApp(<OrdersList />, { route: '/orders?status=on_hold', path: '/orders' })

    expect(await screen.findByText('No orders match your filters')).toBeInTheDocument()
    expect(calls[0].url.searchParams.get('status')).toBe('on_hold')
    expect(screen.getByLabelText('Filter by status')).toHaveValue('on_hold')
  })

  it('shows the empty state for a new account', async () => {
    signIn()
    mockFetch(on('GET', '/api/core/v1/orders', () => jsonResponse({ items: [], total: 0 })))
    renderApp(<OrdersList />, { route: '/orders', path: '/orders' })
    expect(await screen.findByText('No orders yet')).toBeInTheDocument()
  })

  it('signs the user out when the API answers 401', async () => {
    signIn()
    mockFetch(() => jsonResponse({ error: { code: 'unauthorized', message: 'Token expired' } }, 401))
    renderApp(<OrdersList />, { route: '/orders', path: '/orders' })
    expect(await screen.findByText('Could not load orders')).toBeInTheDocument()
    expect(window.sessionStorage.getItem('parcelry.token')).toBeNull()
  })
})
