import { canManageUsers, decodeJwt, isExpired } from './jwt'
import { makeToken } from '../test/helpers'

describe('decodeJwt', () => {
  it('reads the claims core-api issues', () => {
    const claims = decodeJwt(makeToken({ sub: 'u-9', email: 'a@b.example', role: 'staff', customer_id: null, exp: 2000 }))
    expect(claims).toMatchObject({ sub: 'u-9', email: 'a@b.example', role: 'staff', customer_id: null, exp: 2000 })
  })

  it('returns null for anything that is not a JWT', () => {
    expect(decodeJwt('')).toBeNull()
    expect(decodeJwt('a.b')).toBeNull()
    expect(decodeJwt('a.!!!.c')).toBeNull()
    expect(decodeJwt(`x.${btoa('"just a string"')}.y`)).toBeNull()
  })

  it('handles non-ASCII payloads', () => {
    const payload = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ sub: 'u', role: 'staff', email: 'zoë@x.example' }))))
    expect(decodeJwt(`h.${payload}.s`)?.email).toBe('zoë@x.example')
  })
})

describe('isExpired', () => {
  it('compares exp (seconds) with now (ms)', () => {
    const claims = decodeJwt(makeToken({ exp: 1000 }))!
    expect(isExpired(claims, 999_000)).toBe(false)
    expect(isExpired(claims, 1_000_000)).toBe(true)
  })
})

describe('canManageUsers', () => {
  it('is limited to staff and merchant admins', () => {
    expect(canManageUsers('staff')).toBe(true)
    expect(canManageUsers('merchant_admin')).toBe(true)
    expect(canManageUsers('merchant_user')).toBe(false)
    expect(canManageUsers(null)).toBe(false)
  })
})
