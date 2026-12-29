import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export interface AuthUser {
  id: number | string;
  email?: string;
  handle?: string;
  display_name?: string;
  bio?: string | null;
  avatar_url?: string | null;
  preferred_language?: string;
  preferred_lang?: string;
  role_id?: number;
  role?: string;
  [key: string]: unknown;
}

export interface AuthSessionPayload {
  token: string;
  refreshToken?: string;
  user: AuthUser;
}

export interface AuthLoginResponse {
  success?: boolean;
  token?: string;
  refreshToken?: string;
  user?: AuthUser;
  message?: string;
}

const TOKEN_KEY = 'auth_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_KEY = 'auth_user';
const LEGACY_USER_KEY = 'current_user';

const LEGACY_KEYS = [
  'demo_role',
  'isWhitelist',
  'register_user',
  'isLoggedIn',
  'userHandle',
  'onboarding_completed',
];

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiOrigin = this.resolveApiOrigin();

  readonly token = signal<string>(this.readToken());
  readonly user = signal<AuthUser | null>(this.readStoredUser());
  readonly currentUser = this.user;
  readonly isLoggedIn = computed(() => Boolean(this.token() && this.user()));
  readonly isAuthenticated = this.isLoggedIn;

  private refreshInFlight: Promise<string | null> | null = null;

  private resolveApiOrigin(): string {
    const env = environment as { apiOrigin?: string; apiBaseUrl?: string };
    const raw =
      (env.apiOrigin || '').trim() ||
      (env.apiBaseUrl || '').replace(/\/api\/?$/, '').trim() ||
      'http://localhost:3000';
    return raw.replace(/\/+$/, '');
  }

  private get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private cleanupLegacyKeys(): void {
    if (!this.isBrowser) return;
    try {
      for (const k of LEGACY_KEYS) {
        localStorage.removeItem(k);
      }
      const raw = (localStorage.getItem(TOKEN_KEY) || '').trim();
      if (
        raw &&
        (raw.startsWith('token-') ||
          raw.startsWith('session-') ||
          raw.split('.').length !== 3)
      ) {
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch {
      // Bỏ qua lỗi truy cập storage
    }
  }

  private readToken(): string {
    if (!this.isBrowser) return '';
    try {
      this.cleanupLegacyKeys();
      const raw = (localStorage.getItem(TOKEN_KEY) || '').trim();
      return raw.split('.').length === 3 ? raw : '';
    } catch {
      return '';
    }
  }

  private readRefreshToken(): string {
    if (!this.isBrowser) return '';
    try {
      return (localStorage.getItem(REFRESH_TOKEN_KEY) || '').trim();
    } catch {
      return '';
    }
  }

  private readStoredUser(): AuthUser | null {
    if (!this.isBrowser) return null;
    try {
      const raw =
        localStorage.getItem(USER_KEY) ||
        localStorage.getItem(LEGACY_USER_KEY) ||
        '';
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AuthUser;
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  getToken(): string {
    return this.token() || this.readToken();
  }

  getRefreshToken(): string {
    return this.readRefreshToken();
  }

  getUser(): AuthUser | null {
    return this.user() || this.readStoredUser();
  }

  roleNameFromId(roleId?: number): 'admin' | 'blogger' | 'user' {
    const id = Number(roleId);
    if (id === 1) return 'admin';
    if (id === 2) return 'blogger';
    return 'user';
  }

  getRole(): 'guest' | 'user' | 'blogger' | 'admin' {
    const t = this.getToken();
    const u = this.getUser();
    if (!t || !u) return 'guest';
    if (u.role_id !== undefined) return this.roleNameFromId(u.role_id);
    const r = String(u.role || 'user').toLowerCase();
    if (r === 'admin' || r === 'blogger') return r;
    return 'user';
  }

  setSession(payload: AuthSessionPayload): void {
    const validToken = (payload.token || '').trim();
    if (!validToken || !payload.user) return;

    const roleId = Number(payload.user.role_id ?? 3);
    const roleName = this.roleNameFromId(roleId);
    const normalizedUser: AuthUser = {
      ...payload.user,
      role_id: roleId,
      role: roleName,
    };

    if (this.isBrowser) {
      try {
        this.cleanupLegacyKeys();
        localStorage.setItem(TOKEN_KEY, validToken);
        if (payload.refreshToken) {
          localStorage.setItem(REFRESH_TOKEN_KEY, payload.refreshToken);
        }
        const serialized = JSON.stringify(normalizedUser);
        localStorage.setItem(USER_KEY, serialized);
        localStorage.setItem(LEGACY_USER_KEY, serialized);
      } catch {
        // Bỏ qua lỗi quota storage
      }
    }

    this.token.set(validToken);
    this.user.set(normalizedUser);
  }

  clearSession(): void {
    if (this.isBrowser) {
      try {
        this.cleanupLegacyKeys();
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(REFRESH_TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(LEGACY_USER_KEY);
      } catch {
        // Bỏ qua lỗi truy cập storage
      }
    }
    this.token.set('');
    this.user.set(null);
  }

  async login(email: string, password: string): Promise<AuthLoginResponse> {
    const res = await firstValueFrom(
      this.http.post<AuthLoginResponse>(
        `${this.apiOrigin}/api/auth/login`,
        { email, password },
        { withCredentials: true },
      ),
    );
    const nextToken = (res?.token || '').trim();
    if (nextToken && res?.user) {
      this.setSession({
        token: nextToken,
        refreshToken: res.refreshToken,
        user: res.user,
      });
    }
    return res;
  }

  async fetchMe(): Promise<AuthUser | null> {
    if (!this.isBrowser || !this.getToken()) return null;
    const res = await firstValueFrom(
      this.http.get<{ success?: boolean; data?: AuthUser }>(
        `${this.apiOrigin}/api/auth/me`,
      ),
    );
    const profile = res?.data ?? null;
    const activeToken = this.getToken();
    if (profile && activeToken) {
      this.setSession({
        token: activeToken,
        refreshToken: this.getRefreshToken() || undefined,
        user: profile,
      });
    }
    return profile;
  }

  async refreshAccessToken(): Promise<string | null> {
    if (!this.isBrowser) return null;
    if (this.refreshInFlight) return this.refreshInFlight;

    const refreshToken = this.getRefreshToken();
    if (!refreshToken) return null;

    this.refreshInFlight = (async (): Promise<string | null> => {
      try {
        const res = await firstValueFrom(
          this.http.post<{
            success?: boolean;
            token?: string;
            refreshToken?: string;
            user?: AuthUser;
          }>(
            `${this.apiOrigin}/api/auth/refresh`,
            { refreshToken },
            { withCredentials: true },
          ),
        );

        const nextToken = (res?.token || '').trim();
        if (!nextToken) {
          this.clearSession();
          return null;
        }

        const currentUser = res?.user || this.getUser();
        if (currentUser) {
          this.setSession({
            token: nextToken,
            refreshToken: res?.refreshToken || refreshToken,
            user: currentUser,
          });
        } else {
          if (this.isBrowser) {
            localStorage.setItem(TOKEN_KEY, nextToken);
            if (res?.refreshToken) {
              localStorage.setItem(REFRESH_TOKEN_KEY, res.refreshToken);
            }
          }
          this.token.set(nextToken);
        }

        return nextToken;
      } catch {
        this.clearSession();
        return null;
      } finally {
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  async logout(): Promise<void> {
    const refreshToken = this.getRefreshToken();
    try {
      if (this.isBrowser && (this.getToken() || refreshToken)) {
        await firstValueFrom(
          this.http.post(
            `${this.apiOrigin}/api/auth/logout`,
            { refreshToken },
            { withCredentials: true },
          ),
        );
      }
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất
    } finally {
      this.clearSession();
    }
  }
}
