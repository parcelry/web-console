import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as core from '../api/core'
import { decodeJwt, isExpired, type Claims, type Role } from './jwt'
import { clearToken, getToken, onUnauthorized, setToken } from './session'

export interface AuthUser {
  id: string
  email: string
  role: Role
  customerId: string | null
}

export type LogoutReason = 'expired' | undefined

interface AuthValue {
  user: AuthUser | null
  isStaff: boolean
  logoutReason: LogoutReason
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthValue | null>(null)

function claimsToUser(claims: Claims): AuthUser {
  return { id: claims.sub, email: claims.email, role: claims.role, customerId: claims.customer_id }
}

function restoreUser(): AuthUser | null {
  const token = getToken()
  if (!token) return null
  const claims = decodeJwt(token)
  if (!claims || isExpired(claims)) {
    clearToken()
    return null
  }
  return claimsToUser(claims)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(restoreUser)
  const [logoutReason, setLogoutReason] = useState<LogoutReason>(undefined)

  // Any API call answering 401 ends the session.
  useEffect(
    () =>
      onUnauthorized(() => {
        setUser((current) => {
          if (current) setLogoutReason('expired')
          return null
        })
      }),
    [],
  )

  // A restored token may have been revoked server-side; the 401 handler above deals with it.
  useEffect(() => {
    if (!getToken()) return
    const controller = new AbortController()
    core.me(controller.signal).catch(() => undefined)
    return () => controller.abort()
  }, [])

  // Sign out when the token reaches its expiry while the tab is open.
  const token = user ? getToken() : null
  useEffect(() => {
    if (!token) return
    const claims = decodeJwt(token)
    if (!claims?.exp) return
    const ms = claims.exp * 1000 - Date.now()
    // setTimeout overflows above ~24.8 days
    const timer = window.setTimeout(
      () => {
        clearToken()
        setLogoutReason('expired')
        setUser(null)
      },
      Math.min(Math.max(ms, 0), 2 ** 31 - 1),
    )
    return () => window.clearTimeout(timer)
  }, [token])

  const login = useCallback(async (email: string, password: string) => {
    const response = await core.login(email, password)
    const claims = decodeJwt(response.access_token)
    if (!claims) throw new Error('The server returned an invalid token.')
    setToken(response.access_token)
    setLogoutReason(undefined)
    setUser(claimsToUser(claims))
  }, [])

  const logout = useCallback(() => {
    clearToken()
    setLogoutReason(undefined)
    setUser(null)
  }, [])

  const value = useMemo<AuthValue>(
    () => ({ user, isStaff: user?.role === 'staff', logoutReason, login, logout }),
    [user, logoutReason, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
