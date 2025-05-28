import { ApiError, buildUrl, request, toPage } from './client'
import { getToken, onUnauthorized, resetSessionForTests, setToken } from '../auth/session'
import { jsonResponse, mockFetch } from '../test/helpers'

beforeEach(() => {
  resetSessionForTests()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('buildUrl', () => {
  it('prefixes the service and drops empty query values', () => {
    expect(buildUrl('core', '/v1/orders', { status: 'shipped', q: '', limit: 25, offset: 0, x: undefined, y: null })).toBe(
      '/api/core/v1/orders?status=shipped&limit=25&offset=0',
    )
    expect(buildUrl('shipping', 'v1/shipments')).toBe('/api/shipping/v1/shipments')
  })

  it('encodes query values', () => {
    expect(buildUrl('inventory', '/v1/stock', { sku: 'A&B 1' })).toBe('/api/inventory/v1/stock?sku=A%26B+1')
  })
})

describe('request', () => {
  it('sends the bearer token and parses JSON', async () => {
    setToken('tok-123')
    const { calls } = mockFetch(() => jsonResponse({ items: [], total: 0 }))

    const data = await request('core', '/v1/orders')

    expect(data).toEqual({ items: [], total: 0 })
    expect(calls[0].url.pathname).toBe('/api/core/v1/orders')
    expect(calls[0].headers.Authorization).toBe('Bearer tok-123')
    expect(calls[0].headers['Content-Type']).toBeUndefined()
  })

  it('omits Authorization when signed out or anonymous', async () => {
    const { calls } = mockFetch(() => jsonResponse({}))
    await request('core', '/v1/products')
    setToken('tok-123')
    await request('core', '/v1/auth/login', { method: 'POST', body: { email: 'a', password: 'b' }, anonymous: true })

    expect(calls[0].headers.Authorization).toBeUndefined()
    expect(calls[1].headers.Authorization).toBeUndefined()
    expect(calls[1].headers['Content-Type']).toBe('application/json')
    expect(calls[1].body).toEqual({ email: 'a', password: 'b' })
  })

  it('passes extra headers such as Idempotency-Key', async () => {
    const { calls } = mockFetch(() => jsonResponse({ id: 'o1' }, 201))
    await request('core', '/v1/orders', { method: 'POST', body: {}, headers: { 'Idempotency-Key': 'key-1' } })
    expect(calls[0].headers['Idempotency-Key']).toBe('key-1')
  })

  it('turns the error envelope into an ApiError', async () => {
    mockFetch(() => jsonResponse({ error: { code: 'not_cancellable', message: 'Order already shipped' } }, 409))

    const error = (await request('core', '/v1/orders/1/cancel', { method: 'POST', body: {} }).catch((e: unknown) => e)) as ApiError

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(409)
    expect(error.code).toBe('not_cancellable')
    expect(error.message).toBe('Order already shipped')
  })

  it('keeps error details (insufficient stock)', async () => {
    const details = [{ sku: 'A', requested: 3, available: 1 }]
    mockFetch(() => jsonResponse({ error: { code: 'insufficient_stock', message: 'no', details } }, 409))
    const error = (await request('core', '/x').catch((e: unknown) => e)) as ApiError
    expect(error.details).toEqual(details)
  })

  it('copes with non-JSON error bodies from the proxy', async () => {
    mockFetch(() => new Response('<html>502 Bad Gateway</html>', { status: 502 }))
    const error = (await request('shipping', '/v1/shipments').catch((e: unknown) => e)) as ApiError
    expect(error.status).toBe(502)
    expect(error.code).toBe('http_502')
    expect(error.message).toMatch(/temporarily unavailable/)
  })

  it('clears the session and notifies listeners on 401', async () => {
    setToken('expired')
    const listener = vi.fn()
    onUnauthorized(listener)
    mockFetch(() => jsonResponse({ error: { code: 'unauthorized', message: 'Token expired' } }, 401))

    await expect(request('core', '/v1/orders')).rejects.toMatchObject({ status: 401 })

    expect(listener).toHaveBeenCalledTimes(1)
    expect(getToken()).toBeNull()
    expect(window.sessionStorage.getItem('parcelry.token')).toBeNull()
  })

  it('does not treat a failed login as an expired session', async () => {
    const listener = vi.fn()
    onUnauthorized(listener)
    mockFetch(() => jsonResponse({ error: { code: 'invalid_credentials', message: 'nope' } }, 401))

    await expect(request('core', '/v1/auth/login', { method: 'POST', body: {}, anonymous: true })).rejects.toMatchObject({
      code: 'invalid_credentials',
    })
    expect(listener).not.toHaveBeenCalled()
  })

  it('maps network failures to a network_error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(request('core', '/v1/orders')).rejects.toMatchObject({ status: 0, code: 'network_error' })
  })

  it('returns undefined for 204 and text for labels', async () => {
    mockFetch((url) =>
      url.pathname.endsWith('/label') ? new Response('^XA^XZ', { status: 200 }) : new Response(null, { status: 204 }),
    )
    expect(await request('notifications', '/v1/webhooks/1', { method: 'DELETE' })).toBeUndefined()
    expect(await request('shipping', '/v1/shipments/1/label', { responseType: 'text' })).toBe('^XA^XZ')
  })
})

describe('toPage', () => {
  it('accepts the list envelope, bare arrays and junk', () => {
    expect(toPage({ items: [1, 2], total: 9 })).toEqual({ items: [1, 2], total: 9 })
    expect(toPage({ items: [1, 2] })).toEqual({ items: [1, 2], total: 2 })
    expect(toPage([1])).toEqual({ items: [1], total: 1 })
    expect(toPage(null)).toEqual({ items: [], total: 0 })
  })
})
