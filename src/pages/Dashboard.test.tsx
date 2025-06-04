import { screen, within } from '@testing-library/react'
import Dashboard from './Dashboard'
import { jsonResponse, mockFetch, on, renderApp, signIn } from '../test/helpers'

afterEach(() => {
  vi.unstubAllGlobals()
})

const order = {
  id: 'o-1',
  order_number: 'PO-000042',
  status: 'confirmed',
  ship_to: { name: 'Anna Jansen', city: 'Utrecht', country: 'NL' },
  total_cents: 4590,
  currency: 'EUR',
  created_at: new Date().toISOString(),
}

describe('Dashboard', () => {
  it('shows counts per status and recent orders', async () => {
    const token = signIn('merchant_admin')
    const { calls } = mockFetch(
      on('GET', '/api/core/v1/reports/summary', () =>
        jsonResponse({
          counts_by_status: { pending: 2, confirmed: 3, delivered: 11 },
          orders_per_day: [{ date: '2026-11-30', count: 4 }],
        }),
      ),
      on('GET', '/api/core/v1/orders', () => jsonResponse({ items: [order], total: 1 })),
      on('GET', '/api/core/v1/auth/me', () => jsonResponse({})),
    )
    renderApp(<Dashboard />)

    const stats = await screen.findByRole('region', { name: 'Orders by status' })
    expect(within(stats).getByText('16')).toBeInTheDocument()
    expect(within(stats).getByRole('link', { name: /11\s*Delivered/ })).toHaveAttribute('href', '/orders?status=delivered')
    expect(await screen.findByRole('link', { name: 'PO-000042' })).toHaveAttribute('href', '/orders/o-1')
    expect(screen.getByRole('img', { name: 'Orders per day' })).toBeInTheDocument()

    const summaryCall = calls.find((c) => c.url.pathname.endsWith('/reports/summary'))
    expect(summaryCall?.headers.Authorization).toBe(`Bearer ${token}`)
  })

  it('shows an error with retry when the summary fails', async () => {
    signIn()
    mockFetch(
      on('GET', '/api/core/v1/reports/summary', () => jsonResponse({ error: { code: 'internal', message: 'Database unavailable' } }, 500)),
      on('GET', '/api/core/v1/orders', () => jsonResponse({ items: [], total: 0 })),
    )
    renderApp(<Dashboard />)

    expect(await screen.findByText('Could not load the summary')).toBeInTheDocument()
    expect(screen.getByText('Database unavailable')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(await screen.findByText('No orders yet.')).toBeInTheDocument()
  })
})
