import api, { getErrorMessage } from './api'
import { getToken, onUnauthorized, resetSessionForTests, setToken } from '../auth/session'

// Swap the network adapter; interceptors still run.
function stubAdapter(status, data) {
  const seen = []
  api.defaults.adapter = (config) => {
    seen.push(config)
    const response = { data, status, statusText: '', headers: {}, config }
    if (status >= 200 && status < 300) return Promise.resolve(response)
    const error = new Error('Request failed with status code ' + status)
    error.response = response
    error.config = config
    return Promise.reject(error)
  }
  return seen
}

describe('legacy axios client', () => {
  beforeEach(() => {
    resetSessionForTests()
  })

  it('adds the bearer token', async () => {
    setToken('tok-abc')
    const seen = stubAdapter(200, { items: [], total: 0 })
    await api.get('/core/v1/products')
    expect(seen[0].headers.Authorization).toBe('Bearer tok-abc')
    expect(seen[0].baseURL).toBe('/api')
  })

  it('signs out on 401', async () => {
    setToken('tok-abc')
    const listener = vi.fn()
    onUnauthorized(listener)
    stubAdapter(401, { error: { code: 'unauthorized', message: 'expired' } })
    await expect(api.get('/core/v1/products')).rejects.toBeTruthy()
    expect(listener).toHaveBeenCalled()
    expect(getToken()).toBeNull()
  })

  it('extracts messages from the error envelope', () => {
    expect(getErrorMessage({ response: { status: 422, data: { error: { code: 'x', message: 'SKU taken' } } } })).toBe('SKU taken')
    expect(getErrorMessage({ response: { status: 403, data: '' } })).toBe('You do not have permission to do that.')
    expect(getErrorMessage({}, 'Fallback')).toBe('Fallback')
  })
})
