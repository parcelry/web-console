import axios from 'axios'
import { getToken, notifyUnauthorized } from '../auth/session'

// Axios client used by the older screens (products, customers, API keys).
// New code should use the typed client in src/api instead.
// TODO(WEB-431): port the remaining screens and drop axios.

const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = 'Bearer ' + token
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      notifyUnauthorized()
    }
    return Promise.reject(error)
  },
)

export function getErrorMessage(error, fallback) {
  const data = error && error.response && error.response.data
  if (data && data.error && data.error.message) {
    return data.error.message
  }
  if (error && error.response && error.response.status === 403) {
    return 'You do not have permission to do that.'
  }
  if (error && error.message === 'Network Error') {
    return 'Could not reach the server.'
  }
  return fallback || 'Something went wrong.'
}

// Some list endpoints used to return bare arrays.
function unwrap(response) {
  const data = response.data
  if (Array.isArray(data)) {
    return { items: data, total: data.length }
  }
  return { items: (data && data.items) || [], total: (data && data.total) || 0 }
}

export const products = {
  list: (params) => api.get('/core/v1/products', { params }).then(unwrap),
  get: (id) => api.get('/core/v1/products/' + id).then((r) => r.data),
  create: (body) => api.post('/core/v1/products', body).then((r) => r.data),
  update: (id, body) => api.patch('/core/v1/products/' + id, body).then((r) => r.data),
}

export const customers = {
  list: (params) => api.get('/core/v1/customers', { params }).then(unwrap),
  get: (id) => api.get('/core/v1/customers/' + id).then((r) => r.data),
  create: (body) => api.post('/core/v1/customers', body).then((r) => r.data),
  update: (id, body) => api.patch('/core/v1/customers/' + id, body).then((r) => r.data),
}

export const apiKeys = {
  list: (params) => api.get('/core/v1/api-keys', { params }).then(unwrap),
  create: (body) => api.post('/core/v1/api-keys', body).then((r) => r.data),
  revoke: (id) => api.delete('/core/v1/api-keys/' + id),
}

export const carriers = {
  list: () => api.get('/shipping/v1/carriers').then(unwrap),
}

export default api
