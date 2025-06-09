import { request, toPage, type Page } from './client'
import type { Shipment, ShipmentStatus, TrackingEvent } from './types'

// NOTE: the shipping API is camelCase, query params included.

export interface ShipmentListParams {
  status?: ShipmentStatus | ''
  orderId?: string
  limit?: number
  offset?: number
}

export async function listShipments(params: ShipmentListParams = {}, signal?: AbortSignal): Promise<Page<Shipment>> {
  return toPage<Shipment>(await request('shipping', '/v1/shipments', { query: { ...params }, signal }))
}

export function getShipment(id: string, signal?: AbortSignal): Promise<Shipment> {
  return request<Shipment>('shipping', `/v1/shipments/${encodeURIComponent(id)}`, { signal })
}

export function getLabel(id: string, signal?: AbortSignal): Promise<string> {
  return request<string>('shipping', `/v1/shipments/${encodeURIComponent(id)}/label`, {
    responseType: 'text',
    signal,
  })
}

export async function getTracking(id: string, signal?: AbortSignal): Promise<TrackingEvent[]> {
  const data = await request('shipping', `/v1/shipments/${encodeURIComponent(id)}/tracking`, { signal })
  return toPage<TrackingEvent>(data).items
}

export function voidShipment(id: string): Promise<Shipment | undefined> {
  return request<Shipment | undefined>('shipping', `/v1/shipments/${encodeURIComponent(id)}/void`, {
    method: 'POST',
    body: {},
  })
}
