const KEY = 'parcelry.token';

export function getToken() {
  return window.sessionStorage.getItem(KEY);
}

export function setToken(token) {
  window.sessionStorage.setItem(KEY, token);
}

export function clearToken() {
  window.sessionStorage.removeItem(KEY);
}

export function parseToken(token) {
  if (!token) return null;
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(window.atob(payload));
  } catch (e) {
    return null;
  }
}
