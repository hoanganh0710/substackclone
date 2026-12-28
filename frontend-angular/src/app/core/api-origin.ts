import { environment } from '../../environments/environment';

export const DOMAIN_API_ORIGIN = 'https://api.mikhangduong.id.vn';
export const LOCAL_API_ORIGIN = 'http://localhost:3000';

export function normalizeOrigin(url: string): string {
  return (url || '').trim().replace(/\/+$/, '');
}

/**
 * Ưu tiên domain trước (từ environment hoặc mặc định https://api.mikhangduong.id.vn),
 * sau đó mới tới localhost:3000.
 */
export function getApiOriginCandidates(): string[] {
  const primary = normalizeOrigin(environment.apiOrigin || DOMAIN_API_ORIGIN);
  const fallback = normalizeOrigin(
    (environment as { apiFallbackOrigin?: string }).apiFallbackOrigin || LOCAL_API_ORIGIN
  );

  // Trên trình duyệt nếu đang mở bằng HTTPS thì không fallback sang HTTP (tránh lỗi Mixed Content)
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    return Array.from(new Set([primary, DOMAIN_API_ORIGIN].filter(Boolean)));
  }

  return Array.from(new Set([primary, DOMAIN_API_ORIGIN, fallback, LOCAL_API_ORIGIN].filter(Boolean)));
}

export function resolveApiOrigin(): string {
  return getApiOriginCandidates()[0] || DOMAIN_API_ORIGIN;
}

export function safeGetLocalStorage(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeRemoveLocalStorage(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(key);
  } catch {
    // bỏ qua trên SSR / Node
  }
}
