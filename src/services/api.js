import axios from 'axios';
import { getToken, setToken, clearToken, parseToken } from '../utils/auth';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:8000',
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = 'Bearer ' + token;
  }
  return config;
});
export function isLoggedIn() {
  return Boolean(getToken());
}

export function getRole() {
  const claims = parseToken(getToken());
  return claims ? claims.role : null;
}

export function login(email, password) {
  return api.post('/v1/auth/login', { email, password }).then((r) => {
    setToken(r.data.access_token);
    return r.data;
  });
}

export function logout() {
  clearToken();
}

export function getErrorMessage(error, fallback) {
  const data = error && error.response && error.response.data;
  if (data && data.error && data.error.message) {
    return data.error.message;
  }
  return fallback || 'Something went wrong.';
}

export default api;
