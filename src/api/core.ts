import { request, toPage, type Page } from './client'
import type {
  Customer,
  LoginResponse,
  NewOrder,
  NewUser,
  Order,
  OrderEvent,
  OrderStatus,
  Product,
  Quote,
  QuoteRequest,
  ReportSummary,
  User,
} from './types'
import { ORDER_STATUSES } from './types'

export function login(email: string, password: string): Promise<LoginResponse> {
  return request<LoginResponse>('core', '/v1/auth/login', {
    method: 'POST',
    body: { email, password },
    anonymous: true,
  })
}

/** Used to check that a restored token is still accepted. */
export function me(signal?: AbortSignal): Promise<unknown> {
  return request('core', '/v1/auth/me', { signal })
}

// ---- reports ----------------------------------------------------------------

type Loose = Record<string, unknown>

function pickObject(source: Loose, keys: string[]): Loose | undefined {
  for (const key of keys) {
    const value = source[key]
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Loose
  }
  return undefined
}

function pickArray(source: Loose, keys: string[]): unknown[] | undefined {
  for (const key of keys) {
    if (Array.isArray(source[key])) return source[key] as unknown[]
  }
  return undefined
}

export function normalizeSummary(raw: unknown): ReportSummary {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Loose
  const byStatus: ReportSummary['byStatus'] = {}

  const counts = pickObject(data, ['counts_by_status', 'by_status', 'status_counts', 'counts'])
  const countList = pickArray(data, ['counts_by_status', 'by_status', 'status_counts', 'counts'])
  ORDER_STATUSES.forEach((status) => {
    if (counts && typeof counts[status] === 'number') byStatus[status] = counts[status] as number
  })
  countList?.forEach((row) => {
    const r = row as Loose
    if (typeof r.status === 'string' && typeof r.count === 'number') byStatus[r.status as OrderStatus] = r.count
  })

  const perDayRaw = pickArray(data, ['orders_per_day', 'per_day', 'daily']) || []
  const perDay = perDayRaw
    .map((row) => {
      const r = row as Loose
      const date = (r.date ?? r.day) as string | undefined
      const count = Number(r.count ?? r.orders ?? 0)
      return date ? { date: String(date).slice(0, 10), count } : null
    })
    .filter((row): row is { date: string; count: number } => row !== null)
    .sort((a, b) => a.date.localeCompare(b.date))

  const summed = Object.values(byStatus).reduce((sum, n) => sum + (n || 0), 0)
  const total = typeof data.total_orders === 'number' ? data.total_orders : typeof data.total === 'number' ? data.total : summed

  return { byStatus, perDay, total }
}

export async function reportSummary(signal?: AbortSignal): Promise<ReportSummary> {
  return normalizeSummary(await request('core', '/v1/reports/summary', { signal }))
}

// ---- orders -----------------------------------------------------------------

export interface OrderListParams {
  status?: OrderStatus | ''
  q?: string
  limit?: number
  offset?: number
}

export async function listOrders(params: OrderListParams = {}, signal?: AbortSignal): Promise<Page<Order>> {
  return toPage<Order>(await request('core', '/v1/orders', { query: { ...params }, signal }))
}

export function getOrder(id: string, expandShipments = false, signal?: AbortSignal): Promise<Order> {
  return request<Order>('core', `/v1/orders/${encodeURIComponent(id)}`, {
    query: expandShipments ? { expand: 'shipments' } : undefined,
    signal,
  })
}

export async function getOrderEvents(id: string, signal?: AbortSignal): Promise<OrderEvent[]> {
  const data = await request('core', `/v1/orders/${encodeURIComponent(id)}/events`, { signal })
  return toPage<OrderEvent>(data).items
}

export function createOrder(order: NewOrder, idempotencyKey: string): Promise<Order> {
  return request<Order>('core', '/v1/orders', {
    method: 'POST',
    body: order,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

export function cancelOrder(id: string, reason?: string): Promise<Order> {
  return request<Order>('core', `/v1/orders/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: reason ? { reason } : {},
  })
}

export function quoteOrder(body: QuoteRequest, signal?: AbortSignal): Promise<Quote> {
  return request<Quote>('core', '/v1/orders/quote', { method: 'POST', body, signal })
}

// ---- products ---------------------------------------------------------------

export interface ProductListParams {
  q?: string
  customer_id?: string
  limit?: number
  offset?: number
}

export async function listProducts(params: ProductListParams = {}, signal?: AbortSignal): Promise<Page<Product>> {
  return toPage<Product>(await request('core', '/v1/products', { query: { ...params }, signal }))
}

// ---- customers & users --------------------------------------------------------

export async function listCustomers(signal?: AbortSignal): Promise<Page<Customer>> {
  return toPage<Customer>(await request('core', '/v1/customers', { query: { limit: 200 }, signal }))
}

export interface UserListParams {
  customer_id?: string
  limit?: number
  offset?: number
}

export async function listUsers(params: UserListParams = {}, signal?: AbortSignal): Promise<Page<User>> {
  return toPage<User>(await request('core', '/v1/users', { query: { ...params }, signal }))
}

export function createUser(user: NewUser): Promise<User> {
  return request<User>('core', '/v1/users', { method: 'POST', body: user })
}

export interface UserPatch {
  role?: User['role']
  active?: boolean
  password?: string
}

export function updateUser(id: string, patch: UserPatch): Promise<User> {
  return request<User>('core', `/v1/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch })
}
