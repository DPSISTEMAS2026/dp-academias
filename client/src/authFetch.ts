import { Capacitor } from '@capacitor/core';

const TOKEN_KEY = 'authToken';
const MOBILE_ACADEMY_KEY = 'dp_mobile_academy';

function isHubHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase().replace(/^www\./, '');
  return host === 'academias.dpsistemas.cl' || host === 'localhost' || host === '127.0.0.1';
}

function isAppContext(): boolean {
  if (typeof window === 'undefined') return false;
  if (!isHubHost()) return false;
  if (Capacitor.isNativePlatform() || window.location.href.includes('capacitor://')) return true;
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  return p === '/app' || p === '/acceso' || new URLSearchParams(window.location.search).get('app') === '1';
}

function readMobileSlug(): string {
  if (!isAppContext()) return '';
  try {
    const raw = localStorage.getItem(MOBILE_ACADEMY_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    return typeof parsed?.slug === 'string' ? parsed.slug : '';
  } catch {
    return '';
  }
}

const origFetch = window.fetch.bind(window);

window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  const headers = new Headers(init?.headers || (typeof input !== 'string' && !(input instanceof URL) ? input.headers : undefined));
  const skipAuth = /\/api\/auth\/login|\/api\/auth\/discover|\/api\/webhooks|\/health|r2\.cloudflarestorage\.com|\.r2\.dev/.test(url);
  const isApi = url.includes('/api/');
  if (isApi && typeof window !== 'undefined') {
    if (!headers.has('X-Academy-Host')) {
      headers.set('X-Academy-Host', window.location.hostname);
    }
    const mobileSlug = readMobileSlug();
    if (mobileSlug && !headers.has('X-Academy-Slug')) {
      headers.set('X-Academy-Slug', mobileSlug);
    }
  }
  if (!skipAuth && isApi) {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
  }
  return origFetch(input, { ...init, headers });
};

export function saveAuthToken(token?: string) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}
