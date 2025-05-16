import type { Role } from '../auth/jwt'

export type OrderStatus = 'pending' | 'on_hold' | 'confirmed' | 'fulfilling' | 'shipped' | 'delivered' | 'cancelled'

export const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'on_hold',
  'confirmed',
  'fulfilling',
  'shipped',
  'delivered',
  'cancelled',
]

export const CANCELLABLE_STATUSES: OrderStatus[] = ['pending', 'on_hold', 'confirmed', 'fulfilling']

export type ShipmentStatus =
  | 'pending'
  | 'label_created'
  | 'ready_for_pickup'
  | 'shipped'
  | 'in_transit'
  | 'delivered'
  | 'voided'
  | 'exception'

export const SHIPMENT_STATUSES: ShipmentStatus[] = [
  'pending',
  'label_created',
  'ready_for_pickup',
  'shipped',
  'in_transit',
  'delivered',
  'voided',
  'exception',
]

export type ServiceLevel = 'standard' | 'express'

export interface Address {
  name: string
  company: string | null
  line1: string
  line2: string | null
  city: string
  region: string
  postal_code: string
  country: string
  phone: string | null
  email: string | null
}

export interface LoginResponse {
  access_token: string
  token_type: string
  expires_in: number
}

export interface ShippingPrefs {
  preferred_carrier: string | null
  default_service_level: ServiceLevel
}

export interface Customer {
  id: string
  name: string
  slug: string
  contact_email: string
  status: string
  shipping_prefs: ShippingPrefs
  created_at: string
}

export interface User {
  id: string
  email: string
  role: Role
  customer_id: string | null
  active?: boolean
  created_at?: string
}

export interface NewUser {
  email: string
  password: string
  role: Role
  customer_id: string | null
}

export interface ApiKey {
  id: string
  name?: string
  prefix?: string
  customer_id?: string
  created_at?: string
  last_used_at?: string | null
}

export interface Product {
  id: string
  customer_id: string
  sku: string
  name: string
  description: string | null
  unit_price_cents: number
  currency: string
  weight_grams: number
  length_mm: number
  width_mm: number
  height_mm: number
  active: boolean
}

export interface OrderLine {
  sku: string
  name: string
  quantity: number
  unit_price_cents: number
  line_total_cents: number
}

export interface Order {
  id: string
  order_number: string
  customer_id: string
  external_ref: string | null
  status: OrderStatus
  lines: OrderLine[]
  subtotal_cents: number
  total_cents: number
  currency: string
  ship_to: Address
  service_level: ServiceLevel
  reservation_id: string | null
  warehouse_code: string | null
  carrier: string | null
  tracking_number: string | null
  notes: string | null
  created_at: string
  updated_at: string
  shipments?: Shipment[]
  shipments_error?: unknown
}

export interface OrderEvent {
  id: string
  type: string
  message: string
  created_at: string
  data?: Record<string, unknown> | null
}

export interface OrderLineInput {
  sku: string
  quantity: number
}

export interface NewOrder {
  customer_id?: string
  external_ref?: string
  lines: OrderLineInput[]
  ship_to: Address
  service_level?: ServiceLevel
  notes?: string
}

export interface QuoteRequest {
  customer_id?: string
  lines: OrderLineInput[]
  ship_to: Address
  service_level?: ServiceLevel
}

export interface Quote {
  subtotal_cents: number
  shipping_cents: number | null
  total_cents: number
  currency: string
  availability: { sku: string; requested: number; available: number }[]
  carrier: string | null
  service: string | null
}

export interface ReportSummary {
  byStatus: Partial<Record<OrderStatus, number>>
  perDay: { date: string; count: number }[]
  total: number
}

// ---- inventory -------------------------------------------------------------

export interface Warehouse {
  code: string
  name?: string
  city?: string
  country?: string
}

export interface StockItem {
  customer_id: string
  sku: string
  warehouse_code: string
  on_hand: number
  reserved: number
  available: number
  reorder_point: number
}

export interface Sku {
  customer_id?: string
  sku: string
  name?: string
  reorder_point?: number
  weight_grams?: number
}

export interface Movement {
  id: string
  customer_id?: string
  sku: string
  warehouse_code: string
  type: string
  quantity: number
  reference?: string | null
  reason?: string | null
  created_at: string
}

export interface ReceiptInput {
  customer_id: string
  warehouse_code: string
  reference: string
  lines: OrderLineInput[]
}

export interface AdjustmentInput {
  customer_id: string
  warehouse_code: string
  sku: string
  delta: number
  reason: string
}

// ---- shipping (camelCase on the wire) ---------------------------------------

export interface Shipment {
  id: string
  orderId: string
  orderNumber: string
  customerId: string
  status: ShipmentStatus
  carrier: string | null
  service: string | null
  trackingNumber: string | null
  trackingUrl: string | null
  costCents: number | null
  currency: string
  weightGrams: number | null
  warehouseCode: string | null
  shipTo: Record<string, string | null> | null
  createdAt: string
  shippedAt: string | null
  deliveredAt: string | null
}

export interface TrackingEvent {
  status: string
  description: string
  location: string | null
  occurredAt: string
}

// ---- notifications -----------------------------------------------------------

export interface WebhookSubscription {
  id: string
  customer_id: string
  url: string
  event_types: string[]
  secret?: string
  active: boolean
  created_at: string
}

export type DeliveryStatus = 'pending' | 'sent' | 'failed' | 'dead'

export interface Delivery {
  id: string
  customer_id: string
  channel: 'email' | 'webhook'
  event_type: string
  event_id: string
  recipient: string
  status: DeliveryStatus
  attempts: number
  last_error: string | null
  created_at: string
  sent_at: string | null
}

export interface Template {
  event_type: string
  subject: string
  body: string
  updated_at?: string
}

export interface Preferences {
  email_enabled: boolean
  events: Record<string, boolean>
}

/** Event types a customer can be notified about. */
export const NOTIFICATION_EVENTS = [
  'order.confirmed',
  'order.cancelled',
  'shipment.shipped',
  'shipment.delivered',
  'shipment.exception',
  'stock.low',
] as const
