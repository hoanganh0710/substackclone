import { environment } from '../../environments/environment';

const LOCAL_API_ORIGIN = 'http://127.0.0.1:3000';
const ENV_API_ORIGIN = String((environment as { apiOrigin?: string }).apiOrigin || '').trim();
const ENV_FALLBACK_ORIGIN = String(
  (environment as { apiFallbackOrigin?: string }).apiFallbackOrigin || '',
).trim();

export const DOMAIN_API_ORIGIN =
  ENV_API_ORIGIN && !ENV_API_ORIGIN.includes('127.0.0.1') && !ENV_API_ORIGIN.includes('localhost')
    ? ENV_API_ORIGIN.replace(/\/+$/, '')
    : 'https://api.mikhangduong.id.vn';

export function safeGetLocalStorage(key: string): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage?.getItem(key) || '';
  } catch {
    return '';
  }
}

export function safeSetLocalStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(key, value);
  } catch {
    // Bỏ qua lỗi ghi storage
  }
}

export function safeRemoveLocalStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem(key);
  } catch {
    // Bỏ qua lỗi xóa storage
  }
}

export function resolveApiOrigin(): string {
  if (ENV_API_ORIGIN) return ENV_API_ORIGIN.replace(/\/+$/, '');
  if (
    typeof window !== 'undefined' &&
    ['127.0.0.1', 'localhost'].includes(window.location.hostname)
  ) {
    return LOCAL_API_ORIGIN;
  }
  return DOMAIN_API_ORIGIN;
}

export function getApiOriginCandidates(): string[] {
  const list = [
    resolveApiOrigin(),
    ENV_FALLBACK_ORIGIN,
    LOCAL_API_ORIGIN,
    DOMAIN_API_ORIGIN,
  ]
    .map((u) => String(u || '').trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return Array.from(new Set(list));
}

export async function fetchJsonWithOriginFallback<T = unknown>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; origin: string }> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const candidates = getApiOriginCandidates();
  let lastError: unknown;

  for (const origin of candidates) {
    const url = `${origin}${normalizedPath}`;
    try {
      const response = await fetch(url, {
        cache: 'no-store',
        ...init,
      });
      if (response.status === 404) {
        lastError = new Error(`HTTP 404 at ${url}`);
        continue;
      }
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status} at ${url}`);
        continue;
      }
      const data = (await response.json()) as T;
      return { data, origin };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error(`All API origin candidates failed for ${normalizedPath}`);
}
