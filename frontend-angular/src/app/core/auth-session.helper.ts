import { AuthUser } from './auth.service';

export interface ExtractedAuthPayload {
  token: string;
  refreshToken: string;
  user: AuthUser | null;
}

export function extractAuthPayload(payload: unknown): ExtractedAuthPayload {
  const src = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  const nested =
    src['data'] && typeof src['data'] === 'object'
      ? (src['data'] as Record<string, unknown>)
      : {};

  const token = String(
    src['token'] ??
      src['accessToken'] ??
      src['access_token'] ??
      nested['token'] ??
      nested['accessToken'] ??
      nested['access_token'] ??
      '',
  ).trim();

  const refreshToken = String(
    src['refreshToken'] ??
      src['refresh_token'] ??
      nested['refreshToken'] ??
      nested['refresh_token'] ??
      '',
  ).trim();

  const rawUser = (src['user'] ?? nested['user'] ?? null) as AuthUser | null;
  const user = rawUser && typeof rawUser === 'object' ? rawUser : null;

  return { token, refreshToken, user };
}

export function dispatchAuthWindowEvent(
  isBrowser: boolean,
  eventName: 'auth:required' | 'auth:session-expired' | 'auth:logged-out',
): void {
  if (!isBrowser || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(eventName));
}
