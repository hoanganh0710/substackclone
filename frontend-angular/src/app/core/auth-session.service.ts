import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { API_ORIGIN } from './api-origin.token';

export interface SessionUser {
  id?: number | string;
  handle?: string;
  display_name?: string;
  avatar_url?: string | null;
  role_id?: number | string;
  role?: string;
  preferred_language?: string;
  [key: string]: unknown;
}

export interface AuthPayload {
  token?: string;
  refreshToken?: string;
  user?: SessionUser | null;
}

@Injectable({ providedIn: 'root' })
export class AuthSessionService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiOrigin = inject(API_ORIGIN);

  private refreshPromise: Promise<string | null> | null = null;

  readonly token = signal<string>('');
  readonly user = signal<SessionUser | null>(null);

  constructor() {
    if (this.isBrowser()) {
      this.token.set(this.readToken());
      this.user.set(this.readUser());
    }
  }

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private readToken(): string {
    if (!this.isBrowser()) return '';
    return (
      localStorage.getItem('auth_token') ||
      localStorage.getItem('token') ||
      ''
    ).trim();
  }

  private readUser(): SessionUser | null {
    if (!this.isBrowser()) return null;
    try {
      return JSON.parse(
        localStorage.getItem('current_user') ||
          localStorage.getItem('auth_user') ||
          'null',
      );
    } catch {
      return null;
    }
  }

  getToken(): string {
    const current = this.token();
    if (current) return current;
    const disk = this.readToken();
    if (disk) this.token.set(disk);
    return disk;
  }

  getRefreshToken(): string {
    if (!this.isBrowser()) return '';
    return (localStorage.getItem('refresh_token') || '').trim();
  }

  getUser(): SessionUser | null {
    const current = this.user();
    if (current) return current;
    const disk = this.readUser();
    if (disk) this.user.set(disk);
    return disk;
  }

  extractAuthPayload(payload: unknown): {
    token: string;
    refreshToken: string;
    user: SessionUser | null;
  } {
    const src = (payload && typeof payload === 'object' ? payload : {}) as Record<string, any>;
    const nested =
      src['data'] && typeof src['data'] === 'object'
        ? (src['data'] as Record<string, any>)
        : {};

    const token = String(
      src['token'] ||
        src['accessToken'] ||
        src['access_token'] ||
        nested['token'] ||
        nested['accessToken'] ||
        nested['access_token'] ||
        '',
    ).trim();

    const refreshToken = String(
      src['refreshToken'] ||
        src['refresh_token'] ||
        nested['refreshToken'] ||
        nested['refresh_token'] ||
        '',
    ).trim();

    const user = (src['user'] || nested['user'] || null) as SessionUser | null;
    return { token, refreshToken, user };
  }

  setSession(input: AuthPayload | string | null | undefined, userArg?: SessionUser | null): void {
    let token = '';
    let refreshToken = '';
    let user: SessionUser | null | undefined;

    if (input && typeof input === 'object' && !Array.isArray(input)) {
      token = (input.token || '').trim();
      refreshToken = (input.refreshToken || '').trim();
      user = input.user;
    } else {
      token = String(input || '').trim();
      user = userArg;
    }

    if (this.isBrowser()) {
      if (token) {
        localStorage.setItem('auth_token', token);
        localStorage.setItem('token', token);
      }
      if (refreshToken) {
        localStorage.setItem('refresh_token', refreshToken);
      }
      if (user) {
        localStorage.setItem('current_user', JSON.stringify(user));
        localStorage.removeItem('auth_user');
      }
    }

    if (token) this.token.set(token);
    if (user !== undefined) this.user.set(user);
  }

  clearSession(): void {
    if (this.isBrowser()) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('current_user');
      localStorage.removeItem('auth_user');
    }
    this.token.set('');
    this.user.set(null);
  }

  buildHeaders(includeJson = true): Record<string, string> {
    const headers: Record<string, string> = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    const currentToken = this.getToken();
    if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;
    return headers;
  }

  private normalizeHeaders(headersInit?: HeadersInit): Record<string, string> {
    const out: Record<string, string> = {};
    if (!headersInit) return out;
    if (headersInit instanceof Headers) {
      headersInit.forEach((v, k) => {
        out[k] = v;
      });
      return out;
    }
    if (Array.isArray(headersInit)) {
      for (const [k, v] of headersInit) out[k] = String(v);
      return out;
    }
    return { ...(headersInit as Record<string, string>) };
  }

  private setHeaderCI(headers: Record<string, string>, key: string, value: string): void {
    const lower = key.toLowerCase();
    for (const k of Object.keys(headers)) {
      if (k.toLowerCase() === lower) delete headers[k];
    }
    headers[key] = value;
  }

  private removeHeaderCI(headers: Record<string, string>, key: string): void {
    const lower = key.toLowerCase();
    for (const k of Object.keys(headers)) {
      if (k.toLowerCase() === lower) delete headers[k];
    }
  }

  async refreshAccessToken(): Promise<string | null> {
    if (!this.isBrowser()) return null;
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      try {
        const rt = this.getRefreshToken();
        const res = await fetch(`${this.apiOrigin}/api/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rt ? { refreshToken: rt } : {}),
        });
        if (!res.ok) {
          this.clearSession();
          window.dispatchEvent(new CustomEvent('auth:session-expired'));
          return null;
        }
        const raw = await res.json().catch(() => null);
        const extracted = this.extractAuthPayload(raw);
        if (!extracted.token) {
          this.clearSession();
          window.dispatchEvent(new CustomEvent('auth:session-expired'));
          return null;
        }
        this.setSession(extracted);
        return extracted.token;
      } catch {
        return null;
      }
    })().finally(() => {
      this.refreshPromise = null;
    });

    return this.refreshPromise;
  }

  async logout(): Promise<void> {
    const rt = this.getRefreshToken();
    try {
      if (this.isBrowser()) {
        await fetch(`${this.apiOrigin}/api/auth/logout`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rt ? { refreshToken: rt } : {}),
        });
      }
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất
    } finally {
      this.clearSession();
      if (this.isBrowser()) {
        window.dispatchEvent(new CustomEvent('auth:logged-out'));
      }
    }
  }

  async authFetch(
    url: string,
    options: RequestInit & { publicFallback?: boolean; _retried?: boolean } = {},
  ): Promise<Response> {
    const { publicFallback = false, _retried = false, ...fetchOptions } = options;
    const headers = this.normalizeHeaders(fetchOptions.headers);
    const currentToken = this.getToken();
    const hasAuth = Object.keys(headers).some((k) => k.toLowerCase() === 'authorization');
    if (currentToken && !hasAuth) {
      this.setHeaderCI(headers, 'Authorization', `Bearer ${currentToken}`);
    }

    const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData;
    const contentTypeKey = Object.keys(headers).find((k) => k.toLowerCase() === 'content-type');
    if (isFormData && contentTypeKey) {
      delete headers[contentTypeKey];
    } else if (!isFormData && fetchOptions.body && !contentTypeKey) {
      this.setHeaderCI(headers, 'Content-Type', 'application/json');
    }

    const init: RequestInit = {
      credentials: 'include',
      ...fetchOptions,
      headers,
    };

    let res = await fetch(url, init);
    const isAuthRoute = /\/api\/auth\/(login|register|verify-email|resend-otp|refresh|logout)/.test(
      String(url),
    );

    if (res.status === 401 && !isAuthRoute && !_retried) {
      const nextToken = await this.refreshAccessToken();
      if (nextToken) {
        const retryHeaders = this.normalizeHeaders(init.headers);
        this.setHeaderCI(retryHeaders, 'Authorization', `Bearer ${nextToken}`);
        res = await fetch(url, { ...init, headers: retryHeaders });
      } else if (publicFallback) {
        const publicHeaders = this.normalizeHeaders(init.headers);
        this.removeHeaderCI(publicHeaders, 'Authorization');
        res = await fetch(url, { ...init, headers: publicHeaders });
      }
    }
    return res;
  }
}
