import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import type { Role } from '../auth/jwt'
import { resetSessionForTests, setToken } from '../auth/session'
import { ToastProvider } from '../components/Toast'

function b64url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Unsigned token with the claims core-api issues. */
export function makeToken(overrides: Record<string, unknown> = {}): string {
  const now = Math.floor(Date.now() / 1000)
  const claims = {
    sub: 'user-1',
    email: 'ops@merchant.example',
    customer_id: 'cust-1',
    role: 'merchant_admin',
    iat: now,
    exp: now + 3600,
    iss: 'parcelry-core',
    ...overrides,
  }
  return `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(claims)}.signature`
}

export function signIn(role: Role = 'merchant_admin'): string {
  resetSessionForTests()
  const token = makeToken({ role, customer_id: role === 'staff' ? null : 'cust-1' })
  setToken(token)
  return token
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

type Handler = (url: URL, init: RequestInit) => Response | Promise<Response> | undefined

export interface FetchCall {
  url: URL
  method: string
  headers: Record<string, string>
  body: unknown
}

/**
 * Replaces global fetch. Handlers are tried in order; the first one returning a
 * Response wins. Unhandled requests answer 404 so a test never hangs.
 */
export function mockFetch(...handlers: Handler[]) {
  const calls: FetchCall[] = []
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost')
    calls.push({
      url,
      method: init.method || 'GET',
      headers: (init.headers as Record<string, string>) || {},
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    })
    for (const handler of handlers) {
      const response = await handler(url, init)
      if (response) return response
    }
    return jsonResponse({ error: { code: 'not_found', message: `No mock for ${url.pathname}` } }, 404)
  })
  vi.stubGlobal('fetch', fn)
  return { fn, calls }
}

/** Handler matching on method + exact path. */
export function on(method: string, path: string, respond: (url: URL, init: RequestInit) => Response): Handler {
  return (url, init) => ((init.method || 'GET') === method && url.pathname === path ? respond(url, init) : undefined)
}

export function renderApp(ui: ReactElement, { route = '/', path = '*' }: { route?: string; path?: string } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path={path} element={ui} />
            <Route path="/login" element={<div>login page</div>} />
            <Route path="*" element={<div data-testid="elsewhere" />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}
