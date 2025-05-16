// Holds the access token for the current tab. The token lives in memory and is
// mirrored to sessionStorage so a page reload keeps the user signed in.

const STORAGE_KEY = 'parcelry.token'

type Listener = () => void

let token: string | null = null
let loaded = false
const unauthorizedListeners = new Set<Listener>()

function readStorage(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function getToken(): string | null {
  if (!loaded) {
    token = readStorage()
    loaded = true
  }
  return token
}

export function setToken(value: string): void {
  token = value
  loaded = true
  try {
    window.sessionStorage.setItem(STORAGE_KEY, value)
  } catch {
    // storage unavailable (private mode); memory copy is enough
  }
}

export function clearToken(): void {
  token = null
  loaded = true
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

/** Subscribe to "the API said 401". Returns an unsubscribe function. */
export function onUnauthorized(listener: Listener): () => void {
  unauthorizedListeners.add(listener)
  return () => {
    unauthorizedListeners.delete(listener)
  }
}

export function notifyUnauthorized(): void {
  clearToken()
  unauthorizedListeners.forEach((listener) => listener())
}

/** Test helper: forget the in-memory copy so the next read hits storage. */
export function resetSessionForTests(): void {
  token = null
  loaded = false
  unauthorizedListeners.clear()
}
