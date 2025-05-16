import { request, toPage, type Page } from './client'
import type { AdjustmentInput, Movement, ReceiptInput, Sku, StockItem, Warehouse } from './types'

export async function listWarehouses(signal?: AbortSignal): Promise<Warehouse[]> {
  return toPage<Warehouse>(await request('inventory', '/v1/warehouses', { signal })).items
}

export interface StockParams {
  sku?: string
  warehouse?: string
  /** staff only */
  customer_id?: string
  limit?: number
  offset?: number
}

export async function listStock(params: StockParams = {}, signal?: AbortSignal): Promise<Page<StockItem>> {
  return toPage<StockItem>(await request('inventory', '/v1/stock', { query: { ...params }, signal }))
}

export async function listSkus(customerId?: string, signal?: AbortSignal): Promise<Sku[]> {
  const data = await request('inventory', '/v1/skus', { query: { customer_id: customerId, limit: 200 }, signal })
  return toPage<Sku>(data).items
}

export function setReorderPoint(sku: string, reorderPoint: number, customerId?: string): Promise<Sku> {
  return request<Sku>('inventory', `/v1/skus/${encodeURIComponent(sku)}`, {
    method: 'PATCH',
    query: { customer_id: customerId },
    body: { reorder_point: reorderPoint },
  })
}

export function receiveStock(receipt: ReceiptInput): Promise<unknown> {
  return request('inventory', '/v1/receipts', { method: 'POST', body: receipt })
}

export function adjustStock(adjustment: AdjustmentInput): Promise<unknown> {
  return request('inventory', '/v1/adjustments', { method: 'POST', body: adjustment })
}

export interface MovementParams {
  sku?: string
  customer_id?: string
  limit?: number
  offset?: number
}

export async function listMovements(params: MovementParams = {}, signal?: AbortSignal): Promise<Page<Movement>> {
  return toPage<Movement>(await request('inventory', '/v1/movements', { query: { ...params }, signal }))
}
