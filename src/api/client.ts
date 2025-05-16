import { getToken, notifyUnauthorized } from '../auth/session'

export type Service = 'core' | 'inventory' | 'shipping' | 'notifications'

// Same-origin prefixes; nginx (or the Vite dev proxy) strips them and forwards
// to the matching backend.
const BASE: Record<Service, string> = {
  core: '/api/core',
  inventory: '/api/inventory',
  shipping: '/api/shipping',
  notifications: '/api/notifications',
}

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export type QueryValue = string | number | boolean | null | undefined
export type Query = Record<string, QueryValue>

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Query
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
  /** Skip the Authorization header and the 401 → logout handling (login call). */
  anonymous?: boolean
  /** Read the response as text instead of JSON (labels). */
  responseType?: 'json' | 'text'
}

export function buildUrl(service: Service, path: string, query?: Query): string {
  const url = BASE[service] + (path.startsWith('/') ? path : `/${path}`)
  if (!query) return url
  const params = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    params.append(key, String(value))
  })
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

const STATUS_MESSAGES: Record<number, string> = {
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to do that.',
  404: 'Not found.',
  502: 'The service is temporarily unavailable.',
  503: 'The service is temporarily unavailable.',
  504: 'The service took too long to respond.',
}

async function toApiError(response: Response): Promise<ApiError> {
  let code = `http_${response.status}`
  let message = STATUS_MESSAGES[response.status] || `Request failed (${response.status})`
  let details: unknown
  try {
    const text = await response.text()
    if (text) {
      const parsed = JSON.parse(text)
      const err = parsed?.error
      if (err && typeof err === 'object') {
        if (typeof err.code === 'string') code = err.code
        if (typeof err.message === 'string' && err.message) message = err.message
        details = err.details
      } else if (typeof parsed?.detail === 'string') {
        message = parsed.detail
      }
    }
  } catch {
    // not JSON (e.g. an nginx error page); keep the generic message
  }
  return new ApiError(response.status, code, message, details)
}

export async function request<T = unknown>(service: Service, path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, headers = {}, signal, anonymous = false, responseType = 'json' } = options

  const finalHeaders: Record<string, string> = {
    Accept: responseType === 'text' ? 'text/plain' : 'application/json',
    ...headers,
  }
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json'
  if (!anonymous) {
    const token = getToken()
    if (token) finalHeaders.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(buildUrl(service, path, query), {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError(0, 'network_error', 'Could not reach the server. Check your connection and try again.')
  }

  if (!response.ok) {
    const error = await toApiError(response)
    if (response.status === 401 && !anonymous) notifyUnauthorized()
    throw error
  }

  if (response.status === 204) return undefined as T
  if (responseType === 'text') return (await response.text()) as T

  const text = await response.text()
  if (!text) return undefined as T
  try {
    return JSON.parse(text) as T
  } catch {
    throw new ApiError(response.status, 'invalid_response', 'The server returned an unexpected response.')
  }
}

export interface Page<T> {
  items: T[]
  total: number
}

/** Normalises list responses: `{items,total}` is the convention, older endpoints return a bare array. */
export function toPage<T>(data: unknown): Page<T> {
  if (Array.isArray(data)) return { items: data as T[], total: data.length }
  if (data && typeof data === 'object') {
    const obj = data as { items?: unknown; total?: unknown }
    if (Array.isArray(obj.items)) {
      return { items: obj.items as T[], total: typeof obj.total === 'number' ? obj.total : obj.items.length }
    }
  }
  return { items: [], total: 0 }
}

export function errorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

export function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}
