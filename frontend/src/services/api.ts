import { Capacitor } from '@capacitor/core';

const API_OVERRIDE_KEY = 'sa360_api_base';
const TOKEN_KEY = 'sa360_access_token';

export const CLOUD_API_BASE_URL = 'https://smart-agri-360.onrender.com/api/v1';
export const LAN_API_BASE_URL = 'http://192.168.1.35:8000/api/v1';

export function getApiBaseUrl(): string {
  try {
    const custom = localStorage.getItem(API_OVERRIDE_KEY);
    if (custom && custom.trim()) {
      return custom.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore storage access errors
  }
  if (Capacitor.isNativePlatform()) {
    return (import.meta.env.VITE_API_BASE_URL || CLOUD_API_BASE_URL).replace(/\/+$/, '');
  }
  return (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1').replace(/\/+$/, '');
}

export function setApiBaseUrl(url: string | null): void {
  try {
    if (url && url.trim()) {
      localStorage.setItem(API_OVERRIDE_KEY, url.trim().replace(/\/+$/, ''));
    } else {
      localStorage.removeItem(API_OVERRIDE_KEY);
    }
  } catch {
    // Ignore
  }
}

function getTokenStorage(): Storage {
  if (Capacitor.isNativePlatform()) {
    return localStorage;
  }
  // On desktop/mobile web browsers keep sessions tab-scoped
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore
  }
  return sessionStorage;
}

export function getAuthToken(): string | null {
  return getTokenStorage().getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  const store = getTokenStorage();
  if (token) {
    store.setItem(TOKEN_KEY, token);
  } else {
    store.removeItem(TOKEN_KEY);
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore
    }
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    setAuthToken(null);
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = payload?.detail || payload?.message || `HTTP ${res.status}`;
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
  }
  return payload as T;
}
