import axios from 'axios';

const LS_KEY = 'rh_api_url';

export function normalizeApiUrl(raw) {
  const s = String(raw || '').trim().replace(/\/+$/, '');
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) {
    return s.endsWith('/api') ? s : `${s}/api`;
  }
  return s;
}

export function getDefaultApiBase() {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()) {
    return 'http://10.204.60.93:5000/api';
  }
  return '/api';
}

export function getApiBase() {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem(LS_KEY);
    if (saved) return saved;
  }
  return getDefaultApiBase();
}

export function setApiBase(raw) {
  const norm = normalizeApiUrl(raw);
  if (norm) localStorage.setItem(LS_KEY, norm);
  else localStorage.removeItem(LS_KEY);
  return getApiBase();
}

// All server calls go through this Axios instance. Dynamically picks up mobile Server URL if configured.
export const http = axios.create({ baseURL: getApiBase(), timeout: 20000 });

http.interceptors.request.use((cfg) => {
  cfg.baseURL = getApiBase();
  const token = localStorage.getItem('rh_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

/** Turns an Axios error into a message the user can read. */
export function errMsg(e, fallback = 'Something went wrong. Please try again.') {
  if (e?.response?.data?.message) return e.response.data.message;
  if (e?.code === 'ERR_NETWORK' || e?.message === 'Network Error') {
    return `Cannot reach the server (${getApiBase()}). Check your connection or Server URL.`;
  }
  return fallback;
}
