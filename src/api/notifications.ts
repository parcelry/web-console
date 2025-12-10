import { request, toPage, type Page } from './client'
import type { Delivery, DeliveryStatus, Preferences, Template, WebhookSubscription } from './types'

export async function listWebhooks(customerId?: string, signal?: AbortSignal): Promise<WebhookSubscription[]> {
  const data = await request('notifications', '/v1/webhooks', { query: { customer_id: customerId }, signal })
  return toPage<WebhookSubscription>(data).items
}

export interface NewWebhook {
  url: string
  event_types: string[]
  /** staff only */
  customer_id?: string
}

export function createWebhook(webhook: NewWebhook): Promise<WebhookSubscription> {
  return request<WebhookSubscription>('notifications', '/v1/webhooks', { method: 'POST', body: webhook })
}

export function deleteWebhook(id: string): Promise<void> {
  return request<void>('notifications', `/v1/webhooks/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export interface DeliveryParams {
  channel?: 'email' | 'webhook' | ''
  status?: DeliveryStatus | ''
  order_id?: string
  limit?: number
  offset?: number
}

export async function listDeliveries(params: DeliveryParams = {}, signal?: AbortSignal): Promise<Page<Delivery>> {
  return toPage<Delivery>(await request('notifications', '/v1/deliveries', { query: { ...params }, signal }))
}

export function retryDelivery(id: string): Promise<Delivery | undefined> {
  return request<Delivery | undefined>('notifications', `/v1/deliveries/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
  })
}

export async function listTemplates(signal?: AbortSignal): Promise<Template[]> {
  return toPage<Template>(await request('notifications', '/v1/templates', { signal })).items
}

export function saveTemplate(eventType: string, template: { subject: string; body: string }): Promise<Template> {
  return request<Template>('notifications', `/v1/templates/${encodeURIComponent(eventType)}`, {
    method: 'PUT',
    body: template,
  })
}

export async function getPreferences(customerId?: string, signal?: AbortSignal): Promise<Preferences> {
  const data = await request<Partial<Preferences> | undefined>('notifications', '/v1/preferences', {
    query: { customer_id: customerId },
    signal,
  })
  return { email_enabled: data?.email_enabled ?? true, events: data?.events ?? {} }
}

export function savePreferences(prefs: Preferences, customerId?: string): Promise<Preferences> {
  return request<Preferences>('notifications', '/v1/preferences', {
    method: 'PUT',
    query: { customer_id: customerId },
    body: prefs,
  })
}
