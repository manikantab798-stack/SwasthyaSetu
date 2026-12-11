import axios from 'axios';

// All server calls go through this Axios instance. In dev, Vite proxies /api to http://localhost:5000.
export const http = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 15000 });

http.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('rh_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

/** Turns an Axios error into a message the user can read. */
export function errMsg(e, fallback = 'Something went wrong. Please try again.') {
  if (e?.response?.data?.message) return e.response.data.message;
  if (e?.code === 'ERR_NETWORK' || e?.message === 'Network Error') return 'Cannot reach the server. Check your connection.';
  return fallback;
}
