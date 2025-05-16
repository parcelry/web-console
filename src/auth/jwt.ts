export type Role = 'staff' | 'merchant_admin' | 'merchant_user'

export interface Claims {
  sub: string
  email: string
  customer_id: string | null
  role: Role
  iat: number
  exp: number
  iss?: string
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=')
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/** Decodes the payload of a JWT. The signature is NOT verified; the APIs do that. */
export function decodeJwt(token: string): Claims | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const payload = JSON.parse(base64UrlDecode(parts[1]))
    if (typeof payload !== 'object' || payload === null) return null
    if (typeof payload.sub !== 'string' || typeof payload.role !== 'string') return null
    return {
      sub: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
      customer_id: payload.customer_id ?? null,
      role: payload.role,
      iat: Number(payload.iat) || 0,
      exp: Number(payload.exp) || 0,
      iss: payload.iss,
    }
  } catch {
    return null
  }
}

export function isExpired(claims: Claims, nowMs: number = Date.now()): boolean {
  if (!claims.exp) return false
  return claims.exp * 1000 <= nowMs
}

export function isStaff(role: Role | undefined | null): boolean {
  return role === 'staff'
}

export function canManageUsers(role: Role | undefined | null): boolean {
  return role === 'staff' || role === 'merchant_admin'
}

export const ROLE_LABELS: Record<Role, string> = {
  staff: 'Parcelry staff',
  merchant_admin: 'Merchant admin',
  merchant_user: 'Merchant user',
}
