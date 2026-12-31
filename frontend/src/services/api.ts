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

const DEFAULT_TIMEOUT_MS = 15000;
const UPLOAD_TIMEOUT_MS = 45000;
const TRANSIENT_STATUSES = new Set([502, 503, 504]);
const inflightGets = new Map<string, Promise<unknown>>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = options.signal;
  if (externalSignal?.aborted) {
    controller.abort();
  }
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timerId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

function formatApiErrorDetail(detail: unknown, statusCode: number): string {
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const rec = item as { loc?: unknown[]; msg?: unknown };
          const rawField = Array.isArray(rec.loc) ? rec.loc[rec.loc.length - 1] : '';
          const field =
            typeof rawField === 'string' && rawField !== 'body'
              ? rawField.replace(/_/g, ' ')
              : '';
          const msg = typeof rec.msg === 'string' ? rec.msg : 'Invalid value';
          return field ? `${field}: ${msg}` : msg;
        }
        return '';
      })
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(' · ');
    }
  }
  return `Request failed (HTTP ${statusCode})`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isFormData = options.body instanceof FormData;
  const fullUrl = `${getApiBaseUrl()}${path}`;
  const isIdempotentGet = method === 'GET' || method === 'HEAD';

  if (isIdempotentGet && !options.signal) {
    const existing = inflightGets.get(fullUrl);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const execute = async (): Promise<T> => {
    const token = getAuthToken();
    const headers = new Headers(options.headers || {});
    if (!isFormData && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const timeoutMs = isFormData ? UPLOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS;
    const maxAttempts = isIdempotentGet ? 3 : 1;

    let lastErr: unknown;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const res = await fetchWithTimeout(fullUrl, { ...options, headers }, timeoutMs);
        if (TRANSIENT_STATUSES.has(res.status) && attempt + 1 < maxAttempts) {
          await sleep(400 * 2 ** attempt);
          continue;
        }
        if (res.status === 401) {
          setAuthToken(null);
        }
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(formatApiErrorDetail(payload?.detail || payload?.message, res.status));
        }
        return payload as T;
      } catch (err) {
        lastErr = err;
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        if (attempt + 1 < maxAttempts && !options.signal?.aborted) {
          await sleep(400 * 2 ** attempt);
          continue;
        }
        if (isAbort) {
          throw new Error('Request timed out. Server may be waking up — please retry.');
        }
        throw err;
      }
    }
    throw lastErr;
  };

  if (isIdempotentGet && !options.signal) {
    const promise = execute().finally(() => {
      inflightGets.delete(fullUrl);
    });
    inflightGets.set(fullUrl, promise);
    return promise;
  }

  return execute();
}
