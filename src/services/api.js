import axios from 'axios';

// Session cookie based for now, core-api sets it on login.
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:8000',
  withCredentials: true,
});

let loggedIn = window.localStorage.getItem('loggedIn') === '1';

export function isLoggedIn() {
  return loggedIn;
}

export function login(email, password) {
  return api.post('/v1/auth/login', { email, password }).then((r) => {
    loggedIn = true;
    window.localStorage.setItem('loggedIn', '1');
    return r.data;
  });
}

export function logout() {
  loggedIn = false;
  window.localStorage.removeItem('loggedIn');
}

export function getErrorMessage(error, fallback) {
  const data = error && error.response && error.response.data;
  if (data && data.error && data.error.message) {
    return data.error.message;
  }
  return fallback || 'Something went wrong.';
}

export default api;
